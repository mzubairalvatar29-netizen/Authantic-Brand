import { useEffect, useState } from 'react';
import { Link, useNavigate } from 'react-router-dom';
import {
  ArrowRight,
  BookOpen,
  ExternalLink,
  HelpCircle,
  Lock,
  LogOut,
  MessageCircle,
} from 'lucide-react';
import { ApiError, apiFetch } from '../lib/api';
import { PortalHeader } from '../components/PortalHeader';
import { PortalFooter } from '../components/PortalFooter';
import { ToolIcon } from '../components/ToolIcon';
import { URL_PLACEHOLDER, type MemberDashboardPayload } from '../shared/types';

const JOURNEY_IMAGE = '/src/assets/images/journey_brand_studio_1796612671550.jpg';

export function MemberDashboardPage() {
  const navigate = useNavigate();
  const [data, setData] = useState<MemberDashboardPayload | null>(null);
  const [loading, setLoading] = useState(true);
  const [errorMsg, setErrorMsg] = useState('');
  const [loggingOut, setLoggingOut] = useState(false);
  const [journeyImgFailed, setJourneyImgFailed] = useState(false);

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
        const res = await apiFetch<MemberDashboardPayload>('/api/member/dashboard');
        if (active) setData(res);
      } catch (err) {
        if (!active) return;
        if (err instanceof ApiError && err.status === 401) {
          navigate('/akses', { replace: true });
          return;
        }
        setErrorMsg(
          err instanceof Error
            ? err.message
            : 'Gagal memuat data dasbor member.',
        );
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
      // Proceed to redirect even if request failed
    } finally {
      navigate('/akses', { replace: true });
    }
  }

  const portalName = data?.portalName || 'Brand Otentik Portal';

  return (
    <div className="min-h-screen flex flex-col bg-[#F4F1E9] text-[#101D30]">
      <PortalHeader
        mode="member"
        brandName={portalName}
        onLogout={handleLogout}
        loggingOut={loggingOut}
      />

      <main className="flex-1 max-w-[1200px] w-full mx-auto px-6 py-12 space-y-14">
        {loading ? (
          <div className="space-y-8" aria-busy="true" aria-label="Memuat dasbor member">
            <div className="bg-white border border-[#101D30]/10 rounded-2xl p-8 h-44 animate-pulse" />
            <div className="grid grid-cols-1 md:grid-cols-3 gap-6">
              {[1, 2, 3].map((n) => (
                <div
                  key={n}
                  className="bg-white border border-[#101D30]/10 rounded-2xl p-7 h-64 animate-pulse"
                />
              ))}
            </div>
          </div>
        ) : errorMsg ? (
          <div className="bg-white border border-[#101D30]/12 rounded-2xl p-8 max-w-xl mx-auto text-center">
            <Lock className="w-10 h-10 text-[#101D30] mx-auto mb-4" aria-hidden="true" />
            <h1 className="font-display text-3xl font-semibold text-[#101D30] mb-3">
              Akses Tidak Tersedia
            </h1>
            <p className="text-sm text-[#101D30]/75 leading-relaxed mb-6">{errorMsg}</p>
            <Link
              to="/akses"
              className="inline-flex items-center justify-center px-6 py-3 rounded-lg bg-[#101D30] text-white text-sm font-semibold hover:bg-[#1A2D49] transition-colors"
            >
              Kembali ke Halaman Akses
            </Link>
          </div>
        ) : data ? (
          <>
            {/* Welcome Banner */}
            <section className="bg-[#101D30] text-white rounded-2xl p-8 sm:p-10 flex flex-col lg:flex-row lg:items-center justify-between gap-8">
              <div className="max-w-2xl">
                <p className="text-xs font-medium tracking-widest uppercase text-[#D6B46A] mb-3">
                  Ruang Member Aktif
                </p>
                <h1 className="font-display text-3xl sm:text-4xl lg:text-[44px] font-semibold leading-tight text-white mb-4">
                  Selamat Datang di Ruang Brand Otentik
                </h1>
                <p className="text-sm sm:text-base text-[#F4F1E9]/85 leading-relaxed">
                  Mulai perjalanan Anda secara berurutan: pahami kerangka Brand Otentik,
                  temukan jati diri personal brand Anda, susun konten berbasis Marketing Hati,
                  lalu produksi video Anda.
                </p>
              </div>

              <div className="flex flex-wrap items-center gap-3 shrink-0">
                <Link
                  to="/panduan"
                  className="inline-flex items-center gap-2 px-5 py-3 rounded-lg bg-[#D6B46A] text-[#101D30] text-sm font-semibold hover:bg-[#DFC384] transition-colors whitespace-nowrap shrink-0"
                >
                  <BookOpen className="w-4 h-4" aria-hidden="true" />
                  Buka Panduan Belajar
                </Link>
                <button
                  type="button"
                  onClick={handleLogout}
                  disabled={loggingOut}
                  className="inline-flex items-center gap-2 px-5 py-3 rounded-lg border border-white/25 text-white text-sm font-medium hover:bg-white/10 transition-colors whitespace-nowrap shrink-0"
                >
                  <LogOut className="w-4 h-4" aria-hidden="true" />
                  {loggingOut ? 'Keluar...' : 'Keluar'}
                </button>
              </div>
            </section>

            {/* Three Main Tool Cards */}
            <section aria-labelledby="tools-heading">
              <div className="flex flex-col sm:flex-row sm:items-end justify-between gap-4 mb-7">
                <div>
                  <p className="text-xs font-semibold uppercase tracking-widest text-[#101D30]/60 mb-1.5">
                    Aplikasi Eksternal Member
                  </p>
                  <h2
                    id="tools-heading"
                    className="font-display text-3xl font-semibold text-[#101D30]"
                  >
                    Tools Utama Brand Otentik
                  </h2>
                </div>
                <p className="text-xs text-[#101D30]/65 font-mono-tabular">
                  {data.tools.length} tools aktif tersedia
                </p>
              </div>

              {data.tools.length === 0 ? (
                <div className="bg-white border border-[#101D30]/10 rounded-2xl p-10 text-center">
                  <p className="text-base font-medium text-[#101D30]">
                    Belum ada tools yang diaktifkan oleh administrator.
                  </p>
                  <p className="text-sm text-[#101D30]/65 mt-1">
                    Silakan periksa kembali nanti atau hubungi admin melalui halaman bantuan.
                  </p>
                </div>
              ) : (
                <div className="grid grid-cols-1 md:grid-cols-3 gap-6">
                  {data.tools.map((tool, index) => {
                    const urlReady =
                      Boolean(tool.externalUrl) &&
                      tool.externalUrl.trim().toUpperCase() !== URL_PLACEHOLDER;

                    return (
                      <article
                        key={tool.id}
                        className="bg-white border border-[#101D30]/12 rounded-2xl p-7 flex flex-col justify-between transition-colors hover:border-[#101D30]/30"
                      >
                        <div>
                          <div className="flex items-center justify-between mb-6">
                            <div className="w-11 h-11 rounded-xl bg-[#101D30] text-[#D6B46A] flex items-center justify-center">
                              <ToolIcon iconKey={tool.iconKey} className="w-5 h-5" />
                            </div>
                            <span className="font-mono-tabular text-xs font-medium text-[#101D30]/50">
                              Tool {String(index + 1).padStart(2, '0')}
                            </span>
                          </div>

                          <h3 className="text-xl font-semibold text-[#101D30] mb-3">
                            {tool.name}
                          </h3>
                          <p className="text-sm text-[#101D30]/75 leading-relaxed">
                            {tool.description}
                          </p>
                        </div>

                        <div className="mt-7 pt-5 border-t border-[#101D30]/10">
                          {urlReady ? (
                            <a
                              href={tool.externalUrl}
                              target="_blank"
                              rel="noopener noreferrer"
                              className="w-full inline-flex items-center justify-center gap-2 px-5 py-3 rounded-lg bg-[#101D30] text-white text-sm font-semibold hover:bg-[#1A2D49] transition-colors whitespace-nowrap"
                            >
                              Buka Tools
                              <ExternalLink className="w-4 h-4" aria-hidden="true" />
                            </a>
                          ) : (
                            <button
                              type="button"
                              disabled
                              aria-label={`${tool.name} — URL BELUM DIISI`}
                              className="w-full inline-flex items-center justify-center gap-2 px-5 py-3 rounded-lg bg-[#F4F1E9] border border-[#101D30]/15 text-[#101D30]/55 text-sm font-medium cursor-not-allowed whitespace-nowrap"
                            >
                              URL BELUM DIISI
                            </button>
                          )}
                        </div>
                      </article>
                    );
                  })}
                </div>
              )}
            </section>

            {/* Mulai dari Sini Learning Guide Section */}
            <section
              aria-labelledby="start-here-heading"
              className="bg-white border border-[#101D30]/12 rounded-2xl overflow-hidden grid grid-cols-1 lg:grid-cols-12 items-stretch"
            >
              <div className="lg:col-span-5 min-h-[240px] bg-[#101D30]">
                {!journeyImgFailed ? (
                  <img
                    src={JOURNEY_IMAGE}
                    alt="Alur kerja kreatif Brand Otentik"
                    referrerPolicy="no-referrer"
                    onError={() => setJourneyImgFailed(true)}
                    className="w-full h-full object-cover"
                  />
                ) : (
                  <div className="w-full h-full flex items-center justify-center p-8 text-center text-white">
                    <BookOpen className="w-10 h-10 text-[#D6B46A]" aria-hidden="true" />
                  </div>
                )}
              </div>

              <div className="lg:col-span-7 p-8 sm:p-10 flex flex-col justify-between">
                <div>
                  <p className="text-xs font-semibold uppercase tracking-widest text-[#101D30]/60 mb-2">
                    Alur Belajar Terstruktur
                  </p>
                  <h2
                    id="start-here-heading"
                    className="font-display text-3xl font-semibold text-[#101D30] mb-3"
                  >
                    Mulai dari Sini
                  </h2>
                  <p className="text-sm text-[#101D30]/75 leading-relaxed mb-6">
                    Ikuti urutan langkah berikut agar penggunaan Authentic Brand Finder,
                    LUBRUM AI, dan AI Video Editor menghasilkan brand yang kuat dan konsisten.
                  </p>

                  {data.guides.length > 0 ? (
                    <ol className="divide-y divide-[#101D30]/10 border-y border-[#101D30]/10 mb-7">
                      {data.guides.slice(0, 4).map((step) => (
                        <li
                          key={step.id}
                          className="py-3.5 flex items-baseline gap-4 text-sm"
                        >
                          <span className="font-mono-tabular text-xs font-semibold text-[#101D30]/55 shrink-0">
                            Langkah {String(step.stepNumber).padStart(2, '0')}
                          </span>
                          <span className="font-medium text-[#101D30]">
                            {step.title}
                          </span>
                        </li>
                      ))}
                    </ol>
                  ) : (
                    <p className="text-sm text-[#101D30]/60 italic mb-7">
                      Panduan belajar sedang dipersiapkan oleh administrator.
                    </p>
                  )}
                </div>

                <div>
                  <Link
                    to="/panduan"
                    className="inline-flex items-center gap-2 px-6 py-3 rounded-lg bg-[#101D30] text-white text-sm font-semibold hover:bg-[#1A2D49] transition-colors whitespace-nowrap shrink-0"
                  >
                    Lihat Panduan Lengkap
                    <ArrowRight className="w-4 h-4" aria-hidden="true" />
                  </Link>
                </div>
              </div>
            </section>

            {/* Support / Contact Admin Section */}
            <section
              aria-labelledby="support-heading"
              className="bg-[#101D30] text-white rounded-2xl p-8 sm:p-10 flex flex-col md:flex-row md:items-center justify-between gap-6"
            >
              <div className="max-w-xl">
                <div className="inline-flex items-center gap-2 text-xs font-medium uppercase tracking-widest text-[#D6B46A] mb-2">
                  <HelpCircle className="w-4 h-4" aria-hidden="true" />
                  Dukungan Member
                </div>
                <h2
                  id="support-heading"
                  className="font-display text-2xl sm:text-3xl font-semibold text-white mb-2"
                >
                  {data.support.supportTitle}
                </h2>
                <p className="text-sm text-[#F4F1E9]/80 leading-relaxed">
                  {data.support.supportMessage}
                </p>
              </div>

              <div className="flex flex-wrap items-center gap-3 shrink-0">
                <Link
                  to="/bantuan"
                  className="inline-flex items-center gap-2 px-6 py-3 rounded-lg bg-[#D6B46A] text-[#101D30] text-sm font-semibold hover:bg-[#DFC384] transition-colors whitespace-nowrap shrink-0"
                >
                  <MessageCircle className="w-4 h-4" aria-hidden="true" />
                  Buka Halaman Bantuan
                </Link>
              </div>
            </section>
          </>
        ) : null}
      </main>

      <PortalFooter portalName={portalName} />
    </div>
  );
}
