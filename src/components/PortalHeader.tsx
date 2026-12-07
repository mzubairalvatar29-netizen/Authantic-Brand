import { useState, type MouseEvent } from 'react';
import { Link, useLocation, useNavigate } from 'react-router-dom';
import { Menu, X } from 'lucide-react';
import { registerSecretAdminClick } from '../lib/secretAdminTrigger';

export type HeaderMode = 'public' | 'member' | 'admin';

interface PortalHeaderProps {
  mode: HeaderMode;
  brandName?: string;
  onLogout?: () => void;
  loggingOut?: boolean;
}

export function PortalHeader({
  mode,
  brandName = 'Brand Otentik Portal',
  onLogout,
  loggingOut = false,
}: PortalHeaderProps) {
  const [mobileOpen, setMobileOpen] = useState(false);
  const location = useLocation();
  const navigate = useNavigate();

  function handleBrandClick(e: MouseEvent<HTMLAnchorElement>) {
    if (mode !== 'public') return;
    if (registerSecretAdminClick()) {
      e.preventDefault();
      e.stopPropagation();
      navigate('/admin/login');
    }
  }

  const navLinks =
    mode === 'member'
      ? [
          { to: '/dashboard', label: 'Dasbor' },
          { to: '/panduan', label: 'Panduan' },
          { to: '/bantuan', label: 'Bantuan' },
          { to: '/', label: 'Beranda' },
        ]
      : mode === 'admin'
        ? [
            { to: '/admin', label: 'Panel Admin' },
            { to: '/dashboard', label: 'Portal Member' },
            { to: '/', label: 'Beranda' },
          ]
        : [
            { to: '/', label: 'Beranda' },
            { to: '/akses', label: 'Akses Member' },
          ];

  const isActive = (path: string) => location.pathname === path;

  return (
    <header className="sticky top-0 z-40 bg-[#101D30] text-white border-b border-white/10">
      <div className="max-w-[1200px] mx-auto px-6 h-16 flex items-center justify-between gap-8">
        {/* Zone 1: Single-element brand wordmark */}
        <Link
          to={mode === 'member' ? '/dashboard' : mode === 'admin' ? '/admin' : '/'}
          onClick={handleBrandClick}
          className="font-display text-2xl font-semibold tracking-tight text-white hover:text-[#D6B46A] transition-colors whitespace-nowrap shrink-0 select-none"
        >
          {brandName}
        </Link>

        {/* Zone 2: Clean single-line text navigation links */}
        <nav
          aria-label="Navigasi utama"
          className="hidden md:flex items-center gap-7 text-sm font-medium"
        >
          {navLinks.map((link) => (
            <Link
              key={link.to}
              to={link.to}
              className={`whitespace-nowrap shrink-0 py-1 border-b-2 transition-colors ${
                isActive(link.to)
                  ? 'text-[#D6B46A] border-[#D6B46A]'
                  : 'text-white/80 border-transparent hover:text-white hover:border-white/40'
              }`}
            >
              {link.label}
            </Link>
          ))}
        </nav>

        {/* Zone 3: Single primary action + mobile menu toggle */}
        <div className="flex items-center gap-3 shrink-0">
          {mode === 'public' && (
            <Link
              to="/akses"
              className="hidden sm:inline-flex items-center justify-center px-5 py-2 rounded-lg bg-[#D6B46A] text-[#101D30] text-sm font-semibold hover:bg-[#DFC384] transition-colors whitespace-nowrap shrink-0"
            >
              Masuk ke Portal
            </Link>
          )}

          {(mode === 'member' || mode === 'admin') && onLogout && (
            <button
              type="button"
              onClick={onLogout}
              disabled={loggingOut}
              className="hidden sm:inline-flex items-center justify-center px-5 py-2 rounded-lg border border-white/25 text-white text-sm font-medium hover:bg-white/10 transition-colors disabled:opacity-60 whitespace-nowrap shrink-0"
            >
              {loggingOut ? 'Keluar...' : 'Keluar'}
            </button>
          )}

          <button
            type="button"
            onClick={() => setMobileOpen((prev) => !prev)}
            aria-label={mobileOpen ? 'Tutup menu navigasi' : 'Buka menu navigasi'}
            aria-expanded={mobileOpen}
            className="md:hidden inline-flex items-center justify-center w-11 h-11 rounded-lg text-white hover:bg-white/10 transition-colors"
          >
            {mobileOpen ? <X className="w-5 h-5" /> : <Menu className="w-5 h-5" />}
          </button>
        </div>
      </div>

      {/* Mobile navigation drawer */}
      {mobileOpen && (
        <div className="md:hidden border-t border-white/10 bg-[#101D30] px-6 py-4 space-y-2">
          <nav aria-label="Navigasi seluler" className="flex flex-col gap-1">
            {navLinks.map((link) => (
              <Link
                key={link.to}
                to={link.to}
                onClick={() => setMobileOpen(false)}
                className={`px-3 py-3 rounded-lg text-sm font-medium transition-colors ${
                  isActive(link.to)
                    ? 'bg-white/10 text-[#D6B46A]'
                    : 'text-white/85 hover:bg-white/5 hover:text-white'
                }`}
              >
                {link.label}
              </Link>
            ))}
          </nav>

          <div className="pt-2 border-t border-white/10">
            {mode === 'public' && (
              <Link
                to="/akses"
                onClick={() => setMobileOpen(false)}
                className="w-full inline-flex items-center justify-center px-5 py-3 rounded-lg bg-[#D6B46A] text-[#101D30] text-sm font-semibold hover:bg-[#DFC384] transition-colors"
              >
                Masuk ke Portal
              </Link>
            )}
            {(mode === 'member' || mode === 'admin') && onLogout && (
              <button
                type="button"
                onClick={() => {
                  setMobileOpen(false);
                  onLogout();
                }}
                disabled={loggingOut}
                className="w-full inline-flex items-center justify-center px-5 py-3 rounded-lg border border-white/25 text-white text-sm font-medium hover:bg-white/10 transition-colors"
              >
                {loggingOut ? 'Keluar...' : 'Keluar'}
              </button>
            )}
          </div>
        </div>
      )}
    </header>
  );
}
