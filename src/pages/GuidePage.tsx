import { useEffect, useState } from 'react';
import { Link, useNavigate } from 'react-router-dom';
import {
  ArrowLeft,
  BookOpen,
  FileDown,
  PlayCircle,
} from 'lucide-react';
import { ApiError, apiFetch } from '../lib/api';
import { PortalHeader } from '../components/PortalHeader';
import { PortalFooter } from '../components/PortalFooter';
import type { LearningGuide } from '../shared/types';

export function GuidePage() {
  const navigate = useNavigate();
  const [guides, setGuides] = useState<LearningGuide[]>([]);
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
        const res = await apiFetch<{ guides: LearningGuide[] }>('/api/member/guides');
        if (active) setGuides(res.guides || []);
      } catch (err) {
        if (!active) return;
        if (err instanceof ApiError && err.status === 401) {
          navigate('/akses', { replace: true });
          return;
        }
        setErrorMsg(err instanceof Error ? err.message : 'Gagal memuat panduan belajar.');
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
      // Ignore logout network error
    } finally {
      navigate('/akses', { replace: true });
    }
  }

  return (
    <div className="min-h-screen flex flex-col bg-[#F4F1E9] text-[#101D30]">
      <PortalHeader mode="member" onLogout={handleLogout} loggingOut={loggingOut} />

      <main className="flex-1 max-w-[1000px] w-full mx-auto px-6 py-12">
        <div className="mb-10">
          <Link
            to="/dashboard"
            className="inline-flex items-center gap-2 text-sm font-medium text-[#101D30]/70 hover:text-[#101D30] transition-colors mb-5"
          >
            <ArrowLeft className="w-4 h-4" aria-hidden="true" />
            Kembali ke Dasbor
          </Link>

          <p className="text-xs font-semibold uppercase tracking-widest text-[#101D30]/60 mb-2">
            Urutan Belajar Yang Direkomendasikan
          </p>
          <h1 className="font-display text-3xl sm:text-5xl font-semibold text-[#101D30] mb-4">
            Panduan Langkah demi Langkah Brand Otentik
          </h1>
          <p className="text-base text-[#101D30]/75 leading-relaxed max-w-2xl">
            Ikuti setiap tahapan di bawah ini secara berurutan agar pemahaman materi dasar,
            eksplorasi personal brand, penyusunan konten Marketing Hati, dan produksi video
            berjalan selaras.
          </p>
        </div>

        {loading ? (
          <div className="space-y-5" aria-busy="true">
            {[1, 2, 3, 4].map((n) => (
              <div
                key={n}
                className="bg-white border border-[#101D30]/10 rounded-2xl p-8 h-40 animate-pulse"
              />
            ))}
          </div>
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
        ) : guides.length === 0 ? (
          <div className="bg-white border border-[#101D30]/12 rounded-2xl p-10 text-center">
            <BookOpen className="w-10 h-10 text-[#101D30]/40 mx-auto mb-3" aria-hidden="true" />
            <h2 className="text-lg font-semibold text-[#101D30] mb-1">
              Belum Ada Materi Panduan yang Dipublikasikan
            </h2>
            <p className="text-sm text-[#101D30]/65">
              Administrator sedang menyiapkan modul pembelajaran untuk Anda.
            </p>
          </div>
        ) : (
          <ol className="space-y-6">
            {guides.map((guide) => (
              <li
                key={guide.id}
                className="bg-white border border-[#101D30]/12 rounded-2xl p-7 sm:p-8"
              >
                <div className="flex flex-wrap items-center justify-between gap-2 mb-3">
                  <div className="flex items-center gap-3 text-xs text-[#101D30]/60">
                    <span className="font-mono-tabular font-semibold text-[#101D30]">
                      Langkah {String(guide.stepNumber).padStart(2, '0')}
                    </span>
                    {guide.isPlaceholder && (
                      <>
                        <span aria-hidden="true">·</span>
                        <span className="text-amber-800 font-medium">
                          Konten sedang dilengkapi (Placeholder)
                        </span>
                      </>
                    )}
                  </div>
                </div>

                <h2 className="font-display text-2xl sm:text-3xl font-semibold text-[#101D30] mb-3">
                  {guide.title}
                </h2>

                <p className="text-sm sm:text-base text-[#101D30]/80 leading-relaxed whitespace-pre-line">
                  {guide.description}
                </p>

                {(guide.videoUrl || guide.materialUrl) && (
                  <div className="mt-6 pt-5 border-t border-[#101D30]/10 flex flex-wrap items-center gap-3">
                    {guide.videoUrl && (
                      <a
                        href={guide.videoUrl}
                        target="_blank"
                        rel="noopener noreferrer"
                        className="inline-flex items-center gap-2 px-5 py-2.5 rounded-lg bg-[#101D30] text-white text-sm font-medium hover:bg-[#1A2D49] transition-colors whitespace-nowrap shrink-0"
                      >
                        <PlayCircle className="w-4 h-4 text-[#D6B46A]" aria-hidden="true" />
                        Tonton Video Panduan
                      </a>
                    )}
                    {guide.materialUrl && (
                      <a
                        href={guide.materialUrl}
                        target="_blank"
                        rel="noopener noreferrer"
                        className="inline-flex items-center gap-2 px-5 py-2.5 rounded-lg border border-[#101D30]/20 text-[#101D30] text-sm font-medium hover:bg-[#F4F1E9] transition-colors whitespace-nowrap shrink-0"
                      >
                        <FileDown className="w-4 h-4" aria-hidden="true" />
                        Buka Materi Pendukung
                      </a>
                    )}
                  </div>
                )}
              </li>
            ))}
          </ol>
        )}
      </main>

      <PortalFooter />
    </div>
  );
}
