import { Link, useNavigate } from 'react-router-dom';
import { registerSecretAdminClick } from '../lib/secretAdminTrigger';

export function PortalFooter({ portalName = 'Brand Otentik Portal' }: { portalName?: string }) {
  const navigate = useNavigate();

  function handleSecretTriggerClick() {
    if (registerSecretAdminClick()) {
      navigate('/admin/login');
    }
  }

  return (
    <footer className="border-t border-[#101D30]/10 bg-[#F4F1E9] text-[#101D30]">
      <div className="max-w-[1200px] mx-auto px-6 py-10 flex flex-col sm:flex-row items-start sm:items-center justify-between gap-6">
        <div onClick={handleSecretTriggerClick} className="select-none">
          <p className="font-display text-xl font-semibold text-[#101D30]">
            {portalName}
          </p>
          <p className="text-xs text-[#101D30]/65 mt-1">
            Portal privat resmi untuk pembeli produk digital Brand Otentik di Lynk.id.
          </p>
        </div>

        <div className="flex flex-wrap items-center gap-6 text-sm text-[#101D30]/75">
          <Link to="/" className="hover:text-[#101D30] transition-colors whitespace-nowrap shrink-0">
            Beranda
          </Link>
          <Link to="/akses" className="hover:text-[#101D30] transition-colors whitespace-nowrap shrink-0">
            Masuk Member
          </Link>
        </div>
      </div>
    </footer>
  );
}
