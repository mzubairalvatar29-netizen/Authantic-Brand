import fs from 'node:fs';
import path from 'node:path';
import crypto from 'node:crypto';
import {
  AdminUserRecord,
  LearningGuide,
  PortalSettingsData,
  PortalTool,
  SupportSettingsData,
  URL_PLACEHOLDER,
} from '../src/shared/types';
import {
  hashAccessCode,
  hashAdminPin,
  verifyAccessCode,
  verifyAdminPinHash,
} from './security';

export const BOOTSTRAPPED_ADMIN_EMAIL = 'mzubairalvatar29@gmail.com';

export interface StoredPortalState {
  portal: PortalSettingsData & {
    accessCodeHash: string | null;
    adminCodeOverride: boolean;
  };
  adminPinHash?: string | null;
  adminPinVersion?: number;
  tools: PortalTool[];
  guides: LearningGuide[];
  support: SupportSettingsData;
  admins: AdminUserRecord[];
}

const DATA_DIR = path.resolve(process.cwd(), '.data');
const STATE_FILE = path.join(DATA_DIR, 'portal-state.json');

function createInitialState(): StoredPortalState {
  const now = new Date().toISOString();
  return {
    portal: {
      portalName: 'Brand Otentik Portal',
      portalDescription:
        'Ruang belajar eksklusif dan pusat akses tools resmi bagi member produk digital Brand Otentik.',
      memberAccessEnabled: true,
      hasAccessCode: Boolean(process.env.MEMBER_ACCESS_CODE?.trim()),
      accessCodeVersion: 1,
      accessCodeHash: null,
      adminCodeOverride: false,
      updatedAt: now,
    },
    adminPinHash: null,
    adminPinVersion: 1,
    tools: [
      {
        id: 'authentic-brand-finder',
        name: 'Authentic Brand Finder',
        description:
          'Bantu Anda menggali keunikan personal, nilai inti, serta positioning brand yang paling otentik dan relevan dengan audiens Anda.',
        externalUrl: URL_PLACEHOLDER,
        iconKey: 'compass',
        isActive: true,
        order: 1,
        updatedAt: now,
      },
      {
        id: 'lubrum-ai',
        name: 'LUBRUM AI',
        description:
          'Rancang ide konten, sudut pandang cerita, dan narasi Marketing Hati yang selaras dengan karakter brand Anda.',
        externalUrl: URL_PLACEHOLDER,
        iconKey: 'sparkles',
        isActive: true,
        order: 2,
        updatedAt: now,
      },
      {
        id: 'ai-video-editor',
        name: 'AI Video Editor',
        description:
          'Produksi dan sunting video konten secara lebih terstruktur agar pesan brand tersampaikan dengan rapi dan menarik.',
        externalUrl: URL_PLACEHOLDER,
        iconKey: 'video',
        isActive: true,
        order: 3,
        updatedAt: now,
      },
    ],
    guides: [
      {
        id: 'step-1-fondasi',
        stepNumber: 1,
        title: 'Pahami Materi Utama Brand Otentik',
        description:
          'KONTEN SEDANG DILENGKAPI — Pelajari kerangka dasar Brand Otentik agar Anda memahami filosofi positioning, nilai inti, dan arah komunikasi sebelum masuk ke tahap praktik.',
        videoUrl: '',
        materialUrl: '',
        isPlaceholder: true,
        isPublished: true,
        order: 1,
        updatedAt: now,
      },
      {
        id: 'step-2-brand-finder',
        stepNumber: 2,
        title: 'Gunakan Authentic Brand Finder untuk Menemukan Personal Brand Otentik',
        description:
          'KONTEN SEDANG DILENGKAPI — Ikuti panduan penggunaan Authentic Brand Finder untuk memetakan kekuatan unik, audiens ideal, dan pesan pembeda Anda.',
        videoUrl: '',
        materialUrl: '',
        isPlaceholder: true,
        isPublished: true,
        order: 2,
        updatedAt: now,
      },
      {
        id: 'step-3-lubrum-ai',
        stepNumber: 3,
        title: 'Gunakan LUBRUM AI untuk Ide Konten & Marketing Hati',
        description:
          'KONTEN SEDANG DILENGKAPI — Terapkan hasil positioning Anda ke dalam LUBRUM AI untuk menyusun ide konten, hook, dan copywriting berbasis Marketing Hati.',
        videoUrl: '',
        materialUrl: '',
        isPlaceholder: true,
        isPublished: true,
        order: 3,
        updatedAt: now,
      },
      {
        id: 'step-4-video-editor',
        stepNumber: 4,
        title: 'Gunakan AI Video Editor untuk Produksi & Penyuntingan Video',
        description:
          'KONTEN SEDANG DILENGKAPI — Ubah naskah dari langkah sebelumnya menjadi video siap tayang dengan alur produksi yang ringkas menggunakan AI Video Editor.',
        videoUrl: '',
        materialUrl: '',
        isPlaceholder: true,
        isPublished: true,
        order: 4,
        updatedAt: now,
      },
    ],
    support: {
      whatsappUrl: '',
      whatsappDisplay: '',
      supportTitle: 'Butuh Bantuan Menggunakan Portal?',
      supportMessage:
        'Jika Anda mengalami kendala saat membuka tools, mengikuti urutan panduan, atau membutuhkan bantuan terkait akses member Lynk.id, silakan hubungi admin kami dengan ramah.',
      instructionSteps:
        '1. Siapkan bukti pembelian atau nama lengkap yang digunakan di Lynk.id.\n2. Tuliskan kendala atau langkah panduan yang sedang Anda kerjakan.\n3. Klik tombol WhatsApp Admin setelah tautan kontak tersedia.',
      updatedAt: now,
    },
    admins: [
      {
        email: BOOTSTRAPPED_ADMIN_EMAIL,
        displayName: 'Administrator Utama',
        role: 'super_admin',
        isActive: true,
        addedBy: 'system',
        createdAt: now,
        updatedAt: now,
      },
    ],
  };
}

