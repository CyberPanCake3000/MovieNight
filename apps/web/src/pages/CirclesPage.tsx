import { PageHeader } from '../components/PageHeader';
import { Placeholder } from '../components/Placeholder';
import styles from './Page.module.css';

export function CirclesPage() {
  return (
    <>
      <PageHeader
        title="Your circles"
        intro="Your partner, colleagues, old friends: the people you watch and share movies with."
      />
      <div className={styles.body}>
        <Placeholder>Your circles and what they recommend will live here.</Placeholder>
      </div>
    </>
  );
}
