import {
  collection,
  deleteDoc,
  doc,
  getDoc,
  getDocs,
  limit,
  orderBy,
  query,
  serverTimestamp,
  setDoc,
} from 'firebase/firestore';
import { auth, db, handleFirestoreError, OperationType } from './firebase';
import type {
  AdminUserRecord,
  LearningGuide,
  PortalSettingsData,
  PortalTool,
  SupportSettingsData,
} from '../shared/types';

function clampText(val: string, max: number): string {
  return (val || '').trim().slice(0, max);
}

export async function loadAndSeedFirestoreForAdmin(fallbackState: {
  portal: PortalSettingsData;
  tools: PortalTool[];
  guides: LearningGuide[];
  support: SupportSettingsData;
  admins: AdminUserRecord[];
}): Promise<{
  portal: PortalSettingsData;
  tools: PortalTool[];
  guides: LearningGuide[];
  support: SupportSettingsData;
  admins: AdminUserRecord[];
}> {
  const uid = auth.currentUser?.uid;
  if (!uid) return fallbackState;

  let portal = fallbackState.portal;
  let tools = fallbackState.tools;
  let guides = fallbackState.guides;
  let support = fallbackState.support;
  let admins = fallbackState.admins;

  // 1. Portal settings
  try {
    const portalRef = doc(db, 'portal_settings', 'main');
    const portalSnap = await getDoc(portalRef);
    if (portalSnap.exists()) {
      const d = portalSnap.data();
      portal = {
        ...portal,
        portalName: String(d.portalName || portal.portalName),
        portalDescription: String(d.portalDescription ?? portal.portalDescription),
        memberAccessEnabled: Boolean(d.memberAccessEnabled),
        hasAccessCode: fallbackState.portal.hasAccessCode,
        accessCodeVersion: fallbackState.portal.accessCodeVersion,
        updatedAt: d.updatedAt?.toDate?.()?.toISOString?.() || portal.updatedAt,
      };
    } else {
      await setDoc(portalRef, {
        portalName: clampText(portal.portalName, 120),
        portalDescription: clampText(portal.portalDescription, 600),
        memberAccessEnabled: Boolean(portal.memberAccessEnabled),
        hasAccessCode: Boolean(portal.hasAccessCode),
        accessCodeVersion: Math.max(1, portal.accessCodeVersion),
        updatedAt: serverTimestamp(),
        updatedBy: uid,
      });
    }
  } catch (err) {
    handleFirestoreError(err, OperationType.WRITE, 'portal_settings/main');
  }

  // 2. Tools
  try {
    const toolsSnap = await getDocs(
      query(collection(db, 'tools'), orderBy('order', 'asc'), limit(50)),
    );
    if (!toolsSnap.empty) {
      tools = toolsSnap.docs.map((snap) => {
        const d = snap.data();
        return {
          id: snap.id,
          name: String(d.name || ''),
          description: String(d.description || ''),
          externalUrl: String(d.externalUrl || 'URL BELUM DIISI'),
          iconKey: (d.iconKey || 'compass') as PortalTool['iconKey'],
          isActive: Boolean(d.isActive),
          order: Number(d.order ?? 1),
          updatedAt: d.updatedAt?.toDate?.()?.toISOString?.() || new Date().toISOString(),
        };
      });
    } else {
      for (const tool of tools) {
        await setDoc(doc(db, 'tools', tool.id), {
          name: clampText(tool.name, 120),
          description: clampText(tool.description, 1000),
          externalUrl: clampText(tool.externalUrl, 500),
          iconKey: tool.iconKey,
          isActive: Boolean(tool.isActive),
          order: Number(tool.order),
          updatedAt: serverTimestamp(),
          updatedBy: uid,
        });
      }
    }
  } catch (err) {
    handleFirestoreError(err, OperationType.LIST, 'tools');
  }

  // 3. Guides
  try {
    const guidesSnap = await getDocs(
      query(collection(db, 'guides'), orderBy('order', 'asc'), limit(50)),
    );
    if (!guidesSnap.empty) {
      guides = guidesSnap.docs.map((snap) => {
        const d = snap.data();
        return {
          id: snap.id,
          stepNumber: Number(d.stepNumber ?? 1),
          title: String(d.title || ''),
          description: String(d.description || ''),
          videoUrl: String(d.videoUrl || ''),
          materialUrl: String(d.materialUrl || ''),
          isPlaceholder: Boolean(d.isPlaceholder),
          isPublished: Boolean(d.isPublished),
          order: Number(d.order ?? 1),
          updatedAt: d.updatedAt?.toDate?.()?.toISOString?.() || new Date().toISOString(),
        };
      });
    } else {
      for (const guide of guides) {
        await setDoc(doc(db, 'guides', guide.id), {
          stepNumber: Number(guide.stepNumber),
          title: clampText(guide.title, 160),
          description: clampText(guide.description, 2000),
          videoUrl: clampText(guide.videoUrl, 500),
          materialUrl: clampText(guide.materialUrl, 500),
          isPlaceholder: Boolean(guide.isPlaceholder),
          isPublished: Boolean(guide.isPublished),
          order: Number(guide.order),
          updatedAt: serverTimestamp(),
          updatedBy: uid,
        });
      }
    }
  } catch (err) {
    handleFirestoreError(err, OperationType.LIST, 'guides');
  }

  // 4. Support settings
  try {
    const supportRef = doc(db, 'support_settings', 'main');
    const supportSnap = await getDoc(supportRef);
    if (supportSnap.exists()) {
      const d = supportSnap.data();
      support = {
        whatsappUrl: String(d.whatsappUrl || ''),
        whatsappDisplay: String(d.whatsappDisplay || ''),
        supportTitle: String(d.supportTitle || support.supportTitle),
        supportMessage: String(d.supportMessage || ''),
        instructionSteps: String(d.instructionSteps || ''),
        updatedAt: d.updatedAt?.toDate?.()?.toISOString?.() || support.updatedAt,
      };
    } else {
      await setDoc(supportRef, {
        whatsappUrl: clampText(support.whatsappUrl, 500),
        whatsappDisplay: clampText(support.whatsappDisplay, 80),
        supportTitle: clampText(support.supportTitle, 160),
        supportMessage: clampText(support.supportMessage, 1500),
        instructionSteps: clampText(support.instructionSteps, 1500),
        updatedAt: serverTimestamp(),
        updatedBy: uid,
      });
    }
  } catch (err) {
    handleFirestoreError(err, OperationType.WRITE, 'support_settings/main');
  }

  // 5. Admin users
  try {
    const adminsSnap = await getDocs(query(collection(db, 'admin_users'), limit(50)));
    if (!adminsSnap.empty) {
      admins = adminsSnap.docs.map((snap) => {
        const d = snap.data();
        return {
          email: String(d.email || snap.id),
          displayName: String(d.displayName || ''),
          role: (d.role === 'super_admin' ? 'super_admin' : 'admin') as AdminUserRecord['role'],
          isActive: Boolean(d.isActive),
          addedBy: String(d.addedBy || ''),
          createdAt: d.createdAt?.toDate?.()?.toISOString?.() || new Date().toISOString(),
          updatedAt: d.updatedAt?.toDate?.()?.toISOString?.() || new Date().toISOString(),
        };
      });
    } else {
      for (const admin of admins) {
        const emailKey = admin.email.toLowerCase();
        await setDoc(doc(db, 'admin_users', emailKey), {
          email: emailKey,
          displayName: clampText(admin.displayName, 120),
          role: admin.role,
          isActive: Boolean(admin.isActive),
          addedBy: uid,
          createdAt: serverTimestamp(),
          updatedAt: serverTimestamp(),
        });
      }
    }
  } catch (err) {
    handleFirestoreError(err, OperationType.LIST, 'admin_users');
  }

  return { portal, tools, guides, support, admins };
}

