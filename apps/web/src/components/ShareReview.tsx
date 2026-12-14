import { useState } from 'react';
import { useCircles } from '../api/circles';
import { useMyReview, useSaveReview, type MyReview } from '../api/reviews';
import { Button } from './Button';
import styles from './ShareReview.module.css';

const COMMENT_MAX = 280;
const RATING_WORDS = ['', 'Not for me', 'It was okay', 'Good', 'Really good', 'Loved it'];

interface ShareReviewProps {
  tmdbId: number;
  title: string;
  circleId: string;
  titleId: string;
  onDone: (message: string) => void;
}

function ReviewForm({
  existing,
  title,
  tmdbId,
  circleId,
  titleId,
  onDone,
}: ShareReviewProps & { existing: MyReview | null }) {
  const { data: circles = [] } = useCircles();
  const shared = circles.filter((circle) => circle.kind === 'shared');
  const [rating, setRating] = useState(existing?.rating ?? 0);
  const [comment, setComment] = useState(existing?.comment ?? '');
  const [circleIds, setCircleIds] = useState<string[]>(
    existing?.circleIds ?? (shared.some((circle) => circle.id === circleId) ? [circleId] : []),
  );
  const [missingRating, setMissingRating] = useState(false);
  const save = useSaveReview(tmdbId);

  const sharing = circleIds.length > 0;

  return (
    <form
      className={styles.form}
      noValidate
      onSubmit={(event) => {
        event.preventDefault();
        if (rating === 0) {
          setMissingRating(true);
          return;
        }
        save.mutate(
          { rating, comment: comment.trim() || null, circleIds },
          {
            onSuccess: () => {
              const names = shared
                .filter((circle) => circleIds.includes(circle.id))
                .map((circle) => circle.name);
              onDone(
                names.length > 0
                  ? `${title} shared with ${names.join(', ')}.`
                  : `Your rating for ${title} is saved.`,
              );
            },
          },
        );
      }}
    >
      <header>
        <h2 id={titleId} className={styles.title}>
          {existing ? 'Your review' : 'Rate and share'}
        </h2>
        <p className={styles.movie}>{title}</p>
      </header>

      <fieldset
        className={styles.stars}
        aria-describedby={missingRating ? 'rating-error' : undefined}
      >
        <legend className={styles.legend}>Your rating</legend>
        <div className={styles.starRow}>
          {[1, 2, 3, 4, 5].map((value) => (
            <label key={value} className={value <= rating ? styles.starOn : styles.star}>
              <input
                type="radio"
                name="rating"
                value={value}
                checked={rating === value}
                data-autofocus={value === (rating || 1) ? true : undefined}
                onChange={() => {
                  setRating(value);
                  setMissingRating(false);
                }}
              />
              <span aria-hidden="true">★</span>
              <span className="visually-hidden">{`${String(value)} out of 5`}</span>
            </label>
          ))}
          <span className={styles.ratingWord} aria-hidden="true">
            {RATING_WORDS[rating]}
          </span>
        </div>
        {missingRating && (
          <p id="rating-error" className={styles.error}>
            Pick from 1 to 5 stars.
          </p>
        )}
      </fieldset>

      <div className={styles.field}>
        <label htmlFor="review-comment" className={styles.legend}>
          A few words <span className={styles.optional}>(optional)</span>
        </label>
        <textarea
          id="review-comment"
          className={styles.comment}
          rows={3}
          maxLength={COMMENT_MAX}
          value={comment}
          placeholder="What made it worth watching?"
          aria-describedby="review-comment-count"
          onChange={(event) => {
            setComment(event.target.value);
          }}
        />
        <p id="review-comment-count" className={styles.count}>
          {`${String(comment.length)} of ${String(COMMENT_MAX)} characters`}
        </p>
      </div>

      <fieldset className={styles.circles}>
        <legend className={styles.legend}>Share with</legend>
        {shared.length === 0 ? (
          <p className={styles.hint}>
            You’re not in any shared circle yet. Your rating stays with you.
          </p>
        ) : (
          <div className={styles.toggles}>
            {shared.map((circle) => {
              const on = circleIds.includes(circle.id);
              return (
                <button
                  key={circle.id}
                  type="button"
                  className={styles.toggle}
                  aria-pressed={on}
                  onClick={() => {
                    setCircleIds((current) =>
                      on ? current.filter((id) => id !== circle.id) : [...current, circle.id],
                    );
                  }}
                >
                  {circle.name}
                </button>
              );
            })}
          </div>
        )}
      </fieldset>

      {save.isError && (
        <p role="alert" className={styles.error}>
          We couldn’t save your review. Please try again.
        </p>
      )}

      <div className={styles.actions}>
        <Button type="submit" disabled={save.isPending}>
          {save.isPending ? 'Saving…' : sharing ? 'Save and share' : 'Save rating'}
        </Button>
      </div>
    </form>
  );
}

export function ShareReview(props: ShareReviewProps) {
  const { data, isPending, isError } = useMyReview(props.tmdbId);
  if (isPending) return <p role="status">Loading your review…</p>;
  if (isError) return <p role="alert">We couldn’t load your review. Please try again.</p>;
  return <ReviewForm {...props} existing={data} />;
}
