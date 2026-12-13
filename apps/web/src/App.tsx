import { Route, Routes } from 'react-router';
import { RequireAuth } from './auth/RequireAuth';
import { AppLayout } from './components/AppLayout';
import { CirclesPage } from './pages/CirclesPage';
import { HomePage } from './pages/HomePage';
import { LoginPage } from './pages/LoginPage';
import { MovieListPage } from './pages/MovieListPage';
import { NotFoundPage } from './pages/NotFoundPage';
import { TonightPage } from './pages/TonightPage';

export function App() {
  return (
    <Routes>
      <Route path="login" element={<LoginPage />} />
      <Route
        element={
          <RequireAuth>
            <AppLayout />
          </RequireAuth>
        }
      >
        <Route index element={<HomePage />} />
        <Route path="tonight" element={<TonightPage />} />
        <Route path="list" element={<MovieListPage />} />
        <Route path="circles" element={<CirclesPage />} />
        <Route path="*" element={<NotFoundPage />} />
      </Route>
    </Routes>
  );
}