export async function savePortalSettingsToFirestore(portal: PortalSettingsData): Promise<void> {
  const uid = auth.currentUser?.uid;
  if (!uid) return;
  try {
    await setDoc(doc(db, 'portal_settings', 'main'), {
      portalName: clampText(portal.portalName, 120),
      portalDescription: clampText(portal.portalDescription, 600),
      memberAccessEnabled: Boolean(portal.memberAccessEnabled),
      hasAccessCode: Boolean(portal.hasAccessCode),
      accessCodeVersion: Math.max(1, portal.accessCodeVersion),
      updatedAt: serverTimestamp(),
      updatedBy: uid,
    });
  } catch (err) {
    handleFirestoreError(err, OperationType.WRITE, 'portal_settings/main');
  }
}

export async function saveToolToFirestore(tool: PortalTool): Promise<void> {
  const uid = auth.currentUser?.uid;
  if (!uid) return;
  try {
    await setDoc(doc(db, 'tools', tool.id), {
      name: clampText(tool.name, 120),
      description: clampText(tool.description, 1000),
      externalUrl: clampText(tool.externalUrl, 500),
      iconKey: tool.iconKey,
      isActive: Boolean(tool.isActive),
      order: Number(tool.order),
      updatedAt: serverTimestamp(),
      updatedBy: uid,
    });
  } catch (err) {
    handleFirestoreError(err, OperationType.WRITE, `tools/${tool.id}`);
  }
}

