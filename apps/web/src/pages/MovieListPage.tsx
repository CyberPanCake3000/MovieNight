import { PageHeader } from '../components/PageHeader';
import { Placeholder } from '../components/Placeholder';
import styles from './Page.module.css';

export function MovieListPage() {
  return (
    <>
      <PageHeader
        title="Movie list"
        intro="Everything you want to watch, alone or together, in one place."
      />
      <div className={styles.body}>
        <Placeholder>Your lists, one tab per circle, will live here.</Placeholder>
      </div>
    </>
  );
}
