import { useCallback, useEffect, useState, type FormEvent } from 'react';
import { useNavigate } from 'react-router-dom';
import {
  AlertCircle,
  ArrowDown,
  ArrowUp,
  CheckCircle2,
  Eye,
  EyeOff,
  KeyRound,
  Plus,
  Save,
  ShieldCheck,
  Trash2,
  UserPlus,
} from 'lucide-react';
import { auth, onAuthStateChanged, signOut, type User } from '../lib/firebase';
import { ApiError, apiFetch } from '../lib/api';
import {
  deleteAdminUserFromFirestore,
  deleteGuideFromFirestore,
  deleteToolFromFirestore,
  loadAndSeedFirestoreForAdmin,
  saveAdminUserToFirestore,
  saveGuideToFirestore,
  savePortalSettingsToFirestore,
  saveSupportToFirestore,
  saveToolToFirestore,
} from '../lib/firestoreAdminSync';
import { PortalHeader } from '../components/PortalHeader';
import { PortalFooter } from '../components/PortalFooter';
import {
  URL_PLACEHOLDER,
  type AdminUserRecord,
  type LearningGuide,
  type PortalSettingsData,
  type PortalTool,
  type SupportSettingsData,
  type ToolIconKey,
} from '../shared/types';

type AdminTab = 'portal' | 'tools' | 'guides' | 'support';

interface AdminStateResponse {
  portal: PortalSettingsData;
  tools: PortalTool[];
  guides: LearningGuide[];
  support: SupportSettingsData;
  admins: AdminUserRecord[];
  adminPinEnvControlled?: boolean;
}

interface AdminMeResponse {
  authorized: boolean;
  email: string;
  hasAdminPin: boolean;
  pinVerified: boolean;
  envControlled: boolean;
}

const ICON_OPTIONS: { value: ToolIconKey; label: string }[] = [
  { value: 'compass', label: 'Kompas (Brand Finder)' },
  { value: 'sparkles', label: 'Kilau AI (LUBRUM AI)' },
  { value: 'video', label: 'Video (AI Video Editor)' },
  { value: 'layers', label: 'Lapisan Modul' },
  { value: 'wand', label: 'Asisten Kreatif' },
  { value: 'globe', label: 'Aplikasi Web' },
];

