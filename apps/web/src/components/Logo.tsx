import styles from './Logo.module.css';

export function Logo({ size = 'large' }: { size?: 'large' | 'medium' }) {
  return <p className={`${styles.logo} ${styles[size]}`}>Movie Night</p>;
}
