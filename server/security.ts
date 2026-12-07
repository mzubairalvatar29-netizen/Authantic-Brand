import crypto from 'node:crypto';
import { URL_PLACEHOLDER } from '../src/shared/types';

export const SESSION_TTL_MS = 24 * 60 * 60 * 1000; // 24 hours
export const ADMIN_PIN_TTL_MS = 12 * 60 * 60 * 1000; // 12 hours
export const MEMBER_COOKIE_NAME = 'bo_member_session';
export const ADMIN_PIN_COOKIE_NAME = 'bo_admin_pin_session';

export function validateAdminPinFormat(raw: unknown): {
  valid: boolean;
  value: string;
  error?: string;
} {
  const cleaned = typeof raw === 'string' ? raw.trim() : '';
  if (!/^\d{6}$/.test(cleaned)) {
    return {
      valid: false,
      value: '',
      error: 'Kode keamanan admin harus terdiri dari tepat 6 angka (contoh: 6 digit angka).',
    };
  }
  return { valid: true, value: cleaned };
}

export function hashAdminPin(pin: string): string {
  const check = validateAdminPinFormat(pin);
  if (!check.valid) {
    throw new Error(check.error);
  }
  const salt = crypto.randomBytes(16).toString('hex');
  const derived = crypto.scryptSync(check.value, salt, 64).toString('hex');
  return `scrypt$${salt}$${derived}`;
}

export function verifyAdminPinHash(pin: string, storedHash: string): boolean {
  const check = validateAdminPinFormat(pin);
  if (!check.valid || !storedHash) return false;
  const parts = storedHash.split('$');
  if (parts.length !== 3 || parts[0] !== 'scrypt') return false;
  const [, salt, expectedHex] = parts;
  if (!salt || !expectedHex) return false;
  try {
    const derivedBuf = crypto.scryptSync(check.value, salt, 64);
    const expectedBuf = Buffer.from(expectedHex, 'hex');
    if (derivedBuf.length !== expectedBuf.length) return false;
    return crypto.timingSafeEqual(derivedBuf, expectedBuf);
  } catch {
    return false;
  }
}

export interface AdminPinSessionPayload {
  uid: string;
  version: number;
  iat: number;
  exp: number;
}

export function signAdminPinSession(payload: AdminPinSessionPayload, secret: string): string {
  const encodedPayload = toBase64Url(JSON.stringify(payload));
  const signature = crypto
    .createHmac('sha256', secret)
    .update(`admin-pin:${encodedPayload}`)
    .digest();
  return `${encodedPayload}.${toBase64Url(signature)}`;
}

export function verifyAdminPinSession(
  token: string | undefined,
  expectedUid: string,
  currentPinVersion: number,
  secret: string,
  nowMs: number = Date.now(),
): { valid: boolean; reason?: string } {
  if (!token || typeof token !== 'string') {
    return { valid: false, reason: 'missing_token' };
  }
  const dotIdx = token.indexOf('.');
  if (dotIdx <= 0) {
    return { valid: false, reason: 'malformed_token' };
  }
  const encodedPayload = token.slice(0, dotIdx);
  const encodedSig = token.slice(dotIdx + 1);
  if (!encodedPayload || !encodedSig) {
    return { valid: false, reason: 'malformed_token' };
  }

  try {
    const expectedSig = crypto
      .createHmac('sha256', secret)
      .update(`admin-pin:${encodedPayload}`)
      .digest();
    const actualSig = fromBase64Url(encodedSig);
    if (actualSig.length !== expectedSig.length) {
      return { valid: false, reason: 'invalid_signature' };
    }
    if (!crypto.timingSafeEqual(actualSig, expectedSig)) {
      return { valid: false, reason: 'invalid_signature' };
    }

    const rawJson = fromBase64Url(encodedPayload).toString('utf8');
    const parsed = JSON.parse(rawJson) as Partial<AdminPinSessionPayload>;
    if (
      typeof parsed.uid !== 'string' ||
      typeof parsed.version !== 'number' ||
      typeof parsed.iat !== 'number' ||
      typeof parsed.exp !== 'number'
    ) {
      return { valid: false, reason: 'invalid_payload' };
    }

    if (parsed.uid !== expectedUid) {
      return { valid: false, reason: 'uid_mismatch' };
    }

    if (nowMs >= parsed.exp) {
      return { valid: false, reason: 'expired' };
    }

    if (parsed.version !== currentPinVersion) {
      return { valid: false, reason: 'revoked_by_pin_change' };
    }

    return { valid: true };
  } catch {
    return { valid: false, reason: 'parse_error' };
  }
}

export function hashAccessCode(code: string): string {
  const normalized = code.trim();
  if (normalized.length < 4 || normalized.length > 64) {
    throw new Error('Kode akses harus terdiri dari 4 hingga 64 karakter.');
  }
  const salt = crypto.randomBytes(16).toString('hex');
  const derived = crypto.scryptSync(normalized, salt, 64).toString('hex');
  return `scrypt$${salt}$${derived}`;
}

