import { useState, type ReactNode } from 'react';
import { Link } from 'react-router';
import { useFeed, type FreshItem, type SharedReview } from '../api/feed';
import { formatShortDate } from '../lib/dates';
import { MovieQuickView } from './MovieQuickView';
import { Placeholder } from './Placeholder';
import { PosterButton } from './PosterButton';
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

function Stars({ rating }: { rating: number }) {
  return (
    <p className={styles.stars}>
      <span aria-hidden="true">
        {'★'.repeat(rating)}
        <span className={styles.starsOff}>{'★'.repeat(5 - rating)}</span>
      </span>
      <span className="visually-hidden">{`Rated ${String(rating)} out of 5`}</span>
    </p>
  );
}

function ReviewCard({ review, onQuickView }: { review: SharedReview; onQuickView: () => void }) {
  const { movie, author } = review;
  return (
    <li className={styles.review}>
      <PosterButton
        className={styles.reviewPoster}
        title={movie.title}
        posterPath={movie.posterPath}
        onClick={onQuickView}
      />
      <div className={styles.reviewBody}>
        <h3 className={styles.reviewTitle}>
          {movie.title}
          {movie.releaseYear && <span className={styles.year}> {movie.releaseYear}</span>}
        </h3>
        <Stars rating={review.rating} />
        {review.comment && <blockquote className={styles.quote}>{review.comment}</blockquote>}
        <p className={styles.byline}>
          <span
            className={styles.avatar}
            style={{ background: author.avatarColor }}
            aria-hidden="true"
          >
            {author.name.charAt(0)}
          </span>
          <span>
            <strong>{author.name}</strong> shared with{' '}
            {review.circles.map((circle) => circle.name).join(', ')}
            <span className={styles.date}> · {formatShortDate(review.sharedAt)}</span>
          </span>
        </p>
      </div>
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
            <ul className={styles.reviews}>
              {data.shared.map((review) => (
                <ReviewCard
                  key={review.id}
                  review={review}
                  onQuickView={() => {
                    setQuickViewId(review.movie.tmdbId);
                  }}
                />
              ))}
            </ul>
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
