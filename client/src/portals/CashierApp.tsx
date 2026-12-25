import { Navigate, Route, Routes } from 'react-router-dom';
import { AuthBootstrap, RequireRole } from '@/components/RequireRole';
import { Toaster } from '@/components/ui/toaster';
import { CashierDashboard } from '@/features/cashier/CashierDashboard';
import { CashierLayout } from '@/features/cashier/CashierLayout';
import { CashierMenu } from '@/features/cashier/CashierMenu';
import { CashierOrders } from '@/features/cashier/CashierOrders';
import { CashierPayments } from '@/features/cashier/CashierPayments';
import { CashierTables } from '@/features/cashier/CashierTables';
import { StaffLoginPage } from '@/pages/StaffLoginPage';
import { Role } from '@/types';

/**
 * Cashier portal entry point (dev port :3002).
 * Only cashier (and admin) accounts may sign in; the login page rejects others.
 */
export function CashierApp() {
  return (
    <>
      <AuthBootstrap />
      <Routes>
        <Route path="/" element={<StaffLoginPage portal="cashier" />} />
        <Route
          path="/cashier"
          element={
            <RequireRole roles={[Role.CASHIER, Role.ADMIN]}>
              <CashierLayout />
            </RequireRole>
          }
        >
          <Route index element={<CashierDashboard />} />
          <Route path="orders" element={<CashierOrders />} />
          <Route path="tables" element={<CashierTables />} />
          <Route path="menu" element={<CashierMenu />} />
          <Route path="payments" element={<CashierPayments />} />
        </Route>
        <Route path="*" element={<Navigate to="/" replace />} />
      </Routes>
      <Toaster />
    </>
  );
}