export function verifyAccessCode(code: string, storedHash: string): boolean {
  if (!code || !storedHash) return false;
  const parts = storedHash.split('$');
  if (parts.length !== 3 || parts[0] !== 'scrypt') return false;
  const [, salt, expectedHex] = parts;
  if (!salt || !expectedHex) return false;

  try {
    const derivedBuf = crypto.scryptSync(code.trim(), salt, 64);
    const expectedBuf = Buffer.from(expectedHex, 'hex');
    if (derivedBuf.length !== expectedBuf.length) return false;
    return crypto.timingSafeEqual(derivedBuf, expectedBuf);
  } catch {
    return false;
  }
}

export interface MemberSessionPayload {
  version: number;
  iat: number;
  exp: number;
}

function toBase64Url(input: Buffer | string): string {
  return Buffer.from(input)
    .toString('base64')
    .replace(/\+/g, '-')
    .replace(/\//g, '_')
    .replace(/=+$/g, '');
}

function fromBase64Url(input: string): Buffer {
  const padded = input.replace(/-/g, '+').replace(/_/g, '/');
  const padLen = (4 - (padded.length % 4)) % 4;
  return Buffer.from(padded + '='.repeat(padLen), 'base64');
}

export function signMemberSession(payload: MemberSessionPayload, secret: string): string {
  const encodedPayload = toBase64Url(JSON.stringify(payload));
  const signature = crypto
    .createHmac('sha256', secret)
    .update(encodedPayload)
    .digest();
  return `${encodedPayload}.${toBase64Url(signature)}`;
}

export function verifyMemberSession(
  token: string | undefined,
  currentCodeVersion: number,
  secret: string,
  nowMs: number = Date.now(),
): { valid: boolean; payload?: MemberSessionPayload; reason?: string } {
  if (!token || typeof token !== 'string') {
    return { valid: false, reason: 'missing_token' };
  }
  const dotIdx = token.indexOf('.');
  if (dotIdx <= 0) {
    return { valid: false, reason: 'malformed_token' };
  }
  const encodedPayload = token.slice(0, dotIdx);
  const encodedSig = token.slice(dotIdx + 1);
  if (!encodedPayload || !encodedSig) {
    return { valid: false, reason: 'malformed_token' };
  }

  try {
    const expectedSig = crypto
      .createHmac('sha256', secret)
      .update(encodedPayload)
      .digest();
    const actualSig = fromBase64Url(encodedSig);
    if (actualSig.length !== expectedSig.length) {
      return { valid: false, reason: 'invalid_signature' };
    }
    if (!crypto.timingSafeEqual(actualSig, expectedSig)) {
      return { valid: false, reason: 'invalid_signature' };
    }

    const rawJson = fromBase64Url(encodedPayload).toString('utf8');
    const parsed = JSON.parse(rawJson) as Partial<MemberSessionPayload>;
    if (
      typeof parsed.version !== 'number' ||
      typeof parsed.iat !== 'number' ||
      typeof parsed.exp !== 'number'
    ) {
      return { valid: false, reason: 'invalid_payload' };
    }

    if (nowMs >= parsed.exp) {
      return { valid: false, reason: 'expired' };
    }

    if (parsed.version !== currentCodeVersion) {
      return { valid: false, reason: 'revoked_by_code_change' };
    }

    return {
      valid: true,
      payload: {
        version: parsed.version,
        iat: parsed.iat,
        exp: parsed.exp,
      },
    };
  } catch {
    return { valid: false, reason: 'parse_error' };
  }
}

export function parseCookies(cookieHeader: string | undefined): Record<string, string> {
  if (!cookieHeader) return {};
  const result: Record<string, string> = {};
  for (const part of cookieHeader.split(';')) {
    const eqIdx = part.indexOf('=');
    if (eqIdx === -1) continue;
    const key = part.slice(0, eqIdx).trim();
    const val = part.slice(eqIdx + 1).trim();
    if (!key) continue;
    try {
      result[key] = decodeURIComponent(val);
    } catch {
      result[key] = val;
    }
  }
  return result;
}

export interface RateLimiterOptions {
  maxAttempts: number;
  windowMs: number;
  blockMs: number;
}

interface RateRecord {
  failures: number[];
  blockedUntil: number;
}

export function createRateLimiter(options: RateLimiterOptions) {
  const store = new Map<string, RateRecord>();

  return {
    check(key: string, nowMs: number = Date.now()): {
      allowed: boolean;
      remaining: number;
      retryAfterSec: number;
    } {
      const record = store.get(key) ?? { failures: [], blockedUntil: 0 };
      if (record.blockedUntil > nowMs) {
        return {
          allowed: false,
          remaining: 0,
          retryAfterSec: Math.ceil((record.blockedUntil - nowMs) / 1000),
        };
      }
      const recent = record.failures.filter((ts) => nowMs - ts < options.windowMs);
      record.failures = recent;
      store.set(key, record);
      return {
        allowed: true,
        remaining: Math.max(0, options.maxAttempts - recent.length),
        retryAfterSec: 0,
      };
    },

    recordFailure(key: string, nowMs: number = Date.now()): {
      blocked: boolean;
      remaining: number;
      retryAfterSec: number;
    } {
      const record = store.get(key) ?? { failures: [], blockedUntil: 0 };
      const recent = record.failures.filter((ts) => nowMs - ts < options.windowMs);
      recent.push(nowMs);
      record.failures = recent;
      if (recent.length >= options.maxAttempts) {
        record.blockedUntil = nowMs + options.blockMs;
        store.set(key, record);
        return {
          blocked: true,
          remaining: 0,
          retryAfterSec: Math.ceil(options.blockMs / 1000),
        };
      }
      store.set(key, record);
      return {
        blocked: false,
        remaining: Math.max(0, options.maxAttempts - recent.length),
        retryAfterSec: 0,
      };
    },

    reset(key: string): void {
      store.delete(key);
    },
  };
}

export function sanitizeText(raw: unknown, maxLength: number): string {
  if (typeof raw !== 'string') return '';
  return raw
    .replace(/[\u0000-\u0008\u000B\u000C\u000E-\u001F\u007F]/g, '')
    .trim()
    .slice(0, maxLength);
}

export function validateToolUrl(raw: unknown): {
  valid: boolean;
  value: string;
  error?: string;
} {
  const cleaned = sanitizeText(raw, 500);
  if (!cleaned || cleaned.toUpperCase() === URL_PLACEHOLDER) {
    return { valid: true, value: URL_PLACEHOLDER };
  }
  try {
    const parsed = new URL(cleaned);
    if (parsed.protocol !== 'https:' && parsed.protocol !== 'http:') {
      return {
        valid: false,
        value: cleaned,
        error: 'URL tool harus menggunakan protokol https:// atau http://.',
      };
    }
    return { valid: true, value: parsed.toString() };
  } catch {
    return {
      valid: false,
      value: cleaned,
      error: 'Format URL tidak valid. Gunakan URL lengkap seperti https://app.contoh.com atau kosongkan untuk status belum diisi.',
    };
  }
}

export function validateOptionalUrl(raw: unknown): {
  valid: boolean;
  value: string;
  error?: string;
} {
  const cleaned = sanitizeText(raw, 500);
  if (!cleaned) {
    return { valid: true, value: '' };
  }
  try {
    const parsed = new URL(cleaned);
    if (parsed.protocol !== 'https:' && parsed.protocol !== 'http:') {
      return {
        valid: false,
        value: cleaned,
        error: 'Tautan harus menggunakan protokol https:// atau http://.',
      };
    }
    return { valid: true, value: parsed.toString() };
  } catch {
    return {
      valid: false,
      value: cleaned,
      error: 'Format tautan tidak valid. Pastikan diawali https:// atau http://.',
    };
  }
}

export function normalizeWhatsappInput(
  rawUrlOrPhone: unknown,
  rawDisplay?: unknown,
): {
  valid: boolean;
  url: string;
  display: string;
  error?: string;
} {
  const cleaned = sanitizeText(rawUrlOrPhone, 500);
  const display = sanitizeText(rawDisplay, 80);

  if (!cleaned) {
    return { valid: true, url: '', display: '' };
  }

  if (/^https?:\/\//i.test(cleaned)) {
    try {
      const parsed = new URL(cleaned);
      const allowedHosts = ['wa.me', 'api.whatsapp.com', 'chat.whatsapp.com', 'whatsapp.com', 'www.whatsapp.com'];
      if (!allowedHosts.includes(parsed.hostname.toLowerCase())) {
        return {
          valid: false,
          url: '',
          display,
          error: 'URL WhatsApp harus mengarah ke wa.me atau whatsapp.com.',
        };
      }
      return {
        valid: true,
        url: parsed.toString(),
        display: display || cleaned,
      };
    } catch {
      return {
        valid: false,
        url: '',
        display,
        error: 'Format URL WhatsApp tidak valid.',
      };
    }
  }

  // Treat as phone number input
  const digitsOnly = cleaned.replace(/[\s\-()+]/g, '');
  if (!/^\d{8,15}$/.test(digitsOnly)) {
    return {
      valid: false,
      url: '',
      display,
      error: 'Masukkan nomor WhatsApp yang valid (8–15 digit) atau tautan https://wa.me/...',
    };
  }
  const normalizedPhone = digitsOnly.startsWith('0')
    ? `62${digitsOnly.slice(1)}`
    : digitsOnly;

  return {
    valid: true,
    url: `https://wa.me/${normalizedPhone}`,
    display: display || cleaned,
  };
}