export async function deleteToolFromFirestore(id: string): Promise<void> {
  try {
    await deleteDoc(doc(db, 'tools', id));
  } catch (err) {
    handleFirestoreError(err, OperationType.DELETE, `tools/${id}`);
  }
}

export async function saveGuideToFirestore(guide: LearningGuide): Promise<void> {
  const uid = auth.currentUser?.uid;
  if (!uid) return;
  try {
    await setDoc(doc(db, 'guides', guide.id), {
      stepNumber: Number(guide.stepNumber),
      title: clampText(guide.title, 160),
      description: clampText(guide.description, 2000),
      videoUrl: clampText(guide.videoUrl, 500),
      materialUrl: clampText(guide.materialUrl, 500),
      isPlaceholder: Boolean(guide.isPlaceholder),
      isPublished: Boolean(guide.isPublished),
      order: Number(guide.order),
      updatedAt: serverTimestamp(),
      updatedBy: uid,
    });
  } catch (err) {
    handleFirestoreError(err, OperationType.WRITE, `guides/${guide.id}`);
  }
}

export async function deleteGuideFromFirestore(id: string): Promise<void> {
  try {
    await deleteDoc(doc(db, 'guides', id));
  } catch (err) {
    handleFirestoreError(err, OperationType.DELETE, `guides/${id}`);
  }
}

export async function saveSupportToFirestore(support: SupportSettingsData): Promise<void> {
  const uid = auth.currentUser?.uid;
  if (!uid) return;
  try {
    await setDoc(doc(db, 'support_settings', 'main'), {
      whatsappUrl: clampText(support.whatsappUrl, 500),
      whatsappDisplay: clampText(support.whatsappDisplay, 80),
      supportTitle: clampText(support.supportTitle, 160),
      supportMessage: clampText(support.supportMessage, 1500),
      instructionSteps: clampText(support.instructionSteps, 1500),
      updatedAt: serverTimestamp(),
      updatedBy: uid,
    });
  } catch (err) {
    handleFirestoreError(err, OperationType.WRITE, 'support_settings/main');
  }
}

export async function saveAdminUserToFirestore(admin: AdminUserRecord): Promise<void> {
  const uid = auth.currentUser?.uid;
  if (!uid) return;
  const emailKey = admin.email.trim().toLowerCase();
  try {
    await setDoc(doc(db, 'admin_users', emailKey), {
      email: emailKey,
      displayName: clampText(admin.displayName, 120),
      role: admin.role,
      isActive: Boolean(admin.isActive),
      addedBy: uid,
      createdAt: serverTimestamp(),
      updatedAt: serverTimestamp(),
    });
  } catch (err) {
    handleFirestoreError(err, OperationType.WRITE, `admin_users/${emailKey}`);
  }
}

export async function deleteAdminUserFromFirestore(email: string): Promise<void> {
  const emailKey = email.trim().toLowerCase();
  try {
    await deleteDoc(doc(db, 'admin_users', emailKey));
  } catch (err) {
    handleFirestoreError(err, OperationType.DELETE, `admin_users/${emailKey}`);
  }
}
