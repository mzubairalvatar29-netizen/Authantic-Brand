export type ToolIconKey = 'compass' | 'sparkles' | 'video' | 'layers' | 'wand' | 'globe';

export const URL_PLACEHOLDER = 'URL BELUM DIISI';

export interface PortalSettingsData {
  portalName: string;
  portalDescription: string;
  memberAccessEnabled: boolean;
  hasAccessCode: boolean;
  accessCodeVersion: number;
  updatedAt: string;
}

export interface PortalTool {
  id: string;
  name: string;
  description: string;
  externalUrl: string;
  iconKey: ToolIconKey;
  isActive: boolean;
  order: number;
  updatedAt: string;
}

export interface LearningGuide {
  id: string;
  stepNumber: number;
  title: string;
  description: string;
  videoUrl: string;
  materialUrl: string;
  isPlaceholder: boolean;
  isPublished: boolean;
  order: number;
  updatedAt: string;
}

export interface SupportSettingsData {
  whatsappUrl: string;
  whatsappDisplay: string;
  supportTitle: string;
  supportMessage: string;
  instructionSteps: string;
  updatedAt: string;
}

export interface AdminUserRecord {
  email: string;
  displayName: string;
  role: 'super_admin' | 'admin';
  isActive: boolean;
  addedBy: string;
  createdAt: string;
  updatedAt: string;
}

export interface PublicPortalInfo {
  portalName: string;
  portalDescription: string;
  memberAccessEnabled: boolean;
  hasAccessCode: boolean;
  memberAuthenticated: boolean;
}

export interface MemberDashboardPayload {
  portalName: string;
  portalDescription: string;
  tools: PortalTool[];
  guides: LearningGuide[];
  support: SupportSettingsData;
  sessionExpiresAt: number;
}
