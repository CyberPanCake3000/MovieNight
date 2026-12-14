import { Logo } from '../components/Logo';
import { HomeFeed } from '../components/HomeFeed';
import { TonightPicker } from '../components/TonightPicker';
import styles from './HomePage.module.css';

export function HomePage() {
  return (
    <>
      <title>Movie Night</title>
      <section className={styles.hero} aria-labelledby="home-title">
        <h1 id="home-title" className="visually-hidden">
          Movie Night
        </h1>
        <Logo />
        <p className={styles.tagline}>Stop scrolling, start watching.</p>
      </section>

      <div className={styles.feed}>
        <section className={styles.section} aria-labelledby="feed-tonight">
          <div className={styles.sectionHeader}>
            <h2 id="feed-tonight">Tonight</h2>
          </div>
          <TonightPicker />
        </section>
        <HomeFeed />
      </div>
    </>
  );
}
