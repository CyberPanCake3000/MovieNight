import { NavLink, Outlet, useNavigate } from 'react-router';
import { useCurrentUser, useLogout } from '../auth/hooks';
import styles from './AppLayout.module.css';
import { BackToTop } from './BackToTop';
import { Button } from './Button';

const NAV_ITEMS = [
  { to: '/', label: 'Main' },
  { to: '/tonight', label: 'Tonight' },
  { to: '/list', label: 'Movie list' },
  { to: '/circles', label: 'Your circles' },
] as const;

function UserMenu() {
  const navigate = useNavigate();
  const { data: user } = useCurrentUser();
  const logoutMutation = useLogout();

  if (!user) return null;

  return (
    <div className={styles.user}>
      <span
        className={styles.avatar}
        style={{ backgroundColor: user.avatarColor }}
        aria-hidden="true"
      >
        {user.name.charAt(0)}
      </span>
      <span className={styles.userName}>{user.name}</span>
      <Button
        variant="secondary"
        className={styles.compactButton}
        disabled={logoutMutation.isPending}
        onClick={() => {
          void logoutMutation
            .mutateAsync()
            .catch(() => undefined)
            .finally(() => void navigate('/', { replace: true }));
        }}
      >
        Log out
      </Button>
    </div>
  );
}

function PrimaryNav() {
  return (
    <nav aria-label="Primary">
      <ul className={styles.navList}>
        {NAV_ITEMS.map((item) => (
          <li key={item.to}>
            <NavLink to={item.to} end>
              {item.label}
            </NavLink>
          </li>
        ))}
      </ul>
    </nav>
  );
}

export function AppLayout() {
  const { data: user, isPending } = useCurrentUser();

  return (
    <div className={styles.page}>
      <a className={styles.skipLink} href="#main">
        Skip to content
      </a>
      {!isPending && user && (
        <header>
          <div className={styles.bar}>
            <PrimaryNav />
            <UserMenu />
          </div>
        </header>
      )}
      <main id="main" className={styles.main}>
        <Outlet />
      </main>
      <BackToTop />
    </div>
  );
}
