import { NavLink, Outlet, useNavigate } from 'react-router';
import { useCurrentUser, useLogout } from '../auth/hooks';
import styles from './AppLayout.module.css';
import { BackToTop } from './BackToTop';
import { Button } from './Button';

const NAV_ITEMS = [
  { to: '/', label: 'Main' },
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

function HomeIcon({ filled }: { filled: boolean }) {
  return (
    <svg viewBox="0 0 24 24" width="26" height="26" aria-hidden="true">
      <path
        d="M3.5 10.6 12 3.5l8.5 7.1V20a1 1 0 0 1-1 1h-5v-6.2h-5V21h-5a1 1 0 0 1-1-1Z"
        fill={filled ? 'currentColor' : 'none'}
        stroke="currentColor"
        strokeWidth="2"
        strokeLinejoin="round"
      />
    </svg>
  );
}

function PrimaryNav() {
  return (
    <nav aria-label="Primary">
      <ul className={styles.navList}>
        {NAV_ITEMS.map((item) => (
          <li key={item.to}>
            {item.to === '/' ? (
              <NavLink to="/" end className={styles.home ?? ''}>
                {({ isActive }) => (
                  <>
                    <HomeIcon filled={isActive} />
                    <span className="visually-hidden">{item.label}</span>
                  </>
                )}
              </NavLink>
            ) : (
              <NavLink to={item.to} end>
                {item.label}
              </NavLink>
            )}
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
