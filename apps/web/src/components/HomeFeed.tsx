import { useState, type ReactNode } from 'react';
import { Link } from 'react-router';
import { useFeed, type FreshItem } from '../api/feed';
import { MovieQuickView } from './MovieQuickView';
import { Placeholder } from './Placeholder';
import { PosterButton } from './PosterButton';
import { ReviewCard, ReviewList } from './ReviewCard';
import styles from './HomeFeed.module.css';

function FreshTile({ item, onQuickView }: { item: FreshItem; onQuickView: () => void }) {
  return (
    <li className={styles.tile}>
      <PosterButton
        title={item.movie.title}
        posterPath={item.movie.posterPath}
        onClick={onQuickView}
      />
      <h3 className={styles.tileTitle}>{item.movie.title}</h3>
      <p className={styles.tileMeta}>
        {item.addedBy ? `${item.addedBy.name} · ` : ''}
        {item.circleName}
      </p>
    </li>
  );
}

function Section({
  id,
  title,
  to,
  linkLabel,
  children,
}: {
  id: string;
  title: string;
  to: string;
  linkLabel: string;
  children: ReactNode;
}) {
  return (
    <section className={styles.section} aria-labelledby={`feed-${id}`}>
      <div className={styles.sectionHeader}>
        <h2 id={`feed-${id}`}>{title}</h2>
        <Link to={to} className={styles.more}>
          {linkLabel} <span aria-hidden="true">→</span>
        </Link>
      </div>
      {children}
    </section>
  );
}

export function HomeFeed() {
  const { data, isPending, isError } = useFeed();
  const [quickViewId, setQuickViewId] = useState<number | null>(null);

  const status = isPending ? (
    <p role="status">Loading…</p>
  ) : isError ? (
    <p role="alert">We couldn’t load this right now. Please try again later.</p>
  ) : null;

  return (
    <>
      <Section id="list" title="Fresh in your lists" to="/list" linkLabel="Open movie list">
        {status ??
          (data?.fresh.length ? (
            <ul className={styles.tiles}>
              {data.fresh.map((item) => (
                <FreshTile
                  key={item.id}
                  item={item}
                  onQuickView={() => {
                    setQuickViewId(item.movie.tmdbId);
                  }}
                />
              ))}
            </ul>
          ) : (
            <Placeholder>Nothing new to watch. Add a movie to one of your lists.</Placeholder>
          ))}
      </Section>
      <Section id="circles" title="From your circles" to="/circles" linkLabel="See your circles">
        {status ??
          (data?.shared.length ? (
            <ReviewList>
              {data.shared.map((review) => (
                <ReviewCard
                  key={review.id}
                  review={review}
                  onQuickView={() => {
                    setQuickViewId(review.movie.tmdbId);
                  }}
                />
              ))}
            </ReviewList>
          ) : (
            <Placeholder>
              When friends share a movie they loved with your circles, it shows up here.
            </Placeholder>
          ))}
      </Section>
      <MovieQuickView
        tmdbId={quickViewId}
        onClose={() => {
          setQuickViewId(null);
        }}
      />
    </>
  );
}