class PortalStore {
  private state: StoredPortalState;
  private sessionSecret: string;
  private dirty = false;

  constructor() {
    this.sessionSecret =
      process.env.SESSION_SECRET?.trim() ||
      crypto.randomBytes(32).toString('hex');
    this.state = this.loadState();
  }

  private loadState(): StoredPortalState {
    try {
      if (fs.existsSync(STATE_FILE)) {
        const raw = fs.readFileSync(STATE_FILE, 'utf8');
        const parsed = JSON.parse(raw) as StoredPortalState;
        if (parsed && parsed.portal && Array.isArray(parsed.tools) && Array.isArray(parsed.guides)) {
          return parsed;
        }
      }
    } catch {
      // Fallback to fresh initial state if unreadable
    }
    const initial = createInitialState();
    this.saveState(initial, false);
    return initial;
  }

  private saveState(nextState: StoredPortalState, markDirty = true): void {
    this.state = nextState;
    if (markDirty) {
      this.dirty = true;
    }
    try {
      if (!fs.existsSync(DATA_DIR)) {
        fs.mkdirSync(DATA_DIR, { recursive: true });
      }
      fs.writeFileSync(STATE_FILE, JSON.stringify(nextState, null, 2), 'utf8');
    } catch {
      // Continue operating in memory (and external serverless storage) if filesystem is read-only
    }
  }

  hydrateExternalState(external: StoredPortalState | null | undefined): void {
    if (
      external &&
      external.portal &&
      Array.isArray(external.tools) &&
      Array.isArray(external.guides)
    ) {
      this.state = external;
      this.dirty = false;
    }
  }

  exportStateSnapshot(): StoredPortalState {
    return JSON.parse(JSON.stringify(this.state)) as StoredPortalState;
  }

  isDirty(): boolean {
    return this.dirty;
  }

  clearDirty(): void {
    this.dirty = false;
  }

  getSessionSecret(): string {
    return this.sessionSecret;
  }

  hasConfiguredAccessCode(): boolean {
    if (this.state.portal.adminCodeOverride && this.state.portal.accessCodeHash) {
      return true;
    }
    if (this.state.portal.accessCodeHash) {
      return true;
    }
    return Boolean(process.env.MEMBER_ACCESS_CODE?.trim());
  }

  verifyMemberCode(inputCode: string): boolean {
    if (this.state.portal.accessCodeHash) {
      return verifyAccessCode(inputCode, this.state.portal.accessCodeHash);
    }
    const envCode = process.env.MEMBER_ACCESS_CODE?.trim();
    if (!envCode) return false;
    const a = Buffer.from(inputCode.trim(), 'utf8');
    const b = Buffer.from(envCode, 'utf8');
    if (a.length !== b.length) return false;
    return crypto.timingSafeEqual(a, b);
  }

