import fs from 'node:fs';
import path from 'node:path';
import type { NextFunction, Request, Response } from 'express';
import { getApp, getApps, initializeApp } from 'firebase-admin/app';
import { getAuth } from 'firebase-admin/auth';
import { portalStore } from './store';

interface FirebaseAppletConfig {
  projectId: string;
}

function loadFirebaseProjectId(): string | null {
  const envProjectId = process.env.FIREBASE_PROJECT_ID?.trim();
  if (envProjectId && envProjectId !== 'remixed-project-id') {
    return envProjectId;
  }

  const candidatePaths = [
    path.resolve(process.cwd(), 'firebase-applet-config.json'),
    path.resolve(process.cwd(), '..', '..', 'firebase-applet-config.json'),
  ];

  for (const configPath of candidatePaths) {
    try {
      if (!fs.existsSync(configPath)) continue;
      const raw = fs.readFileSync(configPath, 'utf8');
      const parsed = JSON.parse(raw) as Partial<FirebaseAppletConfig>;
      if (parsed.projectId && parsed.projectId !== 'remixed-project-id') {
        return parsed.projectId;
      }
    } catch {
      // Try next candidate path
    }
  }

  return null;
}

const projectId = loadFirebaseProjectId();
const adminApp = projectId
  ? getApps().length
    ? getApp()
    : initializeApp({ projectId })
  : null;

export interface AuthenticatedAdminRequest extends Request {
  adminUser?: {
    uid: string;
    email: string;
  };
}

export async function requireAdmin(
  req: AuthenticatedAdminRequest,
  res: Response,
  next: NextFunction,
): Promise<void> {
  if (!adminApp) {
    res.status(503).json({
      error: 'Konfigurasi Firebase proyek belum tersedia di server.',
    });
    return;
  }

  const authHeader = req.get('authorization') || '';
  if (!authHeader.startsWith('Bearer ')) {
    res.status(401).json({
      error: 'Sesi administrator tidak ditemukan. Silakan login kembali.',
    });
    return;
  }

  const token = authHeader.slice('Bearer '.length).trim();
  if (!token) {
    res.status(401).json({
      error: 'Token otentikasi administrator kosong.',
    });
    return;
  }

  try {
    const decoded = await getAuth(adminApp).verifyIdToken(token);
    if (!decoded.email || decoded.email_verified !== true) {
      res.status(403).json({
        error: 'Email akun Google Anda belum terverifikasi.',
      });
      return;
    }

    if (!portalStore.isAuthorizedAdminEmail(decoded.email)) {
      res.status(403).json({
        error: 'Akses ditolak. Akun Google ini tidak terdaftar sebagai administrator resmi.',
      });
      return;
    }

    req.adminUser = {
      uid: decoded.uid,
      email: decoded.email.toLowerCase(),
    };
    next();
  } catch {
    res.status(401).json({
      error: 'Token administrator tidak valid atau sudah kedaluwarsa. Silakan login ulang.',
    });
  }
}
