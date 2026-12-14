import { Link } from 'react-router';
import { Logo } from '../components/Logo';
import { Placeholder } from '../components/Placeholder';
import styles from './HomePage.module.css';

const FEED_SECTIONS = [
  {
    id: 'list',
    title: 'Fresh in your lists',
    to: '/list',
    linkLabel: 'Open movie list',
    placeholder: 'Movies recently added by you and your friends will appear here.',
  },
  {
    id: 'circles',
    title: 'From your circles',
    to: '/circles',
    linkLabel: 'See your circles',
    placeholder: 'Movies your friends loved and shared with you will appear here.',
  },
] as const;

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
          <Placeholder>Pick for me: choose who you are with, the mood and the time.</Placeholder>
        </section>
        {FEED_SECTIONS.map((section) => (
          <section
            key={section.id}
            className={styles.section}
            aria-labelledby={`feed-${section.id}`}
          >
            <div className={styles.sectionHeader}>
              <h2 id={`feed-${section.id}`}>{section.title}</h2>
              <Link to={section.to} className={styles.more}>
                {section.linkLabel} <span aria-hidden="true">→</span>
              </Link>
            </div>
            <Placeholder>{section.placeholder}</Placeholder>
          </section>
        ))}
      </div>
    </>
  );
}