export function AdminDashboardPage() {
  const navigate = useNavigate();
  const [user, setUser] = useState<User | null>(null);
  const [loading, setLoading] = useState(true);
  const [activeTab, setActiveTab] = useState<AdminTab>('portal');
  const [statusBanner, setStatusBanner] = useState<{
    type: 'success' | 'error';
    message: string;
  } | null>(null);
  const [busyAction, setBusyAction] = useState<string | null>(null);

  // Portal Settings state
  const [portal, setPortal] = useState<PortalSettingsData | null>(null);
  const [portalName, setPortalName] = useState('');
  const [portalDescription, setPortalDescription] = useState('');
  const [memberAccessEnabled, setMemberAccessEnabled] = useState(true);
  const [newAccessCode, setNewAccessCode] = useState('');
  const [adminPinEnvControlled, setAdminPinEnvControlled] = useState(false);
  const [newAdminPin, setNewAdminPin] = useState('');
  const [showNewAdminPin, setShowNewAdminPin] = useState(false);

  // Admins state
  const [admins, setAdmins] = useState<AdminUserRecord[]>([]);
  const [newAdminEmail, setNewAdminEmail] = useState('');
  const [newAdminName, setNewAdminName] = useState('');

  // Tools state
  const [tools, setTools] = useState<PortalTool[]>([]);
  const [newToolName, setNewToolName] = useState('');
  const [newToolDesc, setNewToolDesc] = useState('');
  const [newToolUrl, setNewToolUrl] = useState('');
  const [newToolIcon, setNewToolIcon] = useState<ToolIconKey>('layers');

  // Guides state
  const [guides, setGuides] = useState<LearningGuide[]>([]);
  const [newGuideTitle, setNewGuideTitle] = useState('');
  const [newGuideDesc, setNewGuideDesc] = useState('');
  const [newGuideVideo, setNewGuideVideo] = useState('');
  const [newGuideMaterial, setNewGuideMaterial] = useState('');
  const [newGuidePlaceholder, setNewGuidePlaceholder] = useState(false);

  // Support state
  const [whatsappInput, setWhatsappInput] = useState('');
  const [whatsappDisplay, setWhatsappDisplay] = useState('');
  const [supportTitle, setSupportTitle] = useState('');
  const [supportMessage, setSupportMessage] = useState('');
  const [instructionSteps, setInstructionSteps] = useState('');

  const hydrateLocalForms = useCallback((state: AdminStateResponse) => {
    setPortal(state.portal);
    setPortalName(state.portal.portalName);
    setPortalDescription(state.portal.portalDescription);
    setMemberAccessEnabled(state.portal.memberAccessEnabled);

    setTools(state.tools);
    setGuides(state.guides);
    setAdmins(state.admins);

    setWhatsappInput(state.support.whatsappUrl);
    setWhatsappDisplay(state.support.whatsappDisplay);
    setSupportTitle(state.support.supportTitle);
    setSupportMessage(state.support.supportMessage);
    setInstructionSteps(state.support.instructionSteps);
    setAdminPinEnvControlled(Boolean(state.adminPinEnvControlled));
  }, []);

  useEffect(() => {
    const unsubscribe = onAuthStateChanged(auth, async (firebaseUser) => {
      if (!firebaseUser) {
        navigate('/admin/login', { replace: true });
        return;
      }

      setUser(firebaseUser);
      setLoading(true);

      try {
        const token = await firebaseUser.getIdToken();
        const me = await apiFetch<AdminMeResponse>('/api/admin/me', {
          adminToken: token,
        });
        if (!me.pinVerified) {
          navigate('/admin/login', { replace: true });
          return;
        }
        const serverState = await apiFetch<AdminStateResponse>('/api/admin/state', {
          adminToken: token,
        });

        let finalState = serverState;
        try {
          const firestoreState = await loadAndSeedFirestoreForAdmin(serverState);
          finalState = firestoreState;
          await apiFetch('/api/admin/sync', {
            method: 'POST',
            adminToken: token,
            body: JSON.stringify(firestoreState),
          });
        } catch (fsErr) {
          console.error('Sinkronisasi Firestore mengalami kendala:', fsErr);
        }

        hydrateLocalForms(finalState);
      } catch (err) {
        if (err instanceof ApiError && (err.status === 401 || err.status === 403)) {
          navigate('/admin/login', { replace: true });
          return;
        }
        setStatusBanner({
          type: 'error',
          message:
            err instanceof Error
              ? err.message
              : 'Gagal memuat panel administrator.',
        });
      } finally {
        setLoading(false);
      }
    });

    return unsubscribe;
  }, [hydrateLocalForms, navigate]);

  async function getToken(): Promise<string> {
    if (!auth.currentUser) {
      throw new Error('Sesi administrator telah berakhir. Silakan login kembali.');
    }
    return auth.currentUser.getIdToken();
  }

  async function handleLogout() {
    try {
      await apiFetch('/api/admin/logout-pin', { method: 'POST' });
    } catch {
      // Tetap lanjutkan proses logout Google
    }
    await signOut(auth);
    navigate('/admin/login', { replace: true });
  }

  // --- A. Portal Settings Handlers ---
  async function handleSavePortal(e: FormEvent) {
    e.preventDefault();
    setStatusBanner(null);
    setBusyAction('save-portal');
    try {
      const token = await getToken();
      const res = await apiFetch<{ portal: PortalSettingsData }>('/api/admin/portal', {
        method: 'PUT',
        adminToken: token,
        body: JSON.stringify({
          portalName,
          portalDescription,
          memberAccessEnabled,
        }),
      });
      await savePortalSettingsToFirestore(res.portal);
      setPortal(res.portal);
      setStatusBanner({
        type: 'success',
        message: 'Pengaturan portal berhasil disimpan ke server dan Cloud Firestore.',
      });
    } catch (err) {
      setStatusBanner({
        type: 'error',
        message: err instanceof Error ? err.message : 'Gagal menyimpan pengaturan portal.',
      });
    } finally {
      setBusyAction(null);
    }
  }

  async function handleRotateAccessCode(e: FormEvent) {
    e.preventDefault();
    setStatusBanner(null);
    if (newAccessCode.trim().length < 4) {
      setStatusBanner({
        type: 'error',
        message: 'Kode akses member baru minimal 4 karakter.',
      });
      return;
    }

    setBusyAction('rotate-code');
    try {
      const token = await getToken();
      const res = await apiFetch<{ portal: PortalSettingsData; message: string }>(
        '/api/admin/access-code',
        {
          method: 'POST',
          adminToken: token,
          body: JSON.stringify({ newCode: newAccessCode.trim() }),
        },
      );
      await savePortalSettingsToFirestore(res.portal);
      setPortal(res.portal);
      setNewAccessCode('');
      setStatusBanner({
        type: 'success',
        message: res.message,
      });
    } catch (err) {
      setStatusBanner({
        type: 'error',
        message: err instanceof Error ? err.message : 'Gagal memperbarui kode akses.',
      });
    } finally {
      setBusyAction(null);
    }
  }

  async function handleChangeAdminPin(e: FormEvent) {
    e.preventDefault();
    setStatusBanner(null);
    const cleaned = newAdminPin.trim();
    if (!/^\d{6}$/.test(cleaned)) {
      setStatusBanner({
        type: 'error',
        message: 'Kode keamanan admin harus terdiri dari tepat 6 angka.',
      });
      return;
    }

    setBusyAction('change-admin-pin');
    try {
      const token = await getToken();
      const res = await apiFetch<{ ok: boolean; message: string }>('/api/admin/change-pin', {
        method: 'POST',
        adminToken: token,
        body: JSON.stringify({ newPin: cleaned }),
      });
      setNewAdminPin('');
      setStatusBanner({
        type: 'success',
        message: res.message,
      });
    } catch (err) {
      setStatusBanner({
        type: 'error',
        message:
          err instanceof Error ? err.message : 'Gagal memperbarui kode keamanan admin.',
      });
    } finally {
      setBusyAction(null);
    }
  }

  async function handleAddAdmin(e: FormEvent) {
    e.preventDefault();
    setStatusBanner(null);
    setBusyAction('add-admin');
    try {
      const token = await getToken();
      const res = await apiFetch<{ admin: AdminUserRecord }>('/api/admin/admins', {
        method: 'POST',
        adminToken: token,
        body: JSON.stringify({
          email: newAdminEmail.trim(),
          displayName: newAdminName.trim() || 'Administrator',
          role: 'admin',
        }),
      });
      await saveAdminUserToFirestore(res.admin);
      setAdmins((prev) => {
        const filtered = prev.filter((a) => a.email !== res.admin.email);
        return [...filtered, res.admin];
      });
      setNewAdminEmail('');
      setNewAdminName('');
      setStatusBanner({
        type: 'success',
        message: `Admin ${res.admin.email} berhasil ditambahkan.`,
      });
    } catch (err) {
      setStatusBanner({
        type: 'error',
        message: err instanceof Error ? err.message : 'Gagal menambahkan admin.',
      });
    } finally {
      setBusyAction(null);
    }
  }

  async function handleDeleteAdmin(email: string) {
    setStatusBanner(null);
    setBusyAction(`del-admin-${email}`);
    try {
      const token = await getToken();
      await apiFetch(`/api/admin/admins/${encodeURIComponent(email)}`, {
        method: 'DELETE',
        adminToken: token,
      });
      await deleteAdminUserFromFirestore(email);
      setAdmins((prev) => prev.filter((a) => a.email !== email));
      setStatusBanner({
        type: 'success',
        message: `Akses admin untuk ${email} telah dicabut.`,
      });
    } catch (err) {
      setStatusBanner({
        type: 'error',
        message: err instanceof Error ? err.message : 'Gagal menghapus admin.',
      });
    } finally {
      setBusyAction(null);
    }
  }

  // --- B. Tools Handlers ---
  async function handleSaveTool(tool: PortalTool) {
    setStatusBanner(null);
    setBusyAction(`save-tool-${tool.id}`);
    try {
      const token = await getToken();
      const res = await apiFetch<{ tool: PortalTool }>(
        `/api/admin/tools/${encodeURIComponent(tool.id)}`,
        {
          method: 'PUT',
          adminToken: token,
          body: JSON.stringify(tool),
        },
      );
      await saveToolToFirestore(res.tool);
      setTools((prev) =>
        prev
          .map((t) => (t.id === res.tool.id ? res.tool : t))
          .sort((a, b) => a.order - b.order),
      );
      setStatusBanner({
        type: 'success',
        message: `Tool "${res.tool.name}" berhasil diperbarui.`,
      });
    } catch (err) {
      setStatusBanner({
        type: 'error',
        message: err instanceof Error ? err.message : 'Gagal memperbarui tool.',
      });
    } finally {
      setBusyAction(null);
    }
  }

  async function handleMoveTool(index: number, direction: -1 | 1) {
    const targetIdx = index + direction;
    if (targetIdx < 0 || targetIdx >= tools.length) return;
    const sorted = [...tools].sort((a, b) => a.order - b.order);
    const current = { ...sorted[index] };
    const neighbor = { ...sorted[targetIdx] };
    const tempOrder = current.order;
    current.order = neighbor.order === tempOrder ? tempOrder + direction : neighbor.order;
    neighbor.order = tempOrder;

    setBusyAction(`move-tool-${current.id}`);
    try {
      const token = await getToken();
      const [resA, resB] = await Promise.all([
        apiFetch<{ tool: PortalTool }>(`/api/admin/tools/${encodeURIComponent(current.id)}`, {
          method: 'PUT',
          adminToken: token,
          body: JSON.stringify(current),
        }),
        apiFetch<{ tool: PortalTool }>(`/api/admin/tools/${encodeURIComponent(neighbor.id)}`, {
          method: 'PUT',
          adminToken: token,
          body: JSON.stringify(neighbor),
        }),
      ]);
      await Promise.all([
        saveToolToFirestore(resA.tool),
        saveToolToFirestore(resB.tool),
      ]);
      setTools((prev) =>
        prev
          .map((t) =>
            t.id === resA.tool.id ? resA.tool : t.id === resB.tool.id ? resB.tool : t,
          )
          .sort((a, b) => a.order - b.order),
      );
    } catch (err) {
      setStatusBanner({
        type: 'error',
        message: err instanceof Error ? err.message : 'Gagal mengubah urutan tool.',
      });
    } finally {
      setBusyAction(null);
    }
  }

  async function handleCreateTool(e: FormEvent) {
    e.preventDefault();
    setStatusBanner(null);
    setBusyAction('create-tool');
    try {
      const token = await getToken();
      const nextOrder =
        tools.length > 0 ? Math.max(...tools.map((t) => t.order)) + 1 : 1;
      const res = await apiFetch<{ tool: PortalTool }>('/api/admin/tools', {
        method: 'POST',
        adminToken: token,
        body: JSON.stringify({
          name: newToolName,
          description: newToolDesc,
          externalUrl: newToolUrl.trim() || URL_PLACEHOLDER,
          iconKey: newToolIcon,
          isActive: true,
          order: nextOrder,
        }),
      });
      await saveToolToFirestore(res.tool);
      setTools((prev) => [...prev, res.tool].sort((a, b) => a.order - b.order));
      setNewToolName('');
      setNewToolDesc('');
      setNewToolUrl('');
      setStatusBanner({
        type: 'success',
        message: `Tool baru "${res.tool.name}" berhasil ditambahkan.`,
      });
    } catch (err) {
      setStatusBanner({
        type: 'error',
        message: err instanceof Error ? err.message : 'Gagal menambahkan tool baru.',
      });
    } finally {
      setBusyAction(null);
    }
  }

  async function handleDeleteTool(id: string, name: string) {
    setStatusBanner(null);
    setBusyAction(`del-tool-${id}`);
    try {
      const token = await getToken();
      await apiFetch(`/api/admin/tools/${encodeURIComponent(id)}`, {
        method: 'DELETE',
        adminToken: token,
      });
      await deleteToolFromFirestore(id);
      setTools((prev) => prev.filter((t) => t.id !== id));
      setStatusBanner({
        type: 'success',
        message: `Tool "${name}" berhasil dihapus.`,
      });
    } catch (err) {
      setStatusBanner({
        type: 'error',
        message: err instanceof Error ? err.message : 'Gagal menghapus tool.',
      });
    } finally {
      setBusyAction(null);
    }
  }

  // --- C. Guides Handlers ---
  async function handleSaveGuide(guide: LearningGuide) {
    setStatusBanner(null);
    setBusyAction(`save-guide-${guide.id}`);
    try {
      const token = await getToken();
      const res = await apiFetch<{ guide: LearningGuide }>(
        `/api/admin/guides/${encodeURIComponent(guide.id)}`,
        {
          method: 'PUT',
          adminToken: token,
          body: JSON.stringify(guide),
        },
      );
      await saveGuideToFirestore(res.guide);
      setGuides((prev) =>
        prev
          .map((g) => (g.id === res.guide.id ? res.guide : g))
          .sort((a, b) => a.order - b.order),
      );
      setStatusBanner({
        type: 'success',
        message: `Materi "${res.guide.title}" berhasil disimpan.`,
      });
    } catch (err) {
      setStatusBanner({
        type: 'error',
        message: err instanceof Error ? err.message : 'Gagal menyimpan materi panduan.',
      });
    } finally {
      setBusyAction(null);
    }
  }

  async function handleMoveGuide(index: number, direction: -1 | 1) {
    const sorted = [...guides].sort((a, b) => a.order - b.order);
    const targetIdx = index + direction;
    if (targetIdx < 0 || targetIdx >= sorted.length) return;
    const current = { ...sorted[index] };
    const neighbor = { ...sorted[targetIdx] };
    const tempOrder = current.order;
    const tempStep = current.stepNumber;
    current.order = neighbor.order === tempOrder ? tempOrder + direction : neighbor.order;
    current.stepNumber = neighbor.stepNumber === tempStep ? tempStep + direction : neighbor.stepNumber;
    neighbor.order = tempOrder;
    neighbor.stepNumber = tempStep;

    setBusyAction(`move-guide-${current.id}`);
    try {
      const token = await getToken();
      const [resA, resB] = await Promise.all([
        apiFetch<{ guide: LearningGuide }>(`/api/admin/guides/${encodeURIComponent(current.id)}`, {
          method: 'PUT',
          adminToken: token,
          body: JSON.stringify(current),
        }),
        apiFetch<{ guide: LearningGuide }>(`/api/admin/guides/${encodeURIComponent(neighbor.id)}`, {
          method: 'PUT',
          adminToken: token,
          body: JSON.stringify(neighbor),
        }),
      ]);
      await Promise.all([
        saveGuideToFirestore(resA.guide),
        saveGuideToFirestore(resB.guide),
      ]);
      setGuides((prev) =>
        prev
          .map((g) =>
            g.id === resA.guide.id ? resA.guide : g.id === resB.guide.id ? resB.guide : g,
          )
          .sort((a, b) => a.order - b.order),
      );
    } catch (err) {
      setStatusBanner({
        type: 'error',
        message: err instanceof Error ? err.message : 'Gagal mengubah urutan panduan.',
      });
    } finally {
      setBusyAction(null);
    }
  }

  async function handleCreateGuide(e: FormEvent) {
    e.preventDefault();
    setStatusBanner(null);
    setBusyAction('create-guide');
    try {
      const token = await getToken();
      const nextStep =
        guides.length > 0 ? Math.max(...guides.map((g) => g.stepNumber)) + 1 : 1;
      const nextOrder =
        guides.length > 0 ? Math.max(...guides.map((g) => g.order)) + 1 : 1;
      const res = await apiFetch<{ guide: LearningGuide }>('/api/admin/guides', {
        method: 'POST',
        adminToken: token,
        body: JSON.stringify({
          stepNumber: nextStep,
          order: nextOrder,
          title: newGuideTitle,
          description: newGuideDesc,
          videoUrl: newGuideVideo,
          materialUrl: newGuideMaterial,
          isPlaceholder: newGuidePlaceholder,
          isPublished: true,
        }),
      });
      await saveGuideToFirestore(res.guide);
      setGuides((prev) => [...prev, res.guide].sort((a, b) => a.order - b.order));
      setNewGuideTitle('');
      setNewGuideDesc('');
      setNewGuideVideo('');
      setNewGuideMaterial('');
      setNewGuidePlaceholder(false);
      setStatusBanner({
        type: 'success',
        message: `Langkah baru "${res.guide.title}" berhasil ditambahkan.`,
      });
    } catch (err) {
      setStatusBanner({
        type: 'error',
        message: err instanceof Error ? err.message : 'Gagal menambahkan materi panduan.',
      });
    } finally {
      setBusyAction(null);
    }
  }

  async function handleDeleteGuide(id: string, title: string) {
    setStatusBanner(null);
    setBusyAction(`del-guide-${id}`);
    try {
      const token = await getToken();
      await apiFetch(`/api/admin/guides/${encodeURIComponent(id)}`, {
        method: 'DELETE',
        adminToken: token,
      });
      await deleteGuideFromFirestore(id);
      setGuides((prev) => prev.filter((g) => g.id !== id));
      setStatusBanner({
        type: 'success',
        message: `Materi "${title}" berhasil dihapus.`,
      });
    } catch (err) {
      setStatusBanner({
        type: 'error',
        message: err instanceof Error ? err.message : 'Gagal menghapus materi panduan.',
      });
    } finally {
      setBusyAction(null);
    }
  }

  // --- D. Support Settings Handler ---
  async function handleSaveSupport(e: FormEvent) {
    e.preventDefault();
    setStatusBanner(null);
    setBusyAction('save-support');
    try {
      const token = await getToken();
      const res = await apiFetch<{ support: SupportSettingsData }>('/api/admin/support', {
        method: 'PUT',
        adminToken: token,
        body: JSON.stringify({
          whatsappUrl: whatsappInput,
          whatsappDisplay,
          supportTitle,
          supportMessage,
          instructionSteps,
        }),
      });
      await saveSupportToFirestore(res.support);
      setWhatsappInput(res.support.whatsappUrl);
      setWhatsappDisplay(res.support.whatsappDisplay);
      setStatusBanner({
        type: 'success',
        message: 'Pengaturan halaman bantuan berhasil disimpan.',
      });
    } catch (err) {
      setStatusBanner({
        type: 'error',
        message: err instanceof Error ? err.message : 'Gagal menyimpan pengaturan bantuan.',
      });
    } finally {
      setBusyAction(null);
    }
  }

  return (
    <div className="min-h-screen flex flex-col bg-[#F4F1E9] text-[#101D30]">
      <PortalHeader
        mode="admin"
        brandName={portalName || 'Brand Otentik'}
        onLogout={handleLogout}
      />

      <main className="flex-1 max-w-[1200px] w-full mx-auto px-6 py-10">
        {loading ? (
          <div className="space-y-6" aria-busy="true">
            <div className="bg-white border border-[#101D30]/10 rounded-2xl p-8 h-32 animate-pulse" />
            <div className="bg-white border border-[#101D30]/10 rounded-2xl p-8 h-96 animate-pulse" />
          </div>
        ) : (
          <div className="space-y-8">
            {/* Admin Top Summary */}
            <div className="bg-[#101D30] text-white rounded-2xl p-7 sm:p-8 flex flex-col md:flex-row md:items-center justify-between gap-6">
              <div>
                <p className="text-xs font-medium tracking-widest uppercase text-[#D6B46A] mb-2">
                  Panel Kontrol Administrator
                </p>
                <h1 className="font-display text-3xl sm:text-4xl font-semibold text-white">
                  Pengelolaan Portal Brand Otentik
                </h1>
                <p className="text-xs text-[#F4F1E9]/70 mt-2">
                  Masuk sebagai {user?.email} · Perubahan otomatis tersimpan ke server & Cloud Firestore.
                </p>
              </div>

              <div className="text-sm bg-white/10 border border-white/15 rounded-xl px-5 py-3.5 shrink-0">
                <p className="text-xs text-white/70">Status Kode Akses Member</p>
                <p className="font-semibold text-white mt-0.5">
                  {portal?.hasAccessCode
                    ? `Aktif (Versi ${portal.accessCodeVersion})`
                    : 'Belum Dikonfigurasi'}
                </p>
              </div>
            </div>

            {portal && !portal.hasAccessCode && (
              <div
                role="alert"
                className="p-4 rounded-xl bg-amber-50 border border-amber-300 text-amber-950 text-sm flex items-start gap-3"
              >
                <KeyRound className="w-5 h-5 shrink-0 mt-0.5 text-amber-800" aria-hidden="true" />
                <div>
                  <p className="font-semibold">Atur Kode Akses Member Awal</p>
                  <p className="text-xs text-amber-900 mt-1">
                    Member belum bisa masuk ke portal sebelum Anda menetapkan Kode Akses Member pada tab Pengaturan Portal di bawah ini.
                  </p>
                </div>
              </div>
            )}

            {statusBanner && (
              <div
                role="status"
                className={`p-4 rounded-xl border text-sm flex items-start gap-3 ${
                  statusBanner.type === 'success'
                    ? 'bg-emerald-50 border-emerald-200 text-emerald-900'
                    : 'bg-red-50 border-red-200 text-red-900'
                }`}
              >
                {statusBanner.type === 'success' ? (
                  <CheckCircle2 className="w-5 h-5 shrink-0 mt-0.5 text-emerald-700" aria-hidden="true" />
                ) : (
                  <AlertCircle className="w-5 h-5 shrink-0 mt-0.5 text-red-700" aria-hidden="true" />
                )}
                <p>{statusBanner.message}</p>
              </div>
            )}

            {/* Section Tabs */}
            <div
              role="tablist"
              aria-label="Bagian Pengelolaan Admin"
              className="flex flex-wrap items-center gap-2 p-1.5 bg-white border border-[#101D30]/12 rounded-xl"
            >
              {[
                { id: 'portal', label: 'Pengaturan Portal' },
                { id: 'tools', label: 'Manajemen Tools' },
                { id: 'guides', label: 'Konten Panduan' },
                { id: 'support', label: 'Pengaturan Bantuan' },
              ].map((tab) => (
                <button
                  key={tab.id}
                  type="button"
                  role="tab"
                  aria-selected={activeTab === tab.id}
                  onClick={() => setActiveTab(tab.id as AdminTab)}
                  className={`px-4 py-2.5 rounded-lg text-sm font-medium transition-colors whitespace-nowrap shrink-0 ${
                    activeTab === tab.id
                      ? 'bg-[#101D30] text-white'
                      : 'text-[#101D30]/75 hover:text-[#101D30] hover:bg-[#F4F1E9]'
                  }`}
                >
                  {tab.label}
                </button>
              ))}
            </div>

            {/* TAB 1: PORTAL SETTINGS */}
            {activeTab === 'portal' && (
              <div className="grid grid-cols-1 lg:grid-cols-12 gap-8">
                <form
                  onSubmit={handleSavePortal}
                  className="lg:col-span-7 bg-white border border-[#101D30]/12 rounded-2xl p-7 space-y-5"
                >
                  <h2 className="font-display text-2xl font-semibold text-[#101D30]">
                    Identitas & Status Akses Portal
                  </h2>

                  <div>
                    <label
                      htmlFor="portal-name"
                      className="block text-sm font-semibold text-[#101D30] mb-1.5"
                    >
                      Nama Portal
                    </label>
                    <input
                      id="portal-name"
                      type="text"
                      required
                      maxLength={120}
                      value={portalName}
                      onChange={(e) => setPortalName(e.target.value)}
                      className="w-full h-11 px-3.5 rounded-lg border border-[#101D30]/20 bg-[#F4F1E9]/40 text-sm focus:outline-none focus:ring-2 focus:ring-[#D6B46A]"
                    />
                  </div>

                  <div>
                    <label
                      htmlFor="portal-desc"
                      className="block text-sm font-semibold text-[#101D30] mb-1.5"
                    >
                      Deskripsi Singkat Portal
                    </label>
                    <textarea
                      id="portal-desc"
                      rows={3}
                      maxLength={600}
                      value={portalDescription}
                      onChange={(e) => setPortalDescription(e.target.value)}
                      className="w-full p-3.5 rounded-lg border border-[#101D30]/20 bg-[#F4F1E9]/40 text-sm focus:outline-none focus:ring-2 focus:ring-[#D6B46A]"
                    />
                  </div>

                  <label className="flex items-start gap-3 p-4 rounded-xl bg-[#F4F1E9]/60 border border-[#101D30]/10 cursor-pointer">
                    <input
                      type="checkbox"
                      checked={memberAccessEnabled}
                      onChange={(e) => setMemberAccessEnabled(e.target.checked)}
                      className="mt-1 w-4 h-4 accent-[#101D30]"
                    />
                    <div>
                      <span className="block text-sm font-semibold text-[#101D30]">
                        Aktifkan Akses Member Portal
                      </span>
                      <span className="block text-xs text-[#101D30]/70 mt-0.5">
                        Jika dinonaktifkan, seluruh member tidak dapat masuk maupun mengakses dasbor.
                      </span>
                    </div>
                  </label>

                  <button
                    type="submit"
                    disabled={busyAction === 'save-portal'}
                    className="inline-flex items-center gap-2 px-6 py-3 rounded-lg bg-[#101D30] text-white text-sm font-semibold hover:bg-[#1A2D49] transition-colors disabled:opacity-60"
                  >
                    <Save className="w-4 h-4" aria-hidden="true" />
                    {busyAction === 'save-portal' ? 'Menyimpan...' : 'Simpan Pengaturan Portal'}
                  </button>
                </form>

                <div className="lg:col-span-5 space-y-6">
                  {/* Rotate Shared Access Code */}
                  <form
                    onSubmit={handleRotateAccessCode}
                    className="bg-white border border-[#101D30]/12 rounded-2xl p-7 space-y-4"
                  >
                    <h2 className="font-display text-2xl font-semibold text-[#101D30]">
                      Ubah Kode Akses Member
                    </h2>
                    <p className="text-xs text-[#101D30]/70 leading-relaxed">
                      Kode akses disimpan dalam bentuk hash terenkripsi di server dan tidak
                      pernah dikirim ke browser. Mengubah kode akses akan otomatis
                      mengeluarkan seluruh sesi member yang sedang aktif.
                    </p>

                    <div>
                      <label
                        htmlFor="new-access-code"
                        className="block text-sm font-semibold text-[#101D30] mb-1.5"
                      >
                        Kode Akses Baru (4–64 karakter)
                      </label>
                      <input
                        id="new-access-code"
                        type="text"
                        autoComplete="off"
                        value={newAccessCode}
                        onChange={(e) => setNewAccessCode(e.target.value)}
                        placeholder="Masukkan kode akses baru"
                        className="w-full h-11 px-3.5 rounded-lg border border-[#101D30]/20 bg-[#F4F1E9]/40 text-sm focus:outline-none focus:ring-2 focus:ring-[#D6B46A]"
                      />
                    </div>

                    <button
                      type="submit"
                      disabled={busyAction === 'rotate-code'}
                      className="w-full inline-flex items-center justify-center gap-2 px-5 py-3 rounded-lg bg-[#D6B46A] text-[#101D30] text-sm font-semibold hover:bg-[#DFC384] transition-colors disabled:opacity-60"
                    >
                      <KeyRound className="w-4 h-4" aria-hidden="true" />
                      {busyAction === 'rotate-code'
                        ? 'Memperbarui Kode...'
                        : 'Simpan & Batalkan Sesi Lama'}
                    </button>
                  </form>

                  {/* Rotate 6-Digit Admin Security PIN */}
                  <div className="bg-white border border-[#101D30]/12 rounded-2xl p-7 space-y-4">
                    <div className="flex items-center gap-2.5">
                      <ShieldCheck className="w-5 h-5 text-[#101D30]" aria-hidden="true" />
                      <h2 className="font-display text-2xl font-semibold text-[#101D30]">
                        Kode Keamanan Admin (6 Angka)
                      </h2>
                    </div>

                    {adminPinEnvControlled ? (
                      <p className="text-xs text-[#101D30]/75 leading-relaxed p-3.5 rounded-xl bg-[#F4F1E9] border border-[#101D30]/10">
                        Kode keamanan admin 6 angka saat ini dikelola melalui pengaturan rahasia
                        lingkungan server (<span className="font-mono-tabular">ADMIN_ACCESS_CODE</span>).
                      </p>
                    ) : (
                      <form onSubmit={handleChangeAdminPin} className="space-y-4" noValidate>
                        <p className="text-xs text-[#101D30]/70 leading-relaxed">
                          Lapisan verifikasi kedua setelah login Google. Mengubah kode ini akan
                          memperbarui hash keamanan di server.
                        </p>

                        <div>
                          <label
                            htmlFor="new-admin-pin"
                            className="block text-sm font-semibold text-[#101D30] mb-1.5"
                          >
                            Kode Keamanan Baru (6 Angka)
                          </label>
                          <div className="relative">
                            <input
                              id="new-admin-pin"
                              type={showNewAdminPin ? 'text' : 'password'}
                              inputMode="numeric"
                              pattern="\d{6}"
                              maxLength={6}
                              autoComplete="off"
                              value={newAdminPin}
                              onChange={(e) =>
                                setNewAdminPin(e.target.value.replace(/\D/g, '').slice(0, 6))
                              }
                              placeholder="••••••"
                              className="w-full h-11 pl-3.5 pr-11 rounded-lg border border-[#101D30]/20 bg-[#F4F1E9]/40 text-sm font-mono-tabular tracking-[0.3em] placeholder:tracking-[0.3em] focus:outline-none focus:ring-2 focus:ring-[#D6B46A]"
                            />
                            <button
                              type="button"
                              onClick={() => setShowNewAdminPin((prev) => !prev)}
                              aria-label={
                                showNewAdminPin
                                  ? 'Sembunyikan kode keamanan baru'
                                  : 'Tampilkan kode keamanan baru'
                              }
                              className="absolute right-1.5 top-1/2 -translate-y-1/2 w-8 h-8 rounded-md flex items-center justify-center text-[#101D30]/60 hover:text-[#101D30]"
                            >
                              {showNewAdminPin ? (
                                <EyeOff className="w-4 h-4" />
                              ) : (
                                <Eye className="w-4 h-4" />
                              )}
                            </button>
                          </div>
                        </div>

                        <button
                          type="submit"
                          disabled={busyAction === 'change-admin-pin'}
                          className="w-full inline-flex items-center justify-center gap-2 px-5 py-2.5 rounded-lg bg-[#101D30] text-white text-sm font-semibold hover:bg-[#1A2D49] transition-colors disabled:opacity-60"
                        >
                          <ShieldCheck className="w-4 h-4" aria-hidden="true" />
                          {busyAction === 'change-admin-pin'
                            ? 'Menyimpan...'
                            : 'Perbarui Kode Keamanan Admin'}
                        </button>
                      </form>
                    )}
                  </div>

                  {/* Authorized Admin Emails */}
                  <div className="bg-white border border-[#101D30]/12 rounded-2xl p-7 space-y-4">
                    <h2 className="font-display text-2xl font-semibold text-[#101D30]">
                      Administrator Resmi
                    </h2>
                    <ul className="divide-y divide-[#101D30]/10 text-sm">
                      {admins.map((adm) => (
                        <li
                          key={adm.email}
                          className="py-2.5 flex items-center justify-between gap-3"
                        >
                          <div className="min-w-0">
                            <p className="font-medium text-[#101D30] truncate">{adm.email}</p>
                            <p className="text-xs text-[#101D30]/60">
                              {adm.displayName} · {adm.role === 'super_admin' ? 'Utama' : 'Admin'}
                            </p>
                          </div>
                          {adm.role !== 'super_admin' && (
                            <button
                              type="button"
                              onClick={() => handleDeleteAdmin(adm.email)}
                              disabled={busyAction === `del-admin-${adm.email}`}
                              aria-label={`Hapus admin ${adm.email}`}
                              className="p-2 rounded-lg text-red-700 hover:bg-red-50 transition-colors"
                            >
                              <Trash2 className="w-4 h-4" />
                            </button>
                          )}
                        </li>
                      ))}
                    </ul>

                    <form onSubmit={handleAddAdmin} className="pt-3 border-t border-[#101D30]/10 space-y-3">
                      <input
                        type="email"
                        required
                        value={newAdminEmail}
                        onChange={(e) => setNewAdminEmail(e.target.value)}
                        placeholder="Email Google admin baru"
                        aria-label="Email Google admin baru"
                        className="w-full h-10 px-3 rounded-lg border border-[#101D30]/20 bg-[#F4F1E9]/40 text-sm"
                      />
                      <input
                        type="text"
                        value={newAdminName}
                        onChange={(e) => setNewAdminName(e.target.value)}
                        placeholder="Nama tampilan admin"
                        aria-label="Nama tampilan admin"
                        className="w-full h-10 px-3 rounded-lg border border-[#101D30]/20 bg-[#F4F1E9]/40 text-sm"
                      />
                      <button
                        type="submit"
                        disabled={busyAction === 'add-admin'}
                        className="w-full inline-flex items-center justify-center gap-2 px-4 py-2.5 rounded-lg border border-[#101D30]/20 text-sm font-semibold hover:bg-[#F4F1E9] transition-colors"
                      >
                        <UserPlus className="w-4 h-4" aria-hidden="true" />
                        Tambah Administrator
                      </button>
                    </form>
                  </div>
                </div>
              </div>
            )}

            {/* TAB 2: TOOL MANAGEMENT */}
            {activeTab === 'tools' && (
              <div className="space-y-8">
                <div className="space-y-4">
                  {tools.map((tool, index) => (
                    <div
                      key={tool.id}
                      className="bg-white border border-[#101D30]/12 rounded-2xl p-6 sm:p-7 space-y-4"
                    >
                      <div className="flex flex-wrap items-center justify-between gap-3 pb-3 border-b border-[#101D30]/10">
                        <div className="flex items-center gap-3">
                          <span className="font-mono-tabular text-xs font-semibold text-[#101D30]/55">
                            Urutan #{tool.order}
                          </span>
                          <span className="text-sm font-semibold text-[#101D30]">
                            {tool.name}
                          </span>
                        </div>

                        <div className="flex items-center gap-1.5">
                          <button
                            type="button"
                            onClick={() => handleMoveTool(index, -1)}
                            disabled={index === 0 || busyAction !== null}
                            aria-label={`Naikkan urutan ${tool.name}`}
                            className="p-2 rounded-lg border border-[#101D30]/15 hover:bg-[#F4F1E9] disabled:opacity-40"
                          >
                            <ArrowUp className="w-4 h-4" />
                          </button>
                          <button
                            type="button"
                            onClick={() => handleMoveTool(index, 1)}
                            disabled={index === tools.length - 1 || busyAction !== null}
                            aria-label={`Turunkan urutan ${tool.name}`}
                            className="p-2 rounded-lg border border-[#101D30]/15 hover:bg-[#F4F1E9] disabled:opacity-40"
                          >
                            <ArrowDown className="w-4 h-4" />
                          </button>
                          <button
                            type="button"
                            onClick={() => handleDeleteTool(tool.id, tool.name)}
                            disabled={busyAction !== null}
                            aria-label={`Hapus tool ${tool.name}`}
                            className="p-2 rounded-lg border border-red-200 text-red-700 hover:bg-red-50 disabled:opacity-40"
                          >
                            <Trash2 className="w-4 h-4" />
                          </button>
                        </div>
                      </div>

                      <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
                        <div>
                          <label className="block text-xs font-semibold text-[#101D30] mb-1">
                            Nama Tool
                          </label>
                          <input
                            type="text"
                            value={tool.name}
                            onChange={(e) =>
                              setTools((prev) =>
                                prev.map((t) =>
                                  t.id === tool.id ? { ...t, name: e.target.value } : t,
                                ),
                              )
                            }
                            className="w-full h-10 px-3 rounded-lg border border-[#101D30]/20 bg-[#F4F1E9]/40 text-sm"
                          />
                        </div>

                        <div>
                          <label className="block text-xs font-semibold text-[#101D30] mb-1">
                            Ikon Tool
                          </label>
                          <select
                            value={tool.iconKey}
                            onChange={(e) =>
                              setTools((prev) =>
                                prev.map((t) =>
                                  t.id === tool.id
                                    ? { ...t, iconKey: e.target.value as ToolIconKey }
                                    : t,
                                ),
                              )
                            }
                            className="w-full h-10 px-3 rounded-lg border border-[#101D30]/20 bg-[#F4F1E9]/40 text-sm"
                          >
                            {ICON_OPTIONS.map((opt) => (
                              <option key={opt.value} value={opt.value}>
                                {opt.label}
                              </option>
                            ))}
                          </select>
                        </div>

                        <div className="md:col-span-2">
                          <label className="block text-xs font-semibold text-[#101D30] mb-1">
                            URL Eksternal (isi https://... atau kosongkan untuk "URL BELUM DIISI")
                          </label>
                          <input
                            type="text"
                            value={tool.externalUrl}
                            onChange={(e) =>
                              setTools((prev) =>
                                prev.map((t) =>
                                  t.id === tool.id ? { ...t, externalUrl: e.target.value } : t,
                                ),
                              )
                            }
                            className="w-full h-10 px-3 rounded-lg border border-[#101D30]/20 bg-[#F4F1E9]/40 text-sm font-mono-tabular"
                          />
                        </div>

                        <div className="md:col-span-2">
                          <label className="block text-xs font-semibold text-[#101D30] mb-1">
                            Deskripsi Tool
                          </label>
                          <textarea
                            rows={2}
                            value={tool.description}
                            onChange={(e) =>
                              setTools((prev) =>
                                prev.map((t) =>
                                  t.id === tool.id ? { ...t, description: e.target.value } : t,
                                ),
                              )
                            }
                            className="w-full p-3 rounded-lg border border-[#101D30]/20 bg-[#F4F1E9]/40 text-sm"
                          />
                        </div>
                      </div>

                      <div className="flex flex-wrap items-center justify-between gap-4 pt-2">
                        <label className="inline-flex items-center gap-2 text-sm text-[#101D30] cursor-pointer">
                          <input
                            type="checkbox"
                            checked={tool.isActive}
                            onChange={(e) =>
                              setTools((prev) =>
                                prev.map((t) =>
                                  t.id === tool.id ? { ...t, isActive: e.target.checked } : t,
                                ),
                              )
                            }
                            className="w-4 h-4 accent-[#101D30]"
                          />
                          Tampilkan tool di dasbor member
                        </label>

                        <button
                          type="button"
                          onClick={() => handleSaveTool(tool)}
                          disabled={busyAction === `save-tool-${tool.id}`}
                          className="inline-flex items-center gap-2 px-5 py-2.5 rounded-lg bg-[#101D30] text-white text-sm font-semibold hover:bg-[#1A2D49] transition-colors disabled:opacity-60"
                        >
                          <Save className="w-4 h-4" aria-hidden="true" />
                          {busyAction === `save-tool-${tool.id}` ? 'Menyimpan...' : 'Simpan Tool'}
                        </button>
                      </div>
                    </div>
                  ))}
                </div>

                {/* Add New Tool */}
                <form
                  onSubmit={handleCreateTool}
                  className="bg-white border border-[#101D30]/12 rounded-2xl p-7 space-y-4"
                >
                  <h2 className="font-display text-2xl font-semibold text-[#101D30]">
                    Tambah Tool Baru
                  </h2>
                  <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
                    <input
                      type="text"
                      required
                      value={newToolName}
                      onChange={(e) => setNewToolName(e.target.value)}
                      placeholder="Nama tool baru"
                      aria-label="Nama tool baru"
                      className="h-11 px-3.5 rounded-lg border border-[#101D30]/20 bg-[#F4F1E9]/40 text-sm"
                    />
                    <select
                      value={newToolIcon}
                      onChange={(e) => setNewToolIcon(e.target.value as ToolIconKey)}
                      aria-label="Ikon tool baru"
                      className="h-11 px-3.5 rounded-lg border border-[#101D30]/20 bg-[#F4F1E9]/40 text-sm"
                    >
                      {ICON_OPTIONS.map((opt) => (
                        <option key={opt.value} value={opt.value}>
                          {opt.label}
                        </option>
                      ))}
                    </select>
                    <input
                      type="text"
                      value={newToolUrl}
                      onChange={(e) => setNewToolUrl(e.target.value)}
                      placeholder="URL eksternal (opsional, default URL BELUM DIISI)"
                      aria-label="URL eksternal tool baru"
                      className="md:col-span-2 h-11 px-3.5 rounded-lg border border-[#101D30]/20 bg-[#F4F1E9]/40 text-sm"
                    />
                    <textarea
                      rows={2}
                      value={newToolDesc}
                      onChange={(e) => setNewToolDesc(e.target.value)}
                      placeholder="Deskripsi singkat manfaat tool untuk member"
                      aria-label="Deskripsi tool baru"
                      className="md:col-span-2 p-3.5 rounded-lg border border-[#101D30]/20 bg-[#F4F1E9]/40 text-sm"
                    />
                  </div>
                  <button
                    type="submit"
                    disabled={busyAction === 'create-tool'}
                    className="inline-flex items-center gap-2 px-5 py-2.5 rounded-lg bg-[#D6B46A] text-[#101D30] text-sm font-semibold hover:bg-[#DFC384] transition-colors"
                  >
                    <Plus className="w-4 h-4" aria-hidden="true" />
                    Tambah Tool
                  </button>
                </form>
              </div>
            )}

            {/* TAB 3: LEARNING CONTENT MANAGEMENT */}
            {activeTab === 'guides' && (
              <div className="space-y-8">
                <div className="space-y-4">
                  {guides.map((guide, index) => (
                    <div
                      key={guide.id}
                      className="bg-white border border-[#101D30]/12 rounded-2xl p-6 sm:p-7 space-y-4"
                    >
                      <div className="flex flex-wrap items-center justify-between gap-3 pb-3 border-b border-[#101D30]/10">
                        <div className="flex items-center gap-3">
                          <span className="font-mono-tabular text-xs font-semibold text-[#101D30]/55">
                            Langkah {String(guide.stepNumber).padStart(2, '0')}
                          </span>
                          <span className="text-sm font-semibold text-[#101D30]">
                            {guide.title}
                          </span>
                        </div>

                        <div className="flex items-center gap-1.5">
                          <button
                            type="button"
                            onClick={() => handleMoveGuide(index, -1)}
                            disabled={index === 0 || busyAction !== null}
                            aria-label={`Naikkan langkah ${guide.title}`}
                            className="p-2 rounded-lg border border-[#101D30]/15 hover:bg-[#F4F1E9] disabled:opacity-40"
                          >
                            <ArrowUp className="w-4 h-4" />
                          </button>
                          <button
                            type="button"
                            onClick={() => handleMoveGuide(index, 1)}
                            disabled={index === guides.length - 1 || busyAction !== null}
                            aria-label={`Turunkan langkah ${guide.title}`}
                            className="p-2 rounded-lg border border-[#101D30]/15 hover:bg-[#F4F1E9] disabled:opacity-40"
                          >
                            <ArrowDown className="w-4 h-4" />
                          </button>
                          <button
                            type="button"
                            onClick={() => handleDeleteGuide(guide.id, guide.title)}
                            disabled={busyAction !== null}
                            aria-label={`Hapus materi ${guide.title}`}
                            className="p-2 rounded-lg border border-red-200 text-red-700 hover:bg-red-50 disabled:opacity-40"
                          >
                            <Trash2 className="w-4 h-4" />
                          </button>
                        </div>
                      </div>

                      <div className="grid grid-cols-1 md:grid-cols-4 gap-4">
                        <div>
                          <label className="block text-xs font-semibold text-[#101D30] mb-1">
                            Nomor Langkah
                          </label>
                          <input
                            type="number"
                            min={1}
                            max={100}
                            value={guide.stepNumber}
                            onChange={(e) =>
                              setGuides((prev) =>
                                prev.map((g) =>
                                  g.id === guide.id
                                    ? { ...g, stepNumber: Number(e.target.value) || 1 }
                                    : g,
                                ),
                              )
                            }
                            className="w-full h-10 px-3 rounded-lg border border-[#101D30]/20 bg-[#F4F1E9]/40 text-sm font-mono-tabular"
                          />
                        </div>

                        <div className="md:col-span-3">
                          <label className="block text-xs font-semibold text-[#101D30] mb-1">
                            Judul Materi / Langkah
                          </label>
                          <input
                            type="text"
                            value={guide.title}
                            onChange={(e) =>
                              setGuides((prev) =>
                                prev.map((g) =>
                                  g.id === guide.id ? { ...g, title: e.target.value } : g,
                                ),
                              )
                            }
                            className="w-full h-10 px-3 rounded-lg border border-[#101D30]/20 bg-[#F4F1E9]/40 text-sm"
                          />
                        </div>

                        <div className="md:col-span-4">
                          <label className="block text-xs font-semibold text-[#101D30] mb-1">
                            Deskripsi Panduan
                          </label>
                          <textarea
                            rows={3}
                            value={guide.description}
                            onChange={(e) =>
                              setGuides((prev) =>
                                prev.map((g) =>
                                  g.id === guide.id ? { ...g, description: e.target.value } : g,
                                ),
                              )
                            }
                            className="w-full p-3 rounded-lg border border-[#101D30]/20 bg-[#F4F1E9]/40 text-sm"
                          />
                        </div>

                        <div className="md:col-span-2">
                          <label className="block text-xs font-semibold text-[#101D30] mb-1">
                            Tautan Video (Opsional)
                          </label>
                          <input
                            type="text"
                            value={guide.videoUrl}
                            onChange={(e) =>
                              setGuides((prev) =>
                                prev.map((g) =>
                                  g.id === guide.id ? { ...g, videoUrl: e.target.value } : g,
                                ),
                              )
                            }
                            placeholder="https://..."
                            className="w-full h-10 px-3 rounded-lg border border-[#101D30]/20 bg-[#F4F1E9]/40 text-sm"
                          />
                        </div>

                        <div className="md:col-span-2">
                          <label className="block text-xs font-semibold text-[#101D30] mb-1">
                            Tautan Materi Pendukung (Opsional)
                          </label>
                          <input
                            type="text"
                            value={guide.materialUrl}
                            onChange={(e) =>
                              setGuides((prev) =>
                                prev.map((g) =>
                                  g.id === guide.id ? { ...g, materialUrl: e.target.value } : g,
                                ),
                              )
                            }
                            placeholder="https://..."
                            className="w-full h-10 px-3 rounded-lg border border-[#101D30]/20 bg-[#F4F1E9]/40 text-sm"
                          />
                        </div>
                      </div>

                      <div className="flex flex-wrap items-center justify-between gap-4 pt-2">
                        <div className="flex flex-wrap items-center gap-6">
                          <label className="inline-flex items-center gap-2 text-sm text-[#101D30] cursor-pointer">
                            <input
                              type="checkbox"
                              checked={guide.isPublished}
                              onChange={(e) =>
                                setGuides((prev) =>
                                  prev.map((g) =>
                                    g.id === guide.id
                                      ? { ...g, isPublished: e.target.checked }
                                      : g,
                                  ),
                                )
                              }
                              className="w-4 h-4 accent-[#101D30]"
                            />
                            Publikasikan ke member
                          </label>

                          <label className="inline-flex items-center gap-2 text-sm text-[#101D30] cursor-pointer">
                            <input
                              type="checkbox"
                              checked={guide.isPlaceholder}
                              onChange={(e) =>
                                setGuides((prev) =>
                                  prev.map((g) =>
                                    g.id === guide.id
                                      ? { ...g, isPlaceholder: e.target.checked }
                                      : g,
                                  ),
                                )
                              }
                              className="w-4 h-4 accent-[#101D30]"
                            />
                            Tandai sebagai konten placeholder
                          </label>
                        </div>

                        <button
                          type="button"
                          onClick={() => handleSaveGuide(guide)}
                          disabled={busyAction === `save-guide-${guide.id}`}
                          className="inline-flex items-center gap-2 px-5 py-2.5 rounded-lg bg-[#101D30] text-white text-sm font-semibold hover:bg-[#1A2D49] transition-colors disabled:opacity-60"
                        >
                          <Save className="w-4 h-4" aria-hidden="true" />
                          {busyAction === `save-guide-${guide.id}`
                            ? 'Menyimpan...'
                            : 'Simpan Materi'}
                        </button>
                      </div>
                    </div>
                  ))}
                </div>

                {/* Add New Guide */}
                <form
                  onSubmit={handleCreateGuide}
                  className="bg-white border border-[#101D30]/12 rounded-2xl p-7 space-y-4"
                >
                  <h2 className="font-display text-2xl font-semibold text-[#101D30]">
                    Tambah Materi Panduan Baru
                  </h2>
                  <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
                    <input
                      type="text"
                      required
                      value={newGuideTitle}
                      onChange={(e) => setNewGuideTitle(e.target.value)}
                      placeholder="Judul langkah / pelajaran baru"
                      aria-label="Judul pelajaran baru"
                      className="md:col-span-2 h-11 px-3.5 rounded-lg border border-[#101D30]/20 bg-[#F4F1E9]/40 text-sm"
                    />
                    <textarea
                      rows={3}
                      value={newGuideDesc}
                      onChange={(e) => setNewGuideDesc(e.target.value)}
                      placeholder="Penjelasan materi atau catatan yang perlu diikuti member"
                      aria-label="Deskripsi pelajaran baru"
                      className="md:col-span-2 p-3.5 rounded-lg border border-[#101D30]/20 bg-[#F4F1E9]/40 text-sm"
                    />
                    <input
                      type="text"
                      value={newGuideVideo}
                      onChange={(e) => setNewGuideVideo(e.target.value)}
                      placeholder="URL Video Panduan (opsional)"
                      aria-label="URL Video Panduan"
                      className="h-11 px-3.5 rounded-lg border border-[#101D30]/20 bg-[#F4F1E9]/40 text-sm"
                    />
                    <input
                      type="text"
                      value={newGuideMaterial}
                      onChange={(e) => setNewGuideMaterial(e.target.value)}
                      placeholder="URL Materi Pendukung (opsional)"
                      aria-label="URL Materi Pendukung"
                      className="h-11 px-3.5 rounded-lg border border-[#101D30]/20 bg-[#F4F1E9]/40 text-sm"
                    />
                  </div>
                  <label className="inline-flex items-center gap-2 text-sm text-[#101D30] cursor-pointer">
                    <input
                      type="checkbox"
                      checked={newGuidePlaceholder}
                      onChange={(e) => setNewGuidePlaceholder(e.target.checked)}
                      className="w-4 h-4 accent-[#101D30]"
                    />
                    Tandai sebagai konten yang masih perlu dilengkapi
                  </label>
                  <div>
                    <button
                      type="submit"
                      disabled={busyAction === 'create-guide'}
                      className="inline-flex items-center gap-2 px-5 py-2.5 rounded-lg bg-[#D6B46A] text-[#101D30] text-sm font-semibold hover:bg-[#DFC384] transition-colors"
                    >
                      <Plus className="w-4 h-4" aria-hidden="true" />
                      Tambah Materi
                    </button>
                  </div>
                </form>
              </div>
            )}

            {/* TAB 4: SUPPORT SETTINGS */}
            {activeTab === 'support' && (
              <form
                onSubmit={handleSaveSupport}
                className="bg-white border border-[#101D30]/12 rounded-2xl p-7 sm:p-8 max-w-3xl space-y-5"
              >
                <h2 className="font-display text-2xl font-semibold text-[#101D30]">
                  Pengaturan Halaman Bantuan & WhatsApp Admin
                </h2>
                <p className="text-xs text-[#101D30]/70 leading-relaxed">
                  Masukkan nomor WhatsApp (misalnya 0812... atau 62812...) atau tautan
                  https://wa.me/... resmi Anda. Kosongkan jika kontak WhatsApp belum siap
                  ditampilkan.
                </p>

                <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
                  <div>
                    <label
                      htmlFor="wa-url"
                      className="block text-sm font-semibold text-[#101D30] mb-1.5"
                    >
                      Nomor / Tautan WhatsApp
                    </label>
                    <input
                      id="wa-url"
                      type="text"
                      value={whatsappInput}
                      onChange={(e) => setWhatsappInput(e.target.value)}
                      placeholder="https://wa.me/62... atau 08..."
                      className="w-full h-11 px-3.5 rounded-lg border border-[#101D30]/20 bg-[#F4F1E9]/40 text-sm"
                    />
                  </div>

                  <div>
                    <label
                      htmlFor="wa-display"
                      className="block text-sm font-semibold text-[#101D30] mb-1.5"
                    >
                      Label Tampilan Nomor (Opsional)
                    </label>
                    <input
                      id="wa-display"
                      type="text"
                      value={whatsappDisplay}
                      onChange={(e) => setWhatsappDisplay(e.target.value)}
                      placeholder="Contoh: Admin Brand Otentik"
                      className="w-full h-11 px-3.5 rounded-lg border border-[#101D30]/20 bg-[#F4F1E9]/40 text-sm"
                    />
                  </div>
                </div>

                <div>
                  <label
                    htmlFor="support-title"
                    className="block text-sm font-semibold text-[#101D30] mb-1.5"
                  >
                    Judul Halaman Bantuan
                  </label>
                  <input
                    id="support-title"
                    type="text"
                    required
                    value={supportTitle}
                    onChange={(e) => setSupportTitle(e.target.value)}
                    className="w-full h-11 px-3.5 rounded-lg border border-[#101D30]/20 bg-[#F4F1E9]/40 text-sm"
                  />
                </div>

                <div>
                  <label
                    htmlFor="support-message"
                    className="block text-sm font-semibold text-[#101D30] mb-1.5"
                  >
                    Pesan Ramah untuk Member
                  </label>
                  <textarea
                    id="support-message"
                    rows={3}
                    value={supportMessage}
                    onChange={(e) => setSupportMessage(e.target.value)}
                    className="w-full p-3.5 rounded-lg border border-[#101D30]/20 bg-[#F4F1E9]/40 text-sm"
                  />
                </div>

                <div>
                  <label
                    htmlFor="support-steps"
                    className="block text-sm font-semibold text-[#101D30] mb-1.5"
                  >
                    Instruksi Sebelum Menghubungi Admin
                  </label>
                  <textarea
                    id="support-steps"
                    rows={4}
                    value={instructionSteps}
                    onChange={(e) => setInstructionSteps(e.target.value)}
                    className="w-full p-3.5 rounded-lg border border-[#101D30]/20 bg-[#F4F1E9]/40 text-sm"
                  />
                </div>

                <button
                  type="submit"
                  disabled={busyAction === 'save-support'}
                  className="inline-flex items-center gap-2 px-6 py-3 rounded-lg bg-[#101D30] text-white text-sm font-semibold hover:bg-[#1A2D49] transition-colors disabled:opacity-60"
                >
                  <Save className="w-4 h-4" aria-hidden="true" />
                  {busyAction === 'save-support' ? 'Menyimpan...' : 'Simpan Pengaturan Bantuan'}
                </button>
              </form>
            )}
          </div>
        )}
      </main>

      <PortalFooter portalName={portalName || 'Brand Otentik Portal'} />
    </div>
  );
}
