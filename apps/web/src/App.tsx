import { Route, Routes } from 'react-router';
import { useCurrentUser } from './auth/hooks';
import { RequireAuth, SessionStatus } from './auth/RequireAuth';
import { AppLayout } from './components/AppLayout';
import { CirclesPage } from './pages/CirclesPage';
import { HomePage } from './pages/HomePage';
import { LandingPage } from './pages/LandingPage';
import { LoginPage } from './pages/LoginPage';
import { MovieListPage } from './pages/MovieListPage';
import { NotFoundPage } from './pages/NotFoundPage';
import { TonightPage } from './pages/TonightPage';

function HomeOrLanding() {
  const { data: user, isPending, isError } = useCurrentUser();
  if (isPending || isError) return <SessionStatus isError={isError} />;
  return user ? <HomePage /> : <LandingPage />;
}

export function App() {
  return (
    <Routes>
      <Route path="login" element={<LoginPage />} />
      <Route element={<AppLayout />}>
        <Route index element={<HomeOrLanding />} />
        <Route element={<RequireAuth />}>
          <Route path="tonight" element={<TonightPage />} />
          <Route path="list" element={<MovieListPage />} />
          <Route path="circles" element={<CirclesPage />} />
          <Route path="*" element={<NotFoundPage />} />
        </Route>
      </Route>
    </Routes>
  );
}
