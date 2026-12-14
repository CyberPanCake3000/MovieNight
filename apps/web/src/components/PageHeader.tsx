import type { ReactNode } from 'react';
import styles from './PageHeader.module.css';

interface PageHeaderProps {
  title: string;
  intro?: ReactNode;
}

export function PageHeader({ title, intro }: PageHeaderProps) {
  return (
    <div className={styles.header}>
      <title>{`${title} · Movie Night`}</title>
      <h1 className={styles.title} tabIndex={-1}>
        {title}
      </h1>
      {intro && <p className={styles.intro}>{intro}</p>}
    </div>
  );
}
