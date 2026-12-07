import { useEffect, useState } from 'react';
import { Link, useNavigate } from 'react-router-dom';
import { AlertCircle, ArrowLeft, ExternalLink, MessageCircle } from 'lucide-react';
import { ApiError, apiFetch } from '../lib/api';
import { PortalHeader } from '../components/PortalHeader';
import { PortalFooter } from '../components/PortalFooter';
import type { SupportSettingsData } from '../shared/types';

export function HelpPage() {
  const navigate = useNavigate();
  const [support, setSupport] = useState<SupportSettingsData | null>(null);
  const [loading, setLoading] = useState(true);
  const [errorMsg, setErrorMsg] = useState('');
  const [loggingOut, setLoggingOut] = useState(false);

  useEffect(() => {
    let active = true;
    (async () => {
      try {
        const publicInfo = await apiFetch<{ memberAuthenticated: boolean }>('/api/public/info');
        if (!active) return;
        if (!publicInfo.memberAuthenticated) {
          navigate('/akses', { replace: true });
          return;
        }
        const res = await apiFetch<{ support: SupportSettingsData }>('/api/member/support');
        if (active) setSupport(res.support);
      } catch (err) {
        if (!active) return;
        if (err instanceof ApiError && err.status === 401) {
          navigate('/akses', { replace: true });
          return;
        }
        setErrorMsg(err instanceof Error ? err.message : 'Gagal memuat informasi bantuan.');
      } finally {
        if (active) setLoading(false);
      }
    })();
    return () => {
      active = false;
    };
  }, [navigate]);

  async function handleLogout() {
    setLoggingOut(true);
    try {
      await apiFetch('/api/auth/logout', { method: 'POST' });
    } catch {
      // Ignore error
    } finally {
      navigate('/akses', { replace: true });
    }
  }

  return (
    <div className="min-h-screen flex flex-col bg-[#F4F1E9] text-[#101D30]">
      <PortalHeader mode="member" onLogout={handleLogout} loggingOut={loggingOut} />

      <main className="flex-1 max-w-[900px] w-full mx-auto px-6 py-12">
        <Link
          to="/dashboard"
          className="inline-flex items-center gap-2 text-sm font-medium text-[#101D30]/70 hover:text-[#101D30] transition-colors mb-6"
        >
          <ArrowLeft className="w-4 h-4" aria-hidden="true" />
          Kembali ke Dasbor
        </Link>

        {loading ? (
          <div className="bg-white border border-[#101D30]/10 rounded-2xl p-8 h-72 animate-pulse" />
        ) : errorMsg ? (
          <div className="bg-white border border-[#101D30]/12 rounded-2xl p-8 text-center">
            <p className="text-sm text-red-700 mb-4">{errorMsg}</p>
            <Link
              to="/dashboard"
              className="inline-flex items-center px-5 py-2.5 rounded-lg bg-[#101D30] text-white text-sm font-semibold"
            >
              Kembali ke Dasbor
            </Link>
          </div>
        ) : support ? (
          <div className="bg-white border border-[#101D30]/12 rounded-2xl p-8 sm:p-10 space-y-8">
            <div>
              <p className="text-xs font-semibold uppercase tracking-widest text-[#101D30]/60 mb-2">
                Layanan Bantuan Member
              </p>
              <h1 className="font-display text-3xl sm:text-4xl font-semibold text-[#101D30] mb-4">
                {support.supportTitle}
              </h1>
              <p className="text-base text-[#101D30]/80 leading-relaxed whitespace-pre-line">
                {support.supportMessage}
              </p>
            </div>

            {support.instructionSteps && (
              <div className="p-6 rounded-xl bg-[#F4F1E9]/70 border border-[#101D30]/10">
                <h2 className="text-sm font-semibold text-[#101D30] mb-3">
                  Langkah Sebelum Menghubungi Admin
                </h2>
                <p className="text-sm text-[#101D30]/80 leading-relaxed whitespace-pre-line">
                  {support.instructionSteps}
                </p>
              </div>
            )}

            <div className="pt-6 border-t border-[#101D30]/10">
              {support.whatsappUrl ? (
                <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4">
                  <div>
                    <p className="text-sm font-semibold text-[#101D30]">
                      Kontak Resmi Admin WhatsApp
                    </p>
                    {support.whatsappDisplay && (
                      <p className="text-sm text-[#101D30]/70 font-mono-tabular mt-0.5">
                        {support.whatsappDisplay}
                      </p>
                    )}
                  </div>
                  <a
                    href={support.whatsappUrl}
                    target="_blank"
                    rel="noopener noreferrer"
                    className="inline-flex items-center justify-center gap-2 px-6 py-3 rounded-lg bg-[#101D30] text-white text-sm font-semibold hover:bg-[#1A2D49] transition-colors whitespace-nowrap shrink-0"
                  >
                    <MessageCircle className="w-4 h-4 text-[#D6B46A]" aria-hidden="true" />
                    Hubungi Admin via WhatsApp
                    <ExternalLink className="w-4 h-4" aria-hidden="true" />
                  </a>
                </div>
              ) : (
                <div className="p-4 rounded-xl bg-[#F4F1E9] border border-[#101D30]/15 flex items-start gap-3 text-sm text-[#101D30]/80">
                  <AlertCircle className="w-5 h-5 shrink-0 mt-0.5 text-[#101D30]" aria-hidden="true" />
                  <div>
                    <p className="font-semibold text-[#101D30]">
                      Kontak WhatsApp Admin Belum Diisi
                    </p>
                    <p className="text-xs text-[#101D30]/70 mt-1">
                      Administrator belum menambahkan tautan atau nomor WhatsApp resmi. Silakan
                      hubungi kanal komunikasi tempat Anda membeli produk di Lynk.id jika perlu
                      bantuan segera.
                    </p>
                  </div>
                </div>
              )}
            </div>
          </div>
        ) : null}
      </main>

      <PortalFooter />
    </div>
  );
}