  isAdminPinEnvControlled(): boolean {
    return Boolean(process.env.ADMIN_ACCESS_CODE?.trim());
  }

  hasConfiguredAdminPin(): boolean {
    return Boolean(process.env.ADMIN_ACCESS_CODE?.trim() || this.state.adminPinHash);
  }

  getAdminPinVersion(): number {
    return this.state.adminPinVersion || 1;
  }

  verifyAdminPinCode(inputPin: string): boolean {
    const envPin = process.env.ADMIN_ACCESS_CODE?.trim();
    if (envPin) {
      const a = Buffer.from(inputPin.trim(), 'utf8');
      const b = Buffer.from(envPin, 'utf8');
      if (a.length !== b.length) return false;
      return crypto.timingSafeEqual(a, b);
    }
    if (!this.state.adminPinHash) return false;
    return verifyAdminPinHash(inputPin, this.state.adminPinHash);
  }

  setupInitialAdminPin(pin: string): void {
    if (this.hasConfiguredAdminPin()) {
      throw new Error('Kode keamanan admin sudah diatur.');
    }
    const pinHash = hashAdminPin(pin);
    this.saveState({
      ...this.state,
      adminPinHash: pinHash,
      adminPinVersion: (this.state.adminPinVersion || 0) + 1,
    });
  }

  rotateAdminPin(newPin: string): number {
    if (this.isAdminPinEnvControlled()) {
      throw new Error(
        'Kode keamanan admin saat ini diatur melalui environment secret ADMIN_ACCESS_CODE.',
      );
    }
    const pinHash = hashAdminPin(newPin);
    const nextVersion = (this.state.adminPinVersion || 1) + 1;
    this.saveState({
      ...this.state,
      adminPinHash: pinHash,
      adminPinVersion: nextVersion,
    });
    return nextVersion;
  }

  getPublicPortalSettings(): PortalSettingsData {
    const { portal } = this.state;
    return {
      portalName: portal.portalName,
      portalDescription: portal.portalDescription,
      memberAccessEnabled: portal.memberAccessEnabled,
      hasAccessCode: this.hasConfiguredAccessCode(),
      accessCodeVersion: portal.accessCodeVersion,
      updatedAt: portal.updatedAt,
    };
  }

  getTools(onlyActive = false): PortalTool[] {
    return [...this.state.tools]
      .filter((t) => (onlyActive ? t.isActive : true))
      .sort((a, b) => a.order - b.order);
  }

  getGuides(onlyPublished = false): LearningGuide[] {
    return [...this.state.guides]
      .filter((g) => (onlyPublished ? g.isPublished : true))
      .sort((a, b) => a.order - b.order);
  }

  getSupport(): SupportSettingsData {
    return { ...this.state.support };
  }

  getAdmins(): AdminUserRecord[] {
    return [...this.state.admins];
  }

  isAuthorizedAdminEmail(email: string | undefined): boolean {
    if (!email) return false;
    const normalized = email.trim().toLowerCase();
    if (normalized === BOOTSTRAPPED_ADMIN_EMAIL.toLowerCase()) {
      return true;
    }
    const envAdmins = (process.env.ADMIN_EMAILS || '')
      .split(',')
      .map((s) => s.trim().toLowerCase())
      .filter(Boolean);
    if (envAdmins.includes(normalized)) {
      return true;
    }
    return this.state.admins.some(
      (a) => a.email.toLowerCase() === normalized && a.isActive,
    );
  }

  updatePortalSettings(patch: {
    portalName: string;
    portalDescription: string;
    memberAccessEnabled: boolean;
  }): PortalSettingsData {
    const now = new Date().toISOString();
    this.saveState({
      ...this.state,
      portal: {
        ...this.state.portal,
        portalName: patch.portalName,
        portalDescription: patch.portalDescription,
        memberAccessEnabled: patch.memberAccessEnabled,
        updatedAt: now,
      },
    });
    return this.getPublicPortalSettings();
  }

