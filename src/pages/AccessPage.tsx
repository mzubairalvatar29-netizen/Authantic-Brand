import { useEffect, useState, type FormEvent } from 'react';
import { Link, useNavigate } from 'react-router-dom';
import { AlertCircle, ArrowLeft, Eye, EyeOff, KeyRound, Lock } from 'lucide-react';
import { ApiError, apiFetch } from '../lib/api';
import { PortalHeader } from '../components/PortalHeader';
import { PortalFooter } from '../components/PortalFooter';
import type { PublicPortalInfo } from '../shared/types';

export function AccessPage() {
  const navigate = useNavigate();
  const [code, setCode] = useState('');
  const [showCode, setShowCode] = useState(false);
  const [submitting, setSubmitting] = useState(false);
  const [errorMsg, setErrorMsg] = useState('');
  const [portalInfo, setPortalInfo] = useState<PublicPortalInfo | null>(null);
  const [checkingSession, setCheckingSession] = useState(true);

  useEffect(() => {
    let active = true;
    apiFetch<PublicPortalInfo>('/api/public/info')
      .then((info) => {
        if (!active) return;
        setPortalInfo(info);
        if (info.memberAuthenticated) {
          navigate('/dashboard', { replace: true });
        }
      })
      .catch(() => {
        // Ignore initial public info error
      })
      .finally(() => {
        if (active) setCheckingSession(false);
      });
    return () => {
      active = false;
    };
  }, [navigate]);

  async function handleSubmit(e: FormEvent) {
    e.preventDefault();
    setErrorMsg('');

    const trimmed = code.trim();
    if (!trimmed) {
      setErrorMsg('Silakan masukkan kode akses member terlebih dahulu.');
      return;
    }

    setSubmitting(true);
    try {
      await apiFetch<{ authenticated: boolean }>('/api/auth/verify-code', {
        method: 'POST',
        body: JSON.stringify({ code: trimmed }),
      });
      setCode('');
      navigate('/dashboard', { replace: true });
    } catch (err) {
      if (err instanceof ApiError) {
        setErrorMsg(err.message);
      } else {
        setErrorMsg('Tidak dapat memverifikasi kode akses. Silakan coba beberapa saat lagi.');
      }
    } finally {
      setSubmitting(false);
    }
  }

  const portalName = portalInfo?.portalName || 'Brand Otentik Portal';
  const accessDisabled = portalInfo !== null && !portalInfo.memberAccessEnabled;
  const codeNotConfigured = portalInfo !== null && !portalInfo.hasAccessCode;

  return (
    <div className="min-h-screen flex flex-col bg-[#F4F1E9] text-[#101D30]">
      <PortalHeader mode="public" brandName={portalName} />

      <main className="flex-1 flex items-center justify-center px-6 py-16">
        <div className="w-full max-w-md bg-white border border-[#101D30]/12 rounded-2xl p-8 sm:p-10">
          <div className="w-12 h-12 rounded-xl bg-[#101D30] text-[#D6B46A] flex items-center justify-center mb-6">
            <KeyRound className="w-6 h-6" aria-hidden="true" />
          </div>

          <h1 className="font-display text-3xl sm:text-4xl font-semibold text-[#101D30] mb-3">
            Akses Ruang Member
          </h1>
          <p className="text-sm text-[#101D30]/75 leading-relaxed mb-7">
            Masukkan kode akses member yang Anda peroleh setelah membeli produk digital
            Brand Otentik di Lynk.id.
          </p>

          {checkingSession ? (
            <div className="py-8 text-center text-sm text-[#101D30]/60">
              Memeriksa status akses portal...
            </div>
          ) : (
            <>
              {accessDisabled && (
                <div
                  role="alert"
                  className="mb-6 p-4 rounded-xl bg-amber-50 border border-amber-200 text-amber-900 text-sm flex items-start gap-3"
                >
                  <Lock className="w-5 h-5 shrink-0 mt-0.5 text-amber-700" aria-hidden="true" />
                  <div>
                    <p className="font-semibold">Akses Member Sedang Dinonaktifkan</p>
                    <p className="text-xs text-amber-800 mt-1">
                      Administrator sedang menutup akses portal sementara untuk pemeliharaan.
                    </p>
                  </div>
                </div>
              )}

              {!accessDisabled && codeNotConfigured && (
                <div
                  role="status"
                  className="mb-6 p-4 rounded-xl bg-[#F4F1E9] border border-[#101D30]/15 text-[#101D30] text-sm flex items-start gap-3"
                >
                  <AlertCircle className="w-5 h-5 shrink-0 mt-0.5 text-[#101D30]" aria-hidden="true" />
                  <div>
                    <p className="font-semibold">Kode Akses Belum Dikonfigurasi</p>
                    <p className="text-xs text-[#101D30]/75 mt-1 leading-relaxed">
                      Kode akses member belum diaktifkan. Silakan hubungi pengelola melalui kanal pembelian Lynk.id Anda.
                    </p>
                  </div>
                </div>
              )}

              {errorMsg && (
                <div
                  role="alert"
                  className="mb-6 p-4 rounded-xl bg-red-50 border border-red-200 text-red-900 text-sm flex items-start gap-3"
                >
                  <AlertCircle className="w-5 h-5 shrink-0 mt-0.5 text-red-700" aria-hidden="true" />
                  <p className="leading-relaxed">{errorMsg}</p>
                </div>
              )}

              <form onSubmit={handleSubmit} className="space-y-5" noValidate>
                <div>
                  <label
                    htmlFor="access-code-input"
                    className="block text-sm font-semibold text-[#101D30] mb-2"
                  >
                    Kode Akses Member
                  </label>
                  <div className="relative">
                    <input
                      id="access-code-input"
                      name="accessCode"
                      type={showCode ? 'text' : 'password'}
                      autoComplete="off"
                      spellCheck={false}
                      value={code}
                      onChange={(e) => setCode(e.target.value)}
                      disabled={submitting || accessDisabled}
                      placeholder="Masukkan kode akses Anda"
                      className="w-full h-12 pl-4 pr-12 rounded-lg border border-[#101D30]/20 bg-[#F4F1E9]/40 text-[#101D30] text-sm placeholder:text-[#101D30]/40 focus:outline-none focus:ring-2 focus:ring-[#D6B46A] focus:border-[#101D30] disabled:opacity-60"
                    />
                    <button
                      type="button"
                      onClick={() => setShowCode((prev) => !prev)}
                      aria-label={showCode ? 'Sembunyikan kode akses' : 'Tampilkan kode akses'}
                      className="absolute right-1.5 top-1/2 -translate-y-1/2 w-9 h-9 rounded-md flex items-center justify-center text-[#101D30]/60 hover:text-[#101D30] hover:bg-[#101D30]/5 transition-colors"
                    >
                      {showCode ? <EyeOff className="w-4 h-4" /> : <Eye className="w-4 h-4" />}
                    </button>
                  </div>
                </div>

                <button
                  type="submit"
                  disabled={submitting || accessDisabled}
                  className="w-full h-12 rounded-lg bg-[#101D30] text-white text-sm font-semibold hover:bg-[#1A2D49] transition-colors disabled:opacity-50 disabled:cursor-not-allowed whitespace-nowrap"
                >
                  {submitting ? 'Memverifikasi...' : 'Masuk'}
                </button>
              </form>
            </>
          )}

          <div className="mt-7 pt-5 border-t border-[#101D30]/10 flex items-center justify-start text-xs text-[#101D30]/65">
            <Link
              to="/"
              className="inline-flex items-center gap-1.5 hover:text-[#101D30] transition-colors"
            >
              <ArrowLeft className="w-3.5 h-3.5" aria-hidden="true" />
              Kembali ke Beranda
            </Link>
          </div>
        </div>
      </main>

      <PortalFooter portalName={portalName} />
    </div>
  );
}
