import { Router, type NextFunction, type Request, type Response } from 'express';
import {
  ADMIN_PIN_COOKIE_NAME,
  ADMIN_PIN_TTL_MS,
  MEMBER_COOKIE_NAME,
  SESSION_TTL_MS,
  createRateLimiter,
  normalizeWhatsappInput,
  parseCookies,
  sanitizeText,
  signAdminPinSession,
  signMemberSession,
  validateAdminPinFormat,
  validateOptionalUrl,
  validateToolUrl,
  verifyAdminPinSession,
  verifyMemberSession,
} from './security';
import { portalStore, BOOTSTRAPPED_ADMIN_EMAIL } from './store';
import { requireAdmin, type AuthenticatedAdminRequest } from './firebaseAuth';
import type { ToolIconKey } from '../src/shared/types';

const ALLOWED_ICONS: ToolIconKey[] = [
  'compass',
  'sparkles',
  'video',
  'layers',
  'wand',
  'globe',
];

const accessRateLimiter = createRateLimiter({
  maxAttempts: 5,
  windowMs: 5 * 60 * 1000, // 5 minutes
  blockMs: 5 * 60 * 1000, // 5 minutes cooldown
});

const adminPinRateLimiter = createRateLimiter({
  maxAttempts: 5,
  windowMs: 5 * 60 * 1000, // 5 minutes
  blockMs: 5 * 60 * 1000, // 5 minutes cooldown
});

function getClientKey(req: Request): string {
  const forwarded = req.headers['x-forwarded-for'];
  if (typeof forwarded === 'string' && forwarded.length > 0) {
    return forwarded.split(',')[0].trim();
  }
  return req.ip || 'unknown';
}

function verifySameOriginOrHeader(req: Request, res: Response, next: NextFunction): void {
  if (req.method === 'GET' || req.method === 'HEAD' || req.method === 'OPTIONS') {
    next();
    return;
  }

  const origin = req.get('origin');
  const host = req.get('x-forwarded-host') || req.get('host');
  const hasCustomHeader = req.get('x-requested-with') === 'XMLHttpRequest';

  if (origin && host) {
    try {
      const originHost = new URL(origin).host;
      if (originHost !== host) {
        res.status(403).json({ error: 'Permintaan lintas origin ditolak.' });
        return;
      }
    } catch {
      res.status(403).json({ error: 'Origin permintaan tidak valid.' });
      return;
    }
  } else if (!hasCustomHeader) {
    res.status(403).json({ error: 'Header keamanan permintaan tidak valid.' });
    return;
  }

  next();
}

function setMemberSessionCookie(res: Response, token: string): void {
  const maxAgeSec = Math.floor(SESSION_TTL_MS / 1000);
  res.setHeader(
    'Set-Cookie',
    `${MEMBER_COOKIE_NAME}=${encodeURIComponent(token)}; HttpOnly; Secure; SameSite=None; Partitioned; Path=/; Max-Age=${maxAgeSec}`,
  );
}

function clearMemberSessionCookie(res: Response): void {
  res.setHeader(
    'Set-Cookie',
    `${MEMBER_COOKIE_NAME}=; HttpOnly; Secure; SameSite=None; Partitioned; Path=/; Max-Age=0`,
  );
}

function setAdminPinCookie(res: Response, token: string): void {
  const maxAgeSec = Math.floor(ADMIN_PIN_TTL_MS / 1000);
  res.setHeader(
    'Set-Cookie',
    `${ADMIN_PIN_COOKIE_NAME}=${encodeURIComponent(token)}; HttpOnly; Secure; SameSite=None; Partitioned; Path=/; Max-Age=${maxAgeSec}`,
  );
}

function clearAdminPinCookie(res: Response): void {
  res.setHeader(
    'Set-Cookie',
    `${ADMIN_PIN_COOKIE_NAME}=; HttpOnly; Secure; SameSite=None; Partitioned; Path=/; Max-Age=0`,
  );
}

function checkAdminPinCookie(req: AuthenticatedAdminRequest): boolean {
  const uid = req.adminUser?.uid;
  if (!uid) return false;
  const cookies = parseCookies(req.headers.cookie);
  const token = cookies[ADMIN_PIN_COOKIE_NAME];
  const check = verifyAdminPinSession(
    token,
    uid,
    portalStore.getAdminPinVersion(),
    portalStore.getSessionSecret(),
  );
  return check.valid;
}

