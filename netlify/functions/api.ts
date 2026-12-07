import express from 'express';
import serverless from 'serverless-http';
import type {
  Handler,
  HandlerContext,
  HandlerEvent,
  HandlerResponse,
} from '@netlify/functions';
import { connectLambda, getStore } from '@netlify/blobs';
import { createApiRouter } from '../../server/routes';
import { portalStore, type StoredPortalState } from '../../server/store';

const BLOB_STORE_NAME = 'brand-otentik-portal';
const BLOB_STATE_KEY = 'portal-state';

const app = express();
app.set('trust proxy', 1);

app.use((_req, res, next) => {
  res.setHeader('X-Content-Type-Options', 'nosniff');
  res.setHeader('Referrer-Policy', 'strict-origin-when-cross-origin');
  next();
});

app.use(express.json({ limit: '100kb' }));

const apiRouter = createApiRouter();
app.use('/api', apiRouter);
app.use('/.netlify/functions/api', apiRouter);
app.use('/', apiRouter);

const serverlessHandler = serverless(app);

function canUseNetlifyBlobs(event: HandlerEvent): boolean {
  const anyEvent = event as unknown as { blobs?: unknown };
  return Boolean(typeof anyEvent.blobs === 'string' && anyEvent.blobs.length > 0);
}

export const handler: Handler = async (
  event: HandlerEvent,
  context: HandlerContext,
): Promise<HandlerResponse> => {
  const blobsAvailable = canUseNetlifyBlobs(event);

  if (blobsAvailable) {
    try {
      connectLambda(event as unknown as Parameters<typeof connectLambda>[0]);
      const store = getStore(BLOB_STORE_NAME);
      const saved = (await store.get(BLOB_STATE_KEY, {
        type: 'json',
      })) as StoredPortalState | null;
      portalStore.hydrateExternalState(saved);
    } catch {
      // Fallback to in-memory/env state if Netlify Blobs is temporarily unavailable
    }
  }

  const response = await serverlessHandler(event, context);

  if (blobsAvailable && portalStore.isDirty()) {
    try {
      const store = getStore(BLOB_STORE_NAME);
      await store.setJSON(BLOB_STATE_KEY, portalStore.exportStateSnapshot());
      portalStore.clearDirty();
    } catch {
      // Non-fatal; Firestore remains synced for admin edits
    }
  }

  return (response as HandlerResponse | undefined) ?? {
    statusCode: 500,
    body: JSON.stringify({ error: 'Respons server tidak tersedia.' }),
  };
};
