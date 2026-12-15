import { useEffect, useRef, type ReactNode, type SubmitEvent } from 'react';
import { Link, useLocation } from 'react-router';
import styles from './AuthCard.module.css';
import tabStyles from './CircleTabs.module.css';
import { Logo } from './Logo';

const TABS = [
  { to: '/login', label: 'Log in', detail: 'I have an account' },
  { to: '/signup', label: 'Sign up', detail: 'I’m new here' },
] as const;

interface AuthCardProps {
  title: string;
  intro: string;
  from: string;
  error: string | null;
  action: ReactNode;
  children: ReactNode;
  onSubmit: (event: SubmitEvent<HTMLFormElement>) => void;
}

export function AuthCard({ title, intro, from, error, action, children, onSubmit }: AuthCardProps) {
  const location = useLocation();
  const switched = (location.state as { switched?: boolean } | null)?.switched === true;
  const titleRef = useRef<HTMLHeadingElement>(null);

  useEffect(() => {
    if (switched) titleRef.current?.focus();
  }, [switched]);

  return (
    <div className={styles.page}>
      <Link to="/" className={styles.home} aria-label="Movie Night, back to the main page">
        <Logo size="medium" />
      </Link>
      <div className={styles.panel}>
        <nav aria-label="Log in or sign up">
          <ul className={tabStyles.list}>
            {TABS.map((tab) => {
              const active = tab.to === location.pathname;
              return (
                <li key={tab.to}>
                  <Link
                    to={tab.to}
                    replace
                    state={{ from, switched: true }}
                    className={active ? `${tabStyles.tab} ${tabStyles.active}` : tabStyles.tab}
                    aria-current={active ? 'page' : undefined}
                  >
                    <span className={tabStyles.name}>{tab.label}</span>
                    <span className={tabStyles.members}>{tab.detail}</span>
                  </Link>
                </li>
              );
            })}
          </ul>
        </nav>
        <main className={styles.card}>
          <title>{`${title} · Movie Night`}</title>
          <h1 ref={titleRef} className={styles.title} tabIndex={-1}>
            {title}
          </h1>
          <p className={styles.intro}>{intro}</p>
          <form className={styles.form} onSubmit={onSubmit} noValidate>
            {children}
            {error && (
              <p role="alert" className={styles.alert}>
                {error}
              </p>
            )}
            {action}
          </form>
        </main>
      </div>
    </div>
  );
}