function requireAdminPin(
  req: AuthenticatedAdminRequest,
  res: Response,
  next: NextFunction,
): void {
  if (!portalStore.hasConfiguredAdminPin() || !checkAdminPinCookie(req)) {
    res.status(403).json({
      error: 'Verifikasi kode keamanan admin 6 angka diperlukan.',
      code: 'ADMIN_PIN_REQUIRED',
    });
    return;
  }
  next();
}

function getMemberSessionCheck(req: Request) {
  const cookies = parseCookies(req.headers.cookie);
  const token = cookies[MEMBER_COOKIE_NAME];
  const portal = portalStore.getPublicPortalSettings();
  const check = verifyMemberSession(
    token,
    portal.accessCodeVersion,
    portalStore.getSessionSecret(),
  );
  return { check, portal };
}

function requireMemberSession(req: Request, res: Response, next: NextFunction): void {
  const { check, portal } = getMemberSessionCheck(req);
  if (!portal.memberAccessEnabled) {
    clearMemberSessionCookie(res);
    res.status(403).json({
      error: 'Akses portal member saat ini sedang dinonaktifkan sementara oleh administrator.',
      code: 'ACCESS_DISABLED',
    });
    return;
  }

  if (!check.valid || !check.payload) {
    if (check.reason && check.reason !== 'missing_token') {
      clearMemberSessionCookie(res);
    }
    res.status(401).json({
      error: 'Sesi member Anda tidak valid atau telah berakhir. Silakan masukkan kode akses kembali.',
      reason: check.reason,
    });
    return;
  }

  (req as Request & { memberSessionExp?: number }).memberSessionExp = check.payload.exp;
  next();
}

