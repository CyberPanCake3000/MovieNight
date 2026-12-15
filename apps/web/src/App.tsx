import { Navigate, Route, Routes } from 'react-router';
import { useCurrentUser } from './auth/hooks';
import { RequireAuth, SessionStatus } from './auth/RequireAuth';
import { AppLayout } from './components/AppLayout';
import { CirclePage } from './pages/CirclePage';
import { CirclesPage } from './pages/CirclesPage';
import { HomePage } from './pages/HomePage';
import { LandingPage } from './pages/LandingPage';
import { LoginPage } from './pages/LoginPage';
import { MovieListPage } from './pages/MovieListPage';
import { NotFoundPage } from './pages/NotFoundPage';
import { SignupPage } from './pages/SignupPage';

function HomeOrLanding() {
  const { data: user, isPending, isError } = useCurrentUser();
  if (isPending || isError) return <SessionStatus isError={isError} />;
  return user ? <HomePage /> : <LandingPage />;
}

export function App() {
  return (
    <Routes>
      <Route path="login" element={<LoginPage />} />
      <Route path="signup" element={<SignupPage />} />
      <Route element={<AppLayout />}>
        <Route index element={<HomeOrLanding />} />
        <Route element={<RequireAuth />}>
          <Route path="tonight" element={<Navigate to="/" replace />} />
          <Route path="list" element={<MovieListPage />} />
          <Route path="circles" element={<CirclesPage />} />
          <Route path="circles/:circleId" element={<CirclePage />} />
          <Route path="*" element={<NotFoundPage />} />
        </Route>
      </Route>
    </Routes>
  );
}
