import { Navigate, Route, Routes } from 'react-router-dom';
import { Toaster } from '@/components/ui/toaster';
import { CustomerPortal } from '@/features/customer/CustomerPortal';
import { LandingPage } from '@/pages/LandingPage';

/**
 * Customer portal entry point (dev port :3000).
 * Public only — no staff login or dashboards are ever exposed here.
 */
export function CustomerApp() {
  return (
    <div className="sr-futuristic min-h-screen bg-background text-foreground">
      <Routes>
        <Route path="/" element={<LandingPage />} />
        <Route path="/t/:qrToken" element={<CustomerPortal />} />
        <Route path="*" element={<Navigate to="/" replace />} />
      </Routes>
      <Toaster />
    </div>
  );
}
