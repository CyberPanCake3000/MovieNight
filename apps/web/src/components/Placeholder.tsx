import styles from './Placeholder.module.css';

export function Placeholder({ children }: { children: string }) {
  return <p className={styles.placeholder}>{children}</p>;
}
