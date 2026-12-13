import { Link } from 'react-router';
import { PageHeader } from '../components/PageHeader';
import styles from './Page.module.css';

export function NotFoundPage() {
  return (
    <>
      <PageHeader title="Nothing playing here" />
      <div className={styles.body}>
        <p>
          This page does not exist. <Link to="/">Back to the main page</Link>
        </p>
      </div>
    </>
  );
}
