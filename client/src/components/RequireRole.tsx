import { ShieldAlert } from 'lucide-react';
import { useEffect, type ReactNode } from 'react';
import { Link, Navigate, useLocation } from 'react-router-dom';
import { buttonVariants } from '@/components/ui/button';
import { useAuthStore } from '@/store/auth';
import type { Role } from '@/types';

/** Guards staff-only areas and enforces role-based access on the client. */
export function RequireRole({
  roles,
  loginPath = '/',
  children,
}: {
  roles: Role[];
  loginPath?: string;
  children: ReactNode;
}) {
  const { token, user } = useAuthStore();
  const location = useLocation();

  if (!token || !user) {
    return <Navigate to={loginPath} replace state={{ from: location.pathname }} />;
  }

  if (!roles.includes(user.role)) {
    return (
      <div className="flex min-h-screen flex-col items-center justify-center gap-4 p-6 text-center">
        <span className="flex h-14 w-14 items-center justify-center rounded-2xl bg-destructive/10 text-destructive">
          <ShieldAlert className="h-7 w-7" />
        </span>
        <div className="space-y-1">
          <h1 className="font-display text-xl font-bold">Access restricted</h1>
          <p className="max-w-sm text-sm text-muted-foreground">
            Your account ({user.role.toLowerCase()}) does not have permission to open this portal.
          </p>
        </div>
        <Link
          to={loginPath}
          onClick={() => useAuthStore.getState().logout()}
          className={buttonVariants({})}
        >
          Sign in with a different account
        </Link>
      </div>
    );
  }

  return <>{children}</>;
}

/** Re-hydrates the current staff profile from the backend on first mount. */
export function AuthBootstrap() {
  const { token, refresh } = useAuthStore();
  useEffect(() => {
    if (token) void refresh();
  }, [token, refresh]);
  return null;
}
