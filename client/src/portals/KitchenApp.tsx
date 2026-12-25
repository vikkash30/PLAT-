import { Navigate, Route, Routes } from 'react-router-dom';
import { AuthBootstrap, RequireRole } from '@/components/RequireRole';
import { Toaster } from '@/components/ui/toaster';
import { KitchenPortal } from '@/features/kitchen/KitchenPortal';
import { StaffLoginPage } from '@/pages/StaffLoginPage';
import { Role } from '@/types';

/**
 * Kitchen staff portal entry point (dev port :3001).
 * Only kitchen (and admin) accounts may sign in; the login page rejects others.
 */
export function KitchenApp() {
  return (
    <>
      <AuthBootstrap />
      <Routes>
        <Route path="/" element={<StaffLoginPage portal="kitchen" />} />
        <Route
          path="/kitchen"
          element={
            <RequireRole roles={[Role.KITCHEN, Role.ADMIN]}>
              <KitchenPortal />
            </RequireRole>
          }
        />
        <Route path="*" element={<Navigate to="/" replace />} />
      </Routes>
      <Toaster />
    </>
  );
}
