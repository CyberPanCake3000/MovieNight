import { NavLink, Outlet } from 'react-router';
import styles from './AppLayout.module.css';
import { Logo } from './Logo';

const NAV_ITEMS = [
  { to: '/', label: 'Tonight' },
  { to: '/watchlist', label: 'Watchlist' },
] as const;

export function AppLayout() {
  return (
    <div className={styles.page}>
      <a className={styles.skipLink} href="#main">
        Skip to content
      </a>
      <header>
        <nav className={styles.nav} aria-label="Main">
          <ul>
            {NAV_ITEMS.map((item) => (
              <li key={item.to}>
                <NavLink to={item.to} end>
                  {item.label}
                </NavLink>
              </li>
            ))}
          </ul>
        </nav>
        <div className={styles.brand}>
          <Logo />
          <p className={styles.tagline}>Stop scrolling, start watching.</p>
        </div>
      </header>
      <main id="main" className={styles.main}>
        <Outlet />
      </main>
    </div>
  );
}