export function createApiRouter(): Router {
  const router = Router();
  router.use(verifySameOriginOrHeader);

  // --- Public Routes ---
  router.get('/public/info', (req, res) => {
    const { check, portal } = getMemberSessionCheck(req);
    res.json({
      portalName: portal.portalName,
      portalDescription: portal.portalDescription,
      memberAccessEnabled: portal.memberAccessEnabled,
      hasAccessCode: portal.hasAccessCode,
      memberAuthenticated: portal.memberAccessEnabled && check.valid,
    });
  });

  router.get('/auth/session', (req, res) => {
    const { check, portal } = getMemberSessionCheck(req);
    if (!portal.memberAccessEnabled || !check.valid || !check.payload) {
      res.status(401).json({
        authenticated: false,
        memberAccessEnabled: portal.memberAccessEnabled,
      });
      return;
    }
    res.json({
      authenticated: true,
      expiresAt: check.payload.exp,
    });
  });

  router.post('/auth/verify-code', (req, res) => {
    const clientKey = getClientKey(req);
    const rate = accessRateLimiter.check(clientKey);
    if (!rate.allowed) {
      res.status(429).json({
        error: `Terlalu banyak percobaan kode akses. Silakan coba lagi dalam ${rate.retryAfterSec} detik.`,
        retryAfterSec: rate.retryAfterSec,
      });
      return;
    }

    const portal = portalStore.getPublicPortalSettings();
    if (!portal.memberAccessEnabled) {
      res.status(403).json({
        error: 'Akses member portal sedang dinonaktifkan sementara oleh admin.',
      });
      return;
    }

    if (!portalStore.hasConfiguredAccessCode()) {
      res.status(503).json({
        error: 'Kode akses member belum diatur oleh administrator. Silakan hubungi admin atau atur melalui Panel Admin.',
      });
      return;
    }

    const code = sanitizeText(req.body?.code, 64);
    if (!code) {
      res.status(400).json({
        error: 'Mohon masukkan kode akses member terlebih dahulu.',
      });
      return;
    }

    const valid = portalStore.verifyMemberCode(code);
    if (!valid) {
      const failState = accessRateLimiter.recordFailure(clientKey);
      if (failState.blocked) {
        res.status(429).json({
          error: `Kode akses salah. Batas percobaan tercapai, silakan tunggu ${failState.retryAfterSec} detik sebelum mencoba kembali.`,
          retryAfterSec: failState.retryAfterSec,
        });
        return;
      }
      res.status(401).json({
        error: `Kode akses tidak sesuai. Periksa kembali kode akses dari Lynk.id Anda (sisa ${failState.remaining} percobaan).`,
      });
      return;
    }

    accessRateLimiter.reset(clientKey);
    const now = Date.now();
    const exp = now + SESSION_TTL_MS;
    const token = signMemberSession(
      {
        version: portal.accessCodeVersion,
        iat: now,
        exp,
      },
      portalStore.getSessionSecret(),
    );

    setMemberSessionCookie(res, token);
    res.json({
      authenticated: true,
      expiresAt: exp,
    });
  });

  router.post('/auth/logout', (_req, res) => {
    clearMemberSessionCookie(res);
    res.json({ ok: true });
  });

  // --- Protected Member Routes ---
  router.get('/member/dashboard', requireMemberSession, (req, res) => {
    const portal = portalStore.getPublicPortalSettings();
    const exp = (req as Request & { memberSessionExp?: number }).memberSessionExp || 0;
    res.json({
      portalName: portal.portalName,
      portalDescription: portal.portalDescription,
      tools: portalStore.getTools(true),
      guides: portalStore.getGuides(true),
      support: portalStore.getSupport(),
      sessionExpiresAt: exp,
    });
  });

  router.get('/member/guides', requireMemberSession, (_req, res) => {
    res.json({
      guides: portalStore.getGuides(true),
    });
  });

  router.get('/member/support', requireMemberSession, (_req, res) => {
    res.json({
      support: portalStore.getSupport(),
    });
  });

  // --- Protected Admin Routes ---
  router.get('/admin/me', requireAdmin, (req: AuthenticatedAdminRequest, res) => {
    const hasAdminPin = portalStore.hasConfiguredAdminPin();
    const pinVerified = hasAdminPin ? checkAdminPinCookie(req) : false;
    res.json({
      authorized: true,
      email: req.adminUser?.email,
      uid: req.adminUser?.uid,
      isPrimaryOwner: req.adminUser?.email === BOOTSTRAPPED_ADMIN_EMAIL.toLowerCase(),
      hasAdminPin,
      pinVerified,
      envControlled: portalStore.isAdminPinEnvControlled(),
    });
  });

  router.post('/admin/setup-pin', requireAdmin, (req: AuthenticatedAdminRequest, res) => {
    if (portalStore.hasConfiguredAdminPin()) {
      res.status(409).json({
        error: 'Kode keamanan admin sudah diatur sebelumnya. Silakan masukkan kode Anda.',
      });
      return;
    }

    const pinCheck = validateAdminPinFormat(req.body?.pin);
    if (!pinCheck.valid) {
      res.status(400).json({ error: pinCheck.error });
      return;
    }

    try {
      portalStore.setupInitialAdminPin(pinCheck.value);
      const now = Date.now();
      const token = signAdminPinSession(
        {
          uid: req.adminUser!.uid,
          version: portalStore.getAdminPinVersion(),
          iat: now,
          exp: now + ADMIN_PIN_TTL_MS,
        },
        portalStore.getSessionSecret(),
      );
      setAdminPinCookie(res, token);
      res.json({ ok: true, pinVerified: true });
    } catch (err) {
      res.status(400).json({
        error: err instanceof Error ? err.message : 'Gagal menyimpan kode keamanan admin.',
      });
    }
  });

  router.post('/admin/verify-pin', requireAdmin, (req: AuthenticatedAdminRequest, res) => {
    const clientKey = `admin:${req.adminUser?.uid || getClientKey(req)}`;
    const rate = adminPinRateLimiter.check(clientKey);
    if (!rate.allowed) {
      res.status(429).json({
        error: `Terlalu banyak percobaan kode keamanan admin. Tunggu ${rate.retryAfterSec} detik sebelum mencoba lagi.`,
        retryAfterSec: rate.retryAfterSec,
      });
      return;
    }

    if (!portalStore.hasConfiguredAdminPin()) {
      res.status(409).json({
        error: 'Kode keamanan admin belum diatur.',
        code: 'ADMIN_PIN_NOT_SETUP',
      });
      return;
    }

    const pinCheck = validateAdminPinFormat(req.body?.pin);
    if (!pinCheck.valid) {
      res.status(400).json({ error: pinCheck.error });
      return;
    }

    if (!portalStore.verifyAdminPinCode(pinCheck.value)) {
      const failState = adminPinRateLimiter.recordFailure(clientKey);
      if (failState.blocked) {
        res.status(429).json({
          error: `Kode keamanan admin salah. Batas percobaan tercapai, tunggu ${failState.retryAfterSec} detik.`,
          retryAfterSec: failState.retryAfterSec,
        });
        return;
      }
      res.status(401).json({
        error: `Kode keamanan admin tidak sesuai (sisa ${failState.remaining} percobaan).`,
      });
      return;
    }

    adminPinRateLimiter.reset(clientKey);
    const now = Date.now();
    const token = signAdminPinSession(
      {
        uid: req.adminUser!.uid,
        version: portalStore.getAdminPinVersion(),
        iat: now,
        exp: now + ADMIN_PIN_TTL_MS,
      },
      portalStore.getSessionSecret(),
    );
    setAdminPinCookie(res, token);
    res.json({ ok: true, pinVerified: true });
  });

  router.post('/admin/change-pin', requireAdmin, requireAdminPin, (req: AuthenticatedAdminRequest, res) => {
    const pinCheck = validateAdminPinFormat(req.body?.newPin);
    if (!pinCheck.valid) {
      res.status(400).json({ error: pinCheck.error });
      return;
    }

    try {
      const nextVersion = portalStore.rotateAdminPin(pinCheck.value);
      const now = Date.now();
      const token = signAdminPinSession(
        {
          uid: req.adminUser!.uid,
          version: nextVersion,
          iat: now,
          exp: now + ADMIN_PIN_TTL_MS,
        },
        portalStore.getSessionSecret(),
      );
      setAdminPinCookie(res, token);
      res.json({
        ok: true,
        message: 'Kode keamanan admin 6 angka berhasil diperbarui.',
      });
    } catch (err) {
      res.status(400).json({
        error: err instanceof Error ? err.message : 'Gagal memperbarui kode keamanan admin.',
      });
    }
  });

  router.post('/admin/logout-pin', (_req, res) => {
    clearAdminPinCookie(res);
    res.json({ ok: true });
  });

  router.get('/admin/state', requireAdmin, requireAdminPin, (_req, res) => {
    res.json({
      portal: portalStore.getPublicPortalSettings(),
      tools: portalStore.getTools(false),
      guides: portalStore.getGuides(false),
      support: portalStore.getSupport(),
      admins: portalStore.getAdmins(),
      adminPinEnvControlled: portalStore.isAdminPinEnvControlled(),
    });
  });

  router.post('/admin/sync', requireAdmin, requireAdminPin, (req, res) => {
    const body = req.body ?? {};
    portalStore.syncFromFirestore({
      portal: body.portal,
      tools: Array.isArray(body.tools) ? body.tools : undefined,
      guides: Array.isArray(body.guides) ? body.guides : undefined,
      support: body.support,
      admins: Array.isArray(body.admins) ? body.admins : undefined,
    });
    res.json({
      ok: true,
      portal: portalStore.getPublicPortalSettings(),
    });
  });

  router.put('/admin/portal', requireAdmin, requireAdminPin, (req, res) => {
    const portalName = sanitizeText(req.body?.portalName, 120);
    const portalDescription = sanitizeText(req.body?.portalDescription, 600);
    const memberAccessEnabled = Boolean(req.body?.memberAccessEnabled);

    if (portalName.length < 2) {
      res.status(400).json({ error: 'Nama portal minimal 2 karakter.' });
      return;
    }

    const updated = portalStore.updatePortalSettings({
      portalName,
      portalDescription,
      memberAccessEnabled,
    });
    res.json({ portal: updated });
  });

  router.post('/admin/access-code', requireAdmin, requireAdminPin, (req, res) => {
    const newCode = sanitizeText(req.body?.newCode, 64);
    if (newCode.length < 4 || newCode.length > 64) {
      res.status(400).json({
        error: 'Kode akses baru harus terdiri dari 4 hingga 64 karakter.',
      });
      return;
    }

    const updated = portalStore.updateAccessCode(newCode);
    res.json({
      ok: true,
      portal: updated,
      message: 'Kode akses berhasil diperbarui dan seluruh sesi member sebelumnya telah dibatalkan.',
    });
  });

  router.post('/admin/tools', requireAdmin, requireAdminPin, (req, res) => {
    const name = sanitizeText(req.body?.name, 120);
    const description = sanitizeText(req.body?.description, 1000);
    const urlCheck = validateToolUrl(req.body?.externalUrl);
    const iconKeyRaw = sanitizeText(req.body?.iconKey, 32) as ToolIconKey;
    const iconKey = ALLOWED_ICONS.includes(iconKeyRaw) ? iconKeyRaw : 'compass';
    const isActive = typeof req.body?.isActive === 'boolean' ? req.body.isActive : true;
    const order = Number.isFinite(Number(req.body?.order)) ? Number(req.body.order) : 1;

    if (!name) {
      res.status(400).json({ error: 'Nama tool wajib diisi.' });
      return;
    }
    if (!urlCheck.valid) {
      res.status(400).json({ error: urlCheck.error });
      return;
    }

    const rawId = sanitizeText(req.body?.id, 80).replace(/[^a-zA-Z0-9_-]/g, '');
    const id = rawId || `tool-${Date.now()}`;
    const saved = portalStore.upsertTool({
      id,
      name,
      description,
      externalUrl: urlCheck.value,
      iconKey,
      isActive,
      order: Math.max(0, Math.min(1000, Math.round(order))),
      updatedAt: new Date().toISOString(),
    });
    res.json({ tool: saved });
  });

  router.put('/admin/tools/:id', requireAdmin, requireAdminPin, (req, res) => {
    const id = sanitizeText(req.params.id, 128);
    if (!/^[a-zA-Z0-9_-]+$/.test(id)) {
      res.status(400).json({ error: 'ID tool tidak valid.' });
      return;
    }

    const name = sanitizeText(req.body?.name, 120);
    const description = sanitizeText(req.body?.description, 1000);
    const urlCheck = validateToolUrl(req.body?.externalUrl);
    const iconKeyRaw = sanitizeText(req.body?.iconKey, 32) as ToolIconKey;
    const iconKey = ALLOWED_ICONS.includes(iconKeyRaw) ? iconKeyRaw : 'compass';
    const isActive = Boolean(req.body?.isActive);
    const order = Number.isFinite(Number(req.body?.order)) ? Number(req.body.order) : 1;

    if (!name) {
      res.status(400).json({ error: 'Nama tool wajib diisi.' });
      return;
    }
    if (!urlCheck.valid) {
      res.status(400).json({ error: urlCheck.error });
      return;
    }

    const saved = portalStore.upsertTool({
      id,
      name,
      description,
      externalUrl: urlCheck.value,
      iconKey,
      isActive,
      order: Math.max(0, Math.min(1000, Math.round(order))),
      updatedAt: new Date().toISOString(),
    });
    res.json({ tool: saved });
  });

  router.delete('/admin/tools/:id', requireAdmin, requireAdminPin, (req, res) => {
    const id = sanitizeText(req.params.id, 128);
    const deleted = portalStore.deleteTool(id);
    if (!deleted) {
      res.status(404).json({ error: 'Tool tidak ditemukan.' });
      return;
    }
    res.json({ ok: true });
  });

  router.post('/admin/guides', requireAdmin, requireAdminPin, (req, res) => {
    const title = sanitizeText(req.body?.title, 160);
    const description = sanitizeText(req.body?.description, 2000);
    const videoCheck = validateOptionalUrl(req.body?.videoUrl);
    const materialCheck = validateOptionalUrl(req.body?.materialUrl);
    const stepNumber = Math.max(1, Math.min(100, Math.round(Number(req.body?.stepNumber) || 1)));
    const order = Math.max(0, Math.min(1000, Math.round(Number(req.body?.order) || stepNumber)));
    const isPlaceholder = Boolean(req.body?.isPlaceholder);
    const isPublished = typeof req.body?.isPublished === 'boolean' ? req.body.isPublished : true;

    if (!title) {
      res.status(400).json({ error: 'Judul panduan wajib diisi.' });
      return;
    }
    if (!videoCheck.valid) {
      res.status(400).json({ error: `Tautan video tidak valid: ${videoCheck.error}` });
      return;
    }
    if (!materialCheck.valid) {
      res.status(400).json({ error: `Tautan materi tidak valid: ${materialCheck.error}` });
      return;
    }

    const rawId = sanitizeText(req.body?.id, 80).replace(/[^a-zA-Z0-9_-]/g, '');
    const id = rawId || `guide-${Date.now()}`;
    const saved = portalStore.upsertGuide({
      id,
      stepNumber,
      title,
      description,
      videoUrl: videoCheck.value,
      materialUrl: materialCheck.value,
      isPlaceholder,
      isPublished,
      order,
      updatedAt: new Date().toISOString(),
    });
    res.json({ guide: saved });
  });

  router.put('/admin/guides/:id', requireAdmin, requireAdminPin, (req, res) => {
    const id = sanitizeText(req.params.id, 128);
    if (!/^[a-zA-Z0-9_-]+$/.test(id)) {
      res.status(400).json({ error: 'ID panduan tidak valid.' });
      return;
    }

    const title = sanitizeText(req.body?.title, 160);
    const description = sanitizeText(req.body?.description, 2000);
    const videoCheck = validateOptionalUrl(req.body?.videoUrl);
    const materialCheck = validateOptionalUrl(req.body?.materialUrl);
    const stepNumber = Math.max(1, Math.min(100, Math.round(Number(req.body?.stepNumber) || 1)));
    const order = Math.max(0, Math.min(1000, Math.round(Number(req.body?.order) || stepNumber)));
    const isPlaceholder = Boolean(req.body?.isPlaceholder);
    const isPublished = Boolean(req.body?.isPublished);

    if (!title) {
      res.status(400).json({ error: 'Judul panduan wajib diisi.' });
      return;
    }
    if (!videoCheck.valid) {
      res.status(400).json({ error: `Tautan video tidak valid: ${videoCheck.error}` });
      return;
    }
    if (!materialCheck.valid) {
      res.status(400).json({ error: `Tautan materi tidak valid: ${materialCheck.error}` });
      return;
    }

    const saved = portalStore.upsertGuide({
      id,
      stepNumber,
      title,
      description,
      videoUrl: videoCheck.value,
      materialUrl: materialCheck.value,
      isPlaceholder,
      isPublished,
      order,
      updatedAt: new Date().toISOString(),
    });
    res.json({ guide: saved });
  });

  router.delete('/admin/guides/:id', requireAdmin, requireAdminPin, (req, res) => {
    const id = sanitizeText(req.params.id, 128);
    const deleted = portalStore.deleteGuide(id);
    if (!deleted) {
      res.status(404).json({ error: 'Panduan tidak ditemukan.' });
      return;
    }
    res.json({ ok: true });
  });

  router.put('/admin/support', requireAdmin, requireAdminPin, (req, res) => {
    const waCheck = normalizeWhatsappInput(
      req.body?.whatsappUrl,
      req.body?.whatsappDisplay,
    );
    if (!waCheck.valid) {
      res.status(400).json({ error: waCheck.error });
      return;
    }

    const supportTitle = sanitizeText(req.body?.supportTitle, 160);
    const supportMessage = sanitizeText(req.body?.supportMessage, 1500);
    const instructionSteps = sanitizeText(req.body?.instructionSteps, 1500);

    if (!supportTitle) {
      res.status(400).json({ error: 'Judul halaman bantuan wajib diisi.' });
      return;
    }

    const saved = portalStore.updateSupport({
      whatsappUrl: waCheck.url,
      whatsappDisplay: waCheck.display,
      supportTitle,
      supportMessage,
      instructionSteps,
      updatedAt: new Date().toISOString(),
    });
    res.json({ support: saved });
  });

  router.post('/admin/admins', requireAdmin, requireAdminPin, (req: AuthenticatedAdminRequest, res) => {
    const email = sanitizeText(req.body?.email, 128).toLowerCase();
    const displayName = sanitizeText(req.body?.displayName, 120) || 'Admin Tambahan';
    const role = req.body?.role === 'super_admin' ? 'super_admin' : 'admin';

    if (!/^[a-zA-Z0-9_.+-]+@[a-zA-Z0-9-]+\.[a-zA-Z0-9-.]+$/.test(email)) {
      res.status(400).json({ error: 'Format alamat email Google tidak valid.' });
      return;
    }

    const now = new Date().toISOString();
    const saved = portalStore.upsertAdmin({
      email,
      displayName,
      role,
      isActive: true,
      addedBy: req.adminUser?.uid || 'admin',
      createdAt: now,
      updatedAt: now,
    });
    res.json({ admin: saved });
  });

  router.delete('/admin/admins/:email', requireAdmin, requireAdminPin, (req, res) => {
    const email = sanitizeText(req.params.email, 128).toLowerCase();
    if (email === BOOTSTRAPPED_ADMIN_EMAIL.toLowerCase()) {
      res.status(400).json({ error: 'Administrator utama tidak dapat dihapus.' });
      return;
    }
    const deleted = portalStore.deleteAdmin(email);
    if (!deleted) {
      res.status(404).json({ error: 'Administrator tidak ditemukan.' });
      return;
    }
    res.json({ ok: true });
  });

  return router;
}
