import { Navigate, Outlet, useLocation } from 'react-router';
import { useCurrentUser } from './hooks';

export function SessionStatus({ isError }: { isError: boolean }) {
  return isError ? (
    <p role="alert" className="page-status">
      Movie Night can’t reach the server right now. Please try again in a moment.
    </p>
  ) : (
    <p role="status" className="page-status">
      Loading…
    </p>
  );
}

export function RequireAuth() {
  const location = useLocation();
  const { data: user, isPending, isError } = useCurrentUser();

  if (isPending || isError) return <SessionStatus isError={isError} />;
  if (!user) return <Navigate to="/login" replace state={{ from: location.pathname }} />;
  return <Outlet />;
}
