import { PageHeader } from '../components/PageHeader';
import { Placeholder } from '../components/Placeholder';
import styles from './Page.module.css';

export function TonightPage() {
  return (
    <>
      <PageHeader
        title="Tonight"
        intro="Tell us who you're watching with, the mood and how much time you have. We'll pick three movies."
      />
      <div className={styles.body}>
        <Placeholder>The “Pick for me” form will live here.</Placeholder>
      </div>
    </>
  );
}