  updateAccessCode(newCode: string): PortalSettingsData {
    const hash = hashAccessCode(newCode);
    const now = new Date().toISOString();
    const nextVersion = this.state.portal.accessCodeVersion + 1;
    this.saveState({
      ...this.state,
      portal: {
        ...this.state.portal,
        accessCodeHash: hash,
        hasAccessCode: true,
        adminCodeOverride: true,
        accessCodeVersion: nextVersion,
        updatedAt: now,
      },
    });
    return this.getPublicPortalSettings();
  }

  upsertTool(tool: PortalTool): PortalTool {
    const idx = this.state.tools.findIndex((t) => t.id === tool.id);
    const nextTools = [...this.state.tools];
    if (idx >= 0) {
      nextTools[idx] = tool;
    } else {
      nextTools.push(tool);
    }
    this.saveState({ ...this.state, tools: nextTools });
    return tool;
  }

  deleteTool(id: string): boolean {
    const nextTools = this.state.tools.filter((t) => t.id !== id);
    if (nextTools.length === this.state.tools.length) return false;
    this.saveState({ ...this.state, tools: nextTools });
    return true;
  }

  upsertGuide(guide: LearningGuide): LearningGuide {
    const idx = this.state.guides.findIndex((g) => g.id === guide.id);
    const nextGuides = [...this.state.guides];
    if (idx >= 0) {
      nextGuides[idx] = guide;
    } else {
      nextGuides.push(guide);
    }
    this.saveState({ ...this.state, guides: nextGuides });
    return guide;
  }

  deleteGuide(id: string): boolean {
    const nextGuides = this.state.guides.filter((g) => g.id !== id);
    if (nextGuides.length === this.state.guides.length) return false;
    this.saveState({ ...this.state, guides: nextGuides });
    return true;
  }

  updateSupport(support: SupportSettingsData): SupportSettingsData {
    this.saveState({ ...this.state, support });
    return this.getSupport();
  }

  upsertAdmin(admin: AdminUserRecord): AdminUserRecord {
    const emailLower = admin.email.toLowerCase();
    const idx = this.state.admins.findIndex((a) => a.email.toLowerCase() === emailLower);
    const nextAdmins = [...this.state.admins];
    if (idx >= 0) {
      nextAdmins[idx] = { ...admin, email: emailLower };
    } else {
      nextAdmins.push({ ...admin, email: emailLower });
    }
    this.saveState({ ...this.state, admins: nextAdmins });
    return { ...admin, email: emailLower };
  }

  deleteAdmin(email: string): boolean {
    const emailLower = email.toLowerCase();
    if (emailLower === BOOTSTRAPPED_ADMIN_EMAIL.toLowerCase()) return false;
    const nextAdmins = this.state.admins.filter((a) => a.email.toLowerCase() !== emailLower);
    if (nextAdmins.length === this.state.admins.length) return false;
    this.saveState({ ...this.state, admins: nextAdmins });
    return true;
  }

  syncFromFirestore(payload: {
    portal?: Partial<PortalSettingsData>;
    tools?: PortalTool[];
    guides?: LearningGuide[];
    support?: SupportSettingsData;
    admins?: AdminUserRecord[];
  }): void {
    const nextState = { ...this.state };
    if (payload.portal) {
      nextState.portal = {
        ...nextState.portal,
        portalName: payload.portal.portalName ?? nextState.portal.portalName,
        portalDescription: payload.portal.portalDescription ?? nextState.portal.portalDescription,
        memberAccessEnabled:
          typeof payload.portal.memberAccessEnabled === 'boolean'
            ? payload.portal.memberAccessEnabled
            : nextState.portal.memberAccessEnabled,
        updatedAt: payload.portal.updatedAt ?? nextState.portal.updatedAt,
      };
    }
    if (Array.isArray(payload.tools) && payload.tools.length > 0) {
      nextState.tools = payload.tools;
    }
    if (Array.isArray(payload.guides) && payload.guides.length > 0) {
      nextState.guides = payload.guides;
    }
    if (payload.support) {
      nextState.support = payload.support;
    }
    if (Array.isArray(payload.admins) && payload.admins.length > 0) {
      const merged = new Map<string, AdminUserRecord>();
      for (const a of nextState.admins) merged.set(a.email.toLowerCase(), a);
      for (const a of payload.admins) merged.set(a.email.toLowerCase(), a);
      nextState.admins = Array.from(merged.values());
    }
    this.saveState(nextState);
  }
}

export const portalStore = new PortalStore();
