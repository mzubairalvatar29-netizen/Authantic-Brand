import { useEffect, useState, type FormEvent } from 'react';
import { Link, useNavigate } from 'react-router-dom';
import {
  AlertCircle,
  ArrowLeft,
  Eye,
  EyeOff,
  KeyRound,
  LogOut,
  ShieldAlert,
  ShieldCheck,
} from 'lucide-react';
import {
  auth,
  googleProvider,
  onAuthStateChanged,
  signInWithPopup,
  signOut,
  type User,
} from '../lib/firebase';
import { ApiError, apiFetch } from '../lib/api';
import { PortalHeader } from '../components/PortalHeader';
import { PortalFooter } from '../components/PortalFooter';

interface AdminMeResponse {
  authorized: boolean;
  email: string;
  hasAdminPin: boolean;
  pinVerified: boolean;
  envControlled: boolean;
}

export function AdminLoginPage() {
  const navigate = useNavigate();
  const [user, setUser] = useState<User | null>(null);
  const [authReady, setAuthReady] = useState(false);
  const [checkingRole, setCheckingRole] = useState(false);
  const [signingIn, setSigningIn] = useState(false);
  const [deniedEmail, setDeniedEmail] = useState<string | null>(null);
  const [adminState, setAdminState] = useState<AdminMeResponse | null>(null);
  const [pinInput, setPinInput] = useState('');
  const [showPin, setShowPin] = useState(false);
  const [submittingPin, setSubmittingPin] = useState(false);
  const [errorMsg, setErrorMsg] = useState('');

  useEffect(() => {
    const unsubscribe = onAuthStateChanged(auth, async (firebaseUser) => {
      setUser(firebaseUser);
      setAuthReady(true);
      setErrorMsg('');
      setDeniedEmail(null);
      setAdminState(null);

      if (!firebaseUser) {
        setCheckingRole(false);
        return;
      }

      setCheckingRole(true);
      try {
        const token = await firebaseUser.getIdToken();
        const me = await apiFetch<AdminMeResponse>('/api/admin/me', {
          adminToken: token,
        });
        if (me.pinVerified) {
          navigate('/admin', { replace: true });
          return;
        }
        setAdminState(me);
      } catch (err) {
        if (err instanceof ApiError && err.status === 403) {
          setDeniedEmail(firebaseUser.email || 'Akun tidak dikenal');
        } else {
          setErrorMsg(
            err instanceof Error
              ? err.message
              : 'Gagal memverifikasi izin administrator.',
          );
        }
      } finally {
        setCheckingRole(false);
      }
    });

    return unsubscribe;
  }, [navigate]);

  async function handleGoogleLogin() {
    setErrorMsg('');
    setDeniedEmail(null);
    setSigningIn(true);
    try {
      await signInWithPopup(auth, googleProvider);
    } catch (err) {
      const msg = err instanceof Error ? err.message : '';
      if (msg.includes('popup-closed-by-user')) {
        setErrorMsg('Jendela masuk Google ditutup sebelum proses selesai.');
      } else if (msg.includes('unauthorized-domain')) {
        setErrorMsg(
          `Domain "${window.location.hostname}" belum terdaftar di Firebase Authentication. Tambahkan domain ini di Firebase Console → Authentication → Settings → Authorized domains.`,
        );
      } else {
        setErrorMsg('Gagal membuka login Google. Pastikan popup tidak diblokir browser.');
      }
    } finally {
      setSigningIn(false);
    }
  }

  async function handlePinSubmit(e: FormEvent) {
    e.preventDefault();
    setErrorMsg('');

    const cleaned = pinInput.trim();
    if (!/^\d{6}$/.test(cleaned)) {
      setErrorMsg('Kode keamanan admin harus terdiri dari tepat 6 angka.');
      return;
    }

    if (!auth.currentUser) {
      setErrorMsg('Sesi Google Anda tidak ditemukan. Silakan masuk ulang.');
      return;
    }

    setSubmittingPin(true);
    try {
      const token = await auth.currentUser.getIdToken();
      const endpoint = adminState?.hasAdminPin
        ? '/api/admin/verify-pin'
        : '/api/admin/setup-pin';

      await apiFetch(endpoint, {
        method: 'POST',
        adminToken: token,
        body: JSON.stringify({ pin: cleaned }),
      });

      setPinInput('');
      navigate('/admin', { replace: true });
    } catch (err) {
      if (err instanceof ApiError) {
        setErrorMsg(err.message);
      } else {
        setErrorMsg('Gagal memverifikasi kode keamanan admin.');
      }
    } finally {
      setSubmittingPin(false);
    }
  }

  async function handleSignOut() {
    try {
      await apiFetch('/api/admin/logout-pin', { method: 'POST' });
    } catch {
      // Ignore error
    }
    await signOut(auth);
    setDeniedEmail(null);
    setAdminState(null);
    setPinInput('');
    setErrorMsg('');
  }

  return (
    <div className="min-h-screen flex flex-col bg-[#F4F1E9] text-[#101D30]">
      <PortalHeader mode="public" />

      <main className="flex-1 flex items-center justify-center px-6 py-16">
        <div className="w-full max-w-md bg-white border border-[#101D30]/12 rounded-2xl p-8 sm:p-10">
          {!authReady || checkingRole ? (
            <div className="py-10 text-center text-sm text-[#101D30]/65">
              Memeriksa status otentikasi administrator...
            </div>
          ) : deniedEmail ? (
            /* Access Denied Screen for Unauthorized Google Accounts */
            <div>
              <div className="w-12 h-12 rounded-xl bg-red-50 border border-red-200 text-red-700 flex items-center justify-center mb-6">
                <ShieldAlert className="w-6 h-6" aria-hidden="true" />
              </div>

              <h1 className="font-display text-3xl font-semibold text-[#101D30] mb-3">
                Akses Ditolak
              </h1>
              <p className="text-sm text-[#101D30]/75 leading-relaxed mb-5">
                Akun Google <strong className="text-[#101D30]">{deniedEmail}</strong> tidak
                terdaftar sebagai administrator resmi Brand Otentik Portal.
              </p>
              <p className="text-xs text-[#101D30]/65 leading-relaxed mb-7">
                Hanya email administrator yang diizinkan secara eksplisit yang dapat
                mengelola pengaturan portal, kode akses, tools, dan konten panduan.
              </p>

              <div className="space-y-3">
                <button
                  type="button"
                  onClick={handleGoogleLogin}
                  disabled={signingIn}
                  className="w-full h-11 rounded-lg bg-[#101D30] text-white text-sm font-semibold hover:bg-[#1A2D49] transition-colors"
                >
                  Gunakan Akun Google Lain
                </button>
                <button
                  type="button"
                  onClick={handleSignOut}
                  className="w-full h-11 rounded-lg border border-[#101D30]/20 text-[#101D30] text-sm font-medium hover:bg-[#F4F1E9] transition-colors inline-flex items-center justify-center gap-2"
                >
                  <LogOut className="w-4 h-4" aria-hidden="true" />
                  Keluar dari Akun Ini
                </button>
              </div>
            </div>
          ) : adminState ? (
            /* Step 2: 6-Digit Admin PIN Setup or Verification */
            <div>
              <div className="w-12 h-12 rounded-xl bg-[#101D30] text-[#D6B46A] flex items-center justify-center mb-6">
                <KeyRound className="w-6 h-6" aria-hidden="true" />
              </div>

              <p className="text-xs font-medium text-[#101D30]/60 mb-1.5 truncate">
                Terverifikasi: {adminState.email}
              </p>

              <h1 className="font-display text-3xl font-semibold text-[#101D30] mb-3">
                {adminState.hasAdminPin
                  ? 'Kode Keamanan Admin'
                  : 'Atur Kode Keamanan Admin'}
              </h1>

              <p className="text-sm text-[#101D30]/75 leading-relaxed mb-6">
                {adminState.hasAdminPin
                  ? 'Masukkan 6 angka kode keamanan administrator untuk membuka Panel Admin.'
                  : 'Tetapkan 6 angka kode keamanan khusus administrator untuk lapisan perlindungan kedua sebelum masuk ke Panel Admin.'}
              </p>

              {errorMsg && (
                <div
                  role="alert"
                  className="mb-5 p-4 rounded-xl bg-red-50 border border-red-200 text-red-900 text-sm flex items-start gap-3"
                >
                  <AlertCircle className="w-5 h-5 shrink-0 mt-0.5 text-red-700" aria-hidden="true" />
                  <p className="leading-relaxed">{errorMsg}</p>
                </div>
              )}

              <form onSubmit={handlePinSubmit} className="space-y-5" noValidate>
                <div>
                  <label
                    htmlFor="admin-pin-input"
                    className="block text-sm font-semibold text-[#101D30] mb-2"
                  >
                    Kode Akses Admin (6 Angka)
                  </label>
                  <div className="relative">
                    <input
                      id="admin-pin-input"
                      name="adminPin"
                      type={showPin ? 'text' : 'password'}
                      inputMode="numeric"
                      pattern="\d{6}"
                      maxLength={6}
                      autoComplete="off"
                      value={pinInput}
                      onChange={(e) => setPinInput(e.target.value.replace(/\D/g, '').slice(0, 6))}
                      disabled={submittingPin}
                      placeholder="••••••"
                      className="w-full h-12 pl-4 pr-12 rounded-lg border border-[#101D30]/20 bg-[#F4F1E9]/40 text-[#101D30] text-lg font-mono-tabular tracking-[0.35em] placeholder:tracking-[0.35em] placeholder:text-[#101D30]/35 focus:outline-none focus:ring-2 focus:ring-[#D6B46A] focus:border-[#101D30]"
                    />
                    <button
                      type="button"
                      onClick={() => setShowPin((prev) => !prev)}
                      aria-label={showPin ? 'Sembunyikan kode admin' : 'Tampilkan kode admin'}
                      className="absolute right-1.5 top-1/2 -translate-y-1/2 w-9 h-9 rounded-md flex items-center justify-center text-[#101D30]/60 hover:text-[#101D30] hover:bg-[#101D30]/5 transition-colors"
                    >
                      {showPin ? <EyeOff className="w-4 h-4" /> : <Eye className="w-4 h-4" />}
                    </button>
                  </div>
                </div>

                <button
                  type="submit"
                  disabled={submittingPin}
                  className="w-full h-12 rounded-lg bg-[#101D30] text-white text-sm font-semibold hover:bg-[#1A2D49] transition-colors disabled:opacity-60"
                >
                  {submittingPin
                    ? 'Memverifikasi...'
                    : adminState.hasAdminPin
                      ? 'Verifikasi & Masuk Panel Admin'
                      : 'Simpan Kode & Masuk Panel Admin'}
                </button>
              </form>

              <button
                type="button"
                onClick={handleSignOut}
                className="mt-4 w-full h-10 rounded-lg border border-[#101D30]/15 text-xs font-medium text-[#101D30]/75 hover:text-[#101D30] hover:bg-[#F4F1E9]/70 transition-colors inline-flex items-center justify-center gap-2"
              >
                <LogOut className="w-3.5 h-3.5" aria-hidden="true" />
                Keluar / Ganti Akun Google
              </button>
            </div>
          ) : (
            /* Step 1: Admin Google Sign-In Screen */
            <div>
              <div className="w-12 h-12 rounded-xl bg-[#101D30] text-[#D6B46A] flex items-center justify-center mb-6">
                <ShieldCheck className="w-6 h-6" aria-hidden="true" />
              </div>

              <h1 className="font-display text-3xl sm:text-4xl font-semibold text-[#101D30] mb-3">
                Login Administrator
              </h1>
              <p className="text-sm text-[#101D30]/75 leading-relaxed mb-7">
                Masuk menggunakan akun Google administrator resmi, lalu lanjutkan dengan
                verifikasi kode keamanan 6 angka.
              </p>

              {errorMsg && (
                <div
                  role="alert"
                  className="mb-6 p-4 rounded-xl bg-red-50 border border-red-200 text-red-900 text-sm flex items-start gap-3"
                >
                  <AlertCircle className="w-5 h-5 shrink-0 mt-0.5 text-red-700" aria-hidden="true" />
                  <p className="leading-relaxed">{errorMsg}</p>
                </div>
              )}

              <button
                type="button"
                onClick={handleGoogleLogin}
                disabled={signingIn}
                className="w-full h-12 rounded-lg bg-[#101D30] text-white text-sm font-semibold hover:bg-[#1A2D49] transition-colors disabled:opacity-60 flex items-center justify-center gap-3"
              >
                <svg className="w-4 h-4 shrink-0" viewBox="0 0 24 24" aria-hidden="true">
                  <path
                    fill="#D6B46A"
                    d="M21.35 11.1h-9.17v2.73h6.51c-.33 3.81-3.5 5.44-6.5 5.44C8.36 19.27 5 16.25 5 12c0-4.1 3.2-7.27 7.2-7.27 3.09 0 4.9 1.97 4.9 1.97L19 4.72S16.56 2 12.1 2C6.42 2 2.03 6.8 2.03 12c0 5.05 4.13 10 10.22 10 5.35 0 9.25-3.67 9.25-9.09 0-1.15-.15-1.81-.15-1.81Z"
                  />
                </svg>
                {signingIn ? 'Menghubungkan ke Google...' : 'Masuk dengan Google'}
              </button>

              {user && !deniedEmail && (
                <p className="mt-4 text-xs text-[#101D30]/65 text-center">
                  Masuk sebagai {user.email}
                </p>
              )}
            </div>
          )}

          <div className="mt-7 pt-5 border-t border-[#101D30]/10 flex items-center justify-between text-xs text-[#101D30]/65">
            <Link
              to="/"
              className="inline-flex items-center gap-1.5 hover:text-[#101D30] transition-colors"
            >
              <ArrowLeft className="w-3.5 h-3.5" aria-hidden="true" />
              Kembali ke Beranda
            </Link>
            <Link to="/akses" className="hover:text-[#101D30] transition-colors">
              Akses Member
            </Link>
          </div>
        </div>
      </main>

      <PortalFooter />
    </div>
  );
}
