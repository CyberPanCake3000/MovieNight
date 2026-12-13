import type { ReactNode } from 'react';
import { Navigate, useLocation } from 'react-router';
import { useCurrentUser } from './hooks';

export function RequireAuth({ children }: { children: ReactNode }) {
  const location = useLocation();
  const { data: user, isPending, isError } = useCurrentUser();

  if (isPending) {
    return (
      <p role="status" className="page-status">
        Loading…
      </p>
    );
  }
  if (isError) {
    return (
      <p role="alert" className="page-status">
        Movie Night can’t reach the server right now. Please try again in a moment.
      </p>
    );
  }
  if (!user) {
    return <Navigate to="/login" replace state={{ from: location.pathname }} />;
  }
  return children;
}
