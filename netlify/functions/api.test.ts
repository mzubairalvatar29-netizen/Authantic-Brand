import test from 'node:test';
import assert from 'node:assert/strict';
import type { HandlerContext, HandlerEvent } from '@netlify/functions';
import { handler } from './api';

function buildEvent(overrides: Partial<HandlerEvent>): HandlerEvent {
  return {
    rawUrl: 'https://brandotentik.netlify.app/api/public/info',
    rawQuery: '',
    path: '/api/public/info',
    httpMethod: 'GET',
    headers: {
      host: 'brandotentik.netlify.app',
      origin: 'https://brandotentik.netlify.app',
      'x-requested-with': 'XMLHttpRequest',
    },
    multiValueHeaders: {},
    queryStringParameters: null,
    multiValueQueryStringParameters: null,
    pathParameters: null,
    stageVariables: null,
    body: null,
    isBase64Encoded: false,
    ...overrides,
  } as HandlerEvent;
}

const dummyContext = {} as HandlerContext;

test('Netlify function serves GET /api/public/info with portal metadata', async () => {
  const res = (await handler(buildEvent({ path: '/api/public/info' }), dummyContext)) as {
    statusCode: number;
    body?: string;
  };
  assert.equal(res.statusCode, 200);
  const data = JSON.parse(res.body || '{}');
  assert.equal(data.portalName, 'Brand Otentik Portal');
  assert.equal(typeof data.memberAccessEnabled, 'boolean');
  assert.equal(data.memberAuthenticated, false);
});

test('Netlify function handles rewritten /.netlify/functions/api path', async () => {
  const res = (await handler(
    buildEvent({ path: '/.netlify/functions/api/public/info' }),
    dummyContext,
  )) as {
    statusCode: number;
    body?: string;
  };
  assert.equal(res.statusCode, 200);
  const data = JSON.parse(res.body || '{}');
  assert.equal(data.portalName, 'Brand Otentik Portal');
});

test('Netlify function enforces auth on /api/admin/me and validates POST /api/auth/verify-code', async () => {
  const adminRes = (await handler(
    buildEvent({ path: '/api/admin/me', httpMethod: 'GET' }),
    dummyContext,
  )) as { statusCode: number };
  assert.equal(adminRes.statusCode, 401);

  const memberRes = (await handler(
    buildEvent({
      path: '/api/auth/verify-code',
      httpMethod: 'POST',
      headers: {
        host: 'brandotentik.netlify.app',
        origin: 'https://brandotentik.netlify.app',
        'content-type': 'application/json',
        'x-requested-with': 'XMLHttpRequest',
      },
      body: JSON.stringify({ code: '' }),
    }),
    dummyContext,
  )) as { statusCode: number };
  assert.ok([400, 403, 503].includes(memberRes.statusCode));
});
