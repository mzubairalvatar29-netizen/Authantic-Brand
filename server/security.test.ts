import test from 'node:test';
import assert from 'node:assert/strict';
import {
  createRateLimiter,
  hashAccessCode,
  hashAdminPin,
  normalizeWhatsappInput,
  parseCookies,
  sanitizeText,
  signAdminPinSession,
  signMemberSession,
  validateAdminPinFormat,
  validateOptionalUrl,
  validateToolUrl,
  verifyAccessCode,
  verifyAdminPinHash,
  verifyAdminPinSession,
  verifyMemberSession,
} from './security';
import { URL_PLACEHOLDER } from '../src/shared/types';

test('scrypt access code hashing verifies matching codes and rejects wrong codes', () => {
  const hash = hashAccessCode('OTENTIK-2026');
  assert.ok(hash.startsWith('scrypt$'));
  assert.equal(verifyAccessCode('OTENTIK-2026', hash), true);
  assert.equal(verifyAccessCode('  OTENTIK-2026  ', hash), true);
  assert.equal(verifyAccessCode('SALAH-KODE', hash), false);
  assert.equal(verifyAccessCode('', hash), false);
});

test('6-digit numeric Admin PIN format, scrypt hashing, and UID-bound session verification', () => {
  assert.equal(validateAdminPinFormat('123456').valid, true);
  assert.equal(validateAdminPinFormat('12345').valid, false);
  assert.equal(validateAdminPinFormat('1234567').valid, false);
  assert.equal(validateAdminPinFormat('12ab56').valid, false);

  const pinHash = hashAdminPin('654321');
  assert.equal(verifyAdminPinHash('654321', pinHash), true);
  assert.equal(verifyAdminPinHash('111111', pinHash), false);

  const secret = 'admin-pin-test-secret';
  const now = 1_700_000_000_000;
  const token = signAdminPinSession(
    { uid: 'admin-uid-1', version: 2, iat: now, exp: now + 60_000 },
    secret,
  );

  assert.equal(verifyAdminPinSession(token, 'admin-uid-1', 2, secret, now + 1000).valid, true);
  assert.equal(
    verifyAdminPinSession(token, 'other-uid', 2, secret, now + 1000).reason,
    'uid_mismatch',
  );
  assert.equal(
    verifyAdminPinSession(token, 'admin-uid-1', 3, secret, now + 1000).reason,
    'revoked_by_pin_change',
  );
  assert.equal(
    verifyAdminPinSession(token, 'admin-uid-1', 2, secret, now + 60_001).reason,
    'expired',
  );
});

test('signed member session validates signature, expiration, and code version invalidation', () => {
  const secret = 'test-signing-secret-for-unit-tests';
  const now = 1_700_000_000_000;
  const token = signMemberSession(
    { version: 3, iat: now, exp: now + 60_000 },
    secret,
  );

  const ok = verifyMemberSession(token, 3, secret, now + 10_000);
  assert.equal(ok.valid, true);

  const revoked = verifyMemberSession(token, 4, secret, now + 10_000);
  assert.equal(revoked.valid, false);
  assert.equal(revoked.reason, 'revoked_by_code_change');

  const expired = verifyMemberSession(token, 3, secret, now + 60_001);
  assert.equal(expired.valid, false);
  assert.equal(expired.reason, 'expired');

  const tampered = token.slice(0, -2) + 'xx';
  const badSig = verifyMemberSession(tampered, 3, secret, now + 10_000);
  assert.equal(badSig.valid, false);
});

test('sliding-window rate limiter blocks after max attempts and resets on success', () => {
  const limiter = createRateLimiter({
    maxAttempts: 3,
    windowMs: 60_000,
    blockMs: 120_000,
  });

  const t0 = 1_000_000;
  assert.equal(limiter.check('ip1', t0).allowed, true);
  assert.equal(limiter.recordFailure('ip1', t0 + 100).blocked, false);
  assert.equal(limiter.recordFailure('ip1', t0 + 200).blocked, false);
  const third = limiter.recordFailure('ip1', t0 + 300);
  assert.equal(third.blocked, true);

  const blockedCheck = limiter.check('ip1', t0 + 1000);
  assert.equal(blockedCheck.allowed, false);
  assert.ok(blockedCheck.retryAfterSec > 0);

  assert.equal(limiter.check('ip1', t0 + 125_000).allowed, true);

  limiter.reset('ip1');
  assert.equal(limiter.check('ip1', t0 + 125_000).remaining, 3);
});

test('URL validation blocks dangerous schemes and normalizes placeholders', () => {
  assert.deepEqual(validateToolUrl(''), { valid: true, value: URL_PLACEHOLDER });
  assert.deepEqual(validateToolUrl('URL BELUM DIISI'), { valid: true, value: URL_PLACEHOLDER });
  assert.equal(validateToolUrl('javascript:alert(1)').valid, false);
  assert.equal(validateToolUrl('data:text/html,<script>').valid, false);
  assert.equal(validateToolUrl('https://finder.brandotentik.id').valid, true);

  assert.equal(validateOptionalUrl('').valid, true);
  assert.equal(validateOptionalUrl('ftp://invalid.example').valid, false);
  assert.equal(validateOptionalUrl('https://youtu.be/demo123').valid, true);
});

test('WhatsApp normalization converts local numbers and validates wa.me URLs', () => {
  assert.deepEqual(normalizeWhatsappInput(''), { valid: true, url: '', display: '' });
  const local = normalizeWhatsappInput('0812-3456-7890', '0812-3456-7890');
  assert.equal(local.valid, true);
  assert.equal(local.url, 'https://wa.me/6281234567890');

  const directUrl = normalizeWhatsappInput('https://wa.me/628111222333');
  assert.equal(directUrl.valid, true);
  assert.equal(directUrl.url, 'https://wa.me/628111222333');

  const badHost = normalizeWhatsappInput('https://evil.example.com/phish');
  assert.equal(badHost.valid, false);
});

test('cookie parser and text sanitization behave safely', () => {
  const parsed = parseCookies('foo=bar; bo_member_session=abc.def%3D; empty=');
  assert.equal(parsed.foo, 'bar');
  assert.equal(parsed.bo_member_session, 'abc.def=');
  assert.equal(parsed.empty, '');

  assert.equal(sanitizeText('  Halo\u0000Dunia  ', 8), 'HaloDuni');
});
