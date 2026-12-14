import type { ReactNode } from 'react';
import type { SharedReview } from '../api/feed';
import { formatShortDate } from '../lib/dates';
import { PosterButton } from './PosterButton';
import styles from './ReviewCard.module.css';

export function ReviewList({ children }: { children: ReactNode }) {
  return <ul className={styles.reviews}>{children}</ul>;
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

export function ReviewCard({
  review,
  onQuickView,
}: {
  review: SharedReview;
  onQuickView: () => void;
}) {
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
            <strong>{author.name}</strong>
            {review.circles ? (
              <> shared with {review.circles.map((circle) => circle.name).join(', ')}</>
            ) : null}
            <span className={styles.date}> · {formatShortDate(review.sharedAt)}</span>
          </span>
        </p>
      </div>
    </li>
  );
}
