import { BrowserRouter, Navigate, Route, Routes } from 'react-router-dom';
import { ErrorBoundary } from './components/ErrorBoundary';
import { LandingPage } from './pages/LandingPage';
import { AccessPage } from './pages/AccessPage';
import { MemberDashboardPage } from './pages/MemberDashboardPage';
import { GuidePage } from './pages/GuidePage';
import { HelpPage } from './pages/HelpPage';
import { AdminLoginPage } from './pages/AdminLoginPage';
import { AdminDashboardPage } from './pages/AdminDashboardPage';

export default function App() {
  return (
    <ErrorBoundary>
      <BrowserRouter>
        <Routes>
          <Route path="/" element={<LandingPage />} />
          <Route path="/akses" element={<AccessPage />} />
          <Route path="/dashboard" element={<MemberDashboardPage />} />
          <Route path="/panduan" element={<GuidePage />} />
          <Route path="/bantuan" element={<HelpPage />} />
          <Route path="/admin/login" element={<AdminLoginPage />} />
          <Route path="/admin" element={<AdminDashboardPage />} />
          <Route path="*" element={<Navigate to="/" replace />} />
        </Routes>
      </BrowserRouter>
    </ErrorBoundary>
  );
}
