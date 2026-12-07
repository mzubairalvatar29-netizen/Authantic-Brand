import { useEffect, useState } from 'react';
import { Link } from 'react-router-dom';
import { ArrowRight, Compass, KeyRound, ShieldCheck, Sparkles, Video } from 'lucide-react';
import { apiFetch } from '../lib/api';
import { PortalHeader } from '../components/PortalHeader';
import { PortalFooter } from '../components/PortalFooter';
import type { PublicPortalInfo } from '../shared/types';

const HERO_IMAGE = '/src/assets/images/hero_brand_otentik_1796612671879.jpg';

export function LandingPage() {
  const [info, setInfo] = useState<PublicPortalInfo | null>(null);
  const [heroImgFailed, setHeroImgFailed] = useState(false);

  useEffect(() => {
    let active = true;
    apiFetch<PublicPortalInfo>('/api/public/info')
      .then((data) => {
        if (active) setInfo(data);
      })
      .catch(() => {
        // Fallback to default copy if request fails
      });
    return () => {
      active = false;
    };
  }, []);

  const portalName = info?.portalName || 'Brand Otentik Portal';
  const portalDescription =
    info?.portalDescription ||
    'Ruang belajar privat dan pusat akses resmi untuk pembeli produk digital Brand Otentik di Lynk.id.';
  const isMemberLoggedIn = Boolean(info?.memberAuthenticated);

  return (
    <div className="min-h-screen flex flex-col bg-[#F4F1E9] text-[#101D30]">
      <PortalHeader mode="public" brandName={portalName} />

      <main className="flex-1">
        {/* Hero Split Section */}
        <section className="bg-[#101D30] text-white border-b border-white/10">
          <div className="max-w-[1200px] mx-auto px-6 py-16 lg:py-24 grid grid-cols-1 lg:grid-cols-12 gap-12 items-stretch">
            <div className="lg:col-span-6 flex flex-col justify-center">
              <p className="text-xs font-medium tracking-widest uppercase text-[#D6B46A] mb-4">
                Portal Member Eksklusif · Lynk.id
              </p>

              <h1 className="font-display text-4xl sm:text-5xl lg:text-[56px] font-semibold leading-[1.08] tracking-tight text-white mb-6">
                Bangun Personal Brand yang Jelas, Bernilai, dan Otentik.
              </h1>

              <p className="text-base sm:text-lg text-[#F4F1E9]/85 leading-relaxed max-w-xl mb-8">
                {portalDescription} Seluruh panduan belajar berurutan dan tautan resmi ke
                tiga tools utama Brand Otentik tersedia di dalam ruang ini.
              </p>

              <div className="flex flex-wrap items-center gap-4 mb-8">
                <Link
                  to={isMemberLoggedIn ? '/dashboard' : '/akses'}
                  className="inline-flex items-center gap-2.5 px-7 py-3.5 rounded-lg bg-[#D6B46A] text-[#101D30] text-sm font-semibold hover:bg-[#DFC384] transition-colors whitespace-nowrap shrink-0"
                >
                  {isMemberLoggedIn ? 'Buka Dasbor Member' : 'Masuk ke Portal'}
                  <ArrowRight className="w-4 h-4" aria-hidden="true" />
                </Link>
              </div>

              <div className="pt-6 border-t border-white/12 flex items-start gap-3 text-sm text-[#F4F1E9]/75 max-w-xl">
                <KeyRound className="w-5 h-5 text-[#D6B46A] shrink-0 mt-0.5" aria-hidden="true" />
                <p className="leading-relaxed">
                  Akses portal ini bersifat privat dan hanya dapat dibuka menggunakan{' '}
                  <strong className="text-white font-medium">kode akses member</strong> yang
                  Anda terima setelah menyelesaikan pembelian di Lynk.id.
                </p>
              </div>
            </div>

            <div className="lg:col-span-6">
              <div className="h-full min-h-[280px] lg:min-h-[420px] rounded-2xl overflow-hidden border border-white/15 bg-[#162740]">
                {!heroImgFailed ? (
                  <img
                    src={HERO_IMAGE}
                    alt="Suasana ruang kerja Brand Otentik dengan kompas kuningan dan buku catatan"
                    referrerPolicy="no-referrer"
                    onError={() => setHeroImgFailed(true)}
                    className="w-full h-full object-cover"
                  />
                ) : (
                  <div className="w-full h-full flex flex-col items-center justify-center p-10 text-center">
                    <Compass className="w-12 h-12 text-[#D6B46A] mb-4" aria-hidden="true" />
                    <p className="font-display text-2xl text-white">Ruang Brand Otentik</p>
                    <p className="text-sm text-white/70 mt-2 max-w-xs">
                      Pusat panduan terstruktur dan akses ekosistem tools Brand Otentik.
                    </p>
                  </div>
                )}
              </div>
            </div>
          </div>
        </section>

        {/* Ekosistem Tools Overview */}
        <section className="max-w-[1200px] mx-auto px-6 py-20">
          <div className="max-w-2xl mb-12">
            <p className="text-xs font-semibold tracking-widest uppercase text-[#101D30]/60 mb-2">
              Ekosistem Tools Terintegrasi
            </p>
            <h2 className="font-display text-3xl sm:text-4xl font-semibold text-[#101D30] mb-4">
              Tiga Aplikasi Utama dalam Satu Alur Kerja
            </h2>
            <p className="text-base text-[#101D30]/75 leading-relaxed">
              Setelah masuk sebagai member, Anda dapat mengakses panduan bertahap dan membuka
              masing-masing aplikasi resmi sesuai urutan belajar yang direkomendasikan.
            </p>
          </div>

          <div className="grid grid-cols-1 md:grid-cols-3 gap-6">
            <article className="bg-white border border-[#101D30]/10 rounded-2xl p-7 flex flex-col justify-between">
              <div>
                <div className="flex items-center justify-between mb-6">
                  <span className="font-mono-tabular text-sm font-medium text-[#101D30]/55">
                    01
                  </span>
                  <Compass className="w-6 h-6 text-[#101D30]" aria-hidden="true" />
                </div>
                <h3 className="text-xl font-semibold text-[#101D30] mb-3">
                  Authentic Brand Finder
                </h3>
                <p className="text-sm text-[#101D30]/75 leading-relaxed">
                  Gali fondasi karakter, nilai otentik, serta arah positioning personal brand
                  agar berbeda dan relevan di mata audiens Anda.
                </p>
              </div>
              <p className="mt-6 pt-4 border-t border-[#101D30]/8 text-xs text-[#101D30]/55">
                Tersedia di dalam dasbor member
              </p>
            </article>

            <article className="bg-white border border-[#101D30]/10 rounded-2xl p-7 flex flex-col justify-between">
              <div>
                <div className="flex items-center justify-between mb-6">
                  <span className="font-mono-tabular text-sm font-medium text-[#101D30]/55">
                    02
                  </span>
                  <Sparkles className="w-6 h-6 text-[#101D30]" aria-hidden="true" />
                </div>
                <h3 className="text-xl font-semibold text-[#101D30] mb-3">
                  LUBRUM AI
                </h3>
                <p className="text-sm text-[#101D30]/75 leading-relaxed">
                  Kembangkan ide konten, sudut cerita, dan naskah Marketing Hati yang terasa
                  manusiawi serta konsisten dengan suara brand Anda.
                </p>
              </div>
              <p className="mt-6 pt-4 border-t border-[#101D30]/8 text-xs text-[#101D30]/55">
                Tersedia di dalam dasbor member
              </p>
            </article>

            <article className="bg-white border border-[#101D30]/10 rounded-2xl p-7 flex flex-col justify-between">
              <div>
                <div className="flex items-center justify-between mb-6">
                  <span className="font-mono-tabular text-sm font-medium text-[#101D30]/55">
                    03
                  </span>
                  <Video className="w-6 h-6 text-[#101D30]" aria-hidden="true" />
                </div>
                <h3 className="text-xl font-semibold text-[#101D30] mb-3">
                  AI Video Editor
                </h3>
                <p className="text-sm text-[#101D30]/75 leading-relaxed">
                  Produksi dan sunting video konten secara lebih efisien agar pesan brand
                  Anda tampil profesional di berbagai platform.
                </p>
              </div>
              <p className="mt-6 pt-4 border-t border-[#101D30]/8 text-xs text-[#101D30]/55">
                Tersedia di dalam dasbor member
              </p>
            </article>
          </div>
        </section>

        {/* Cara Mengakses Portal */}
        <section className="border-t border-[#101D30]/10 bg-white">
          <div className="max-w-[1200px] mx-auto px-6 py-16 grid grid-cols-1 lg:grid-cols-12 gap-10 items-center">
            <div className="lg:col-span-5">
              <div className="inline-flex items-center gap-2 text-xs font-semibold uppercase tracking-widest text-[#101D30]/60 mb-3">
                <ShieldCheck className="w-4 h-4 text-[#101D30]" aria-hidden="true" />
                Akses Terlindungi
              </div>
              <h2 className="font-display text-3xl font-semibold text-[#101D30] mb-4">
                Sudah Membeli Produk di Lynk.id?
              </h2>
              <p className="text-sm sm:text-base text-[#101D30]/75 leading-relaxed mb-6">
                Siapkan kode akses member dari paket pembelian Anda, lalu masuk ke halaman
                verifikasi untuk membuka seluruh materi panduan dan tautan aplikasi.
              </p>
              <Link
                to={isMemberLoggedIn ? '/dashboard' : '/akses'}
                className="inline-flex items-center gap-2 px-6 py-3 rounded-lg bg-[#101D30] text-white text-sm font-semibold hover:bg-[#1A2D49] transition-colors whitespace-nowrap shrink-0"
              >
                {isMemberLoggedIn ? 'Lanjut ke Dasbor' : 'Masukkan Kode Akses'}
                <ArrowRight className="w-4 h-4" aria-hidden="true" />
              </Link>
            </div>

            <div className="lg:col-span-7 divide-y divide-[#101D30]/10 border border-[#101D30]/10 rounded-2xl bg-[#F4F1E9]/55 px-6 sm:px-8">
              <div className="py-5 flex items-start gap-5">
                <span className="font-mono-tabular text-sm font-semibold text-[#101D30] pt-0.5">
                  01
                </span>
                <div>
                  <h3 className="text-base font-semibold text-[#101D30]">
                    Terima Kode Akses dari Lynk.id
                  </h3>
                  <p className="text-sm text-[#101D30]/70 mt-1">
                    Kode akses dibagikan pada halaman atau file akses setelah transaksi
                    pembelian Brand Otentik berhasil.
                  </p>
                </div>
              </div>

              <div className="py-5 flex items-start gap-5">
                <span className="font-mono-tabular text-sm font-semibold text-[#101D30] pt-0.5">
                  02
                </span>
                <div>
                  <h3 className="text-base font-semibold text-[#101D30]">
                    Verifikasi di Halaman Akses Member
                  </h3>
                  <p className="text-sm text-[#101D30]/70 mt-1">
                    Masukkan kode akses Anda. Sistem akan memvalidasi kode secara aman di
                    server sebelum membuka sesi portal.
                  </p>
                </div>
              </div>

              <div className="py-5 flex items-start gap-5">
                <span className="font-mono-tabular text-sm font-semibold text-[#101D30] pt-0.5">
                  03
                </span>
                <div>
                  <h3 className="text-base font-semibold text-[#101D30]">
                    Ikuti Urutan Panduan & Buka Tools
                  </h3>
                  <p className="text-sm text-[#101D30]/70 mt-1">
                    Pelajari langkah 1 hingga 4 secara berurutan dan buka setiap tools
                    langsung dari dasbor member Anda.
                  </p>
                </div>
              </div>
            </div>
          </div>
        </section>
      </main>

      <PortalFooter portalName={portalName} />
    </div>
  );
}
