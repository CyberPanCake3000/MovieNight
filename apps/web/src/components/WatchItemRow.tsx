import type { WatchItem } from '../api/watchlist';
import { formatShortDate } from '../lib/dates';
import { posterUrl } from '../lib/posters';
import styles from './WatchItemRow.module.css';

interface WatchItemRowProps {
  item: WatchItem;
  onToggleWatched: (watched: boolean) => void;
  onQuickView: () => void;
  onEditTags: () => void;
  onShare: () => void;
  onRemove: () => void;
}

function EyeIcon() {
  return (
    <svg viewBox="0 0 24 24" width="20" height="20" aria-hidden="true">
      <path
        d="M2 12s3.6-7 10-7 10 7 10 7-3.6 7-10 7S2 12 2 12Z"
        fill="none"
        stroke="currentColor"
        strokeWidth="2"
        strokeLinejoin="round"
      />
      <circle cx="12" cy="12" r="3" fill="currentColor" />
    </svg>
  );
}

function TrashIcon() {
  return (
    <svg viewBox="0 0 24 24" width="18" height="18" aria-hidden="true">
      <path
        d="M4 7h16M10 11v6M14 11v6M6 7l1 13h10l1-13M9 7V4h6v3"
        fill="none"
        stroke="currentColor"
        strokeWidth="2"
        strokeLinecap="round"
        strokeLinejoin="round"
      />
    </svg>
  );
}

function PencilIcon() {
  return (
    <svg viewBox="0 0 24 24" width="14" height="14" aria-hidden="true">
      <path
        d="M4 20h4L19 9l-4-4L4 16v4ZM13.5 6.5l4 4"
        fill="none"
        stroke="currentColor"
        strokeWidth="2"
        strokeLinejoin="round"
      />
    </svg>
  );
}

export function WatchItemRow({
  item,
  onToggleWatched,
  onQuickView,
  onEditTags,
  onShare,
  onRemove,
}: WatchItemRowProps) {
  const { movie } = item;
  const watched = item.status === 'watched';
  const hasTags = item.tags.length > 0;
  const rated = typeof item.myRating === 'number';
  const src = posterUrl(movie.posterPath, 'w342');
  const meta = [movie.releaseYear, movie.genres.slice(0, 2).join(', ')].filter(Boolean).join(' · ');

  return (
    <article className={watched ? `${styles.row} ${styles.watched}` : styles.row}>
      <button
        type="button"
        className={styles.thumb}
        aria-label={`Quick view: ${movie.title}`}
        onClick={onQuickView}
      >
        {src ? (
          <img src={src} alt="" loading="lazy" />
        ) : (
          <span className={styles.initial} aria-hidden="true">
            {movie.title.charAt(0)}
          </span>
        )}
        <span className={styles.overlay} aria-hidden="true">
          <EyeIcon />
        </span>
      </button>

      <div className={styles.main}>
        <h3 className={styles.title}>{movie.title}</h3>
        {meta && <p className={styles.meta}>{meta}</p>}
        <div className={styles.tagRow}>
          {hasTags && (
            <ul className={styles.tags} aria-label="Tags">
              {item.tags.map((tag) => (
                <li key={tag.id}>{tag.label}</li>
              ))}
            </ul>
          )}
          <button
            type="button"
            className={styles.editTags}
            aria-label={`${hasTags ? 'Edit tags' : 'Add tags'}: ${movie.title}`}
            onClick={onEditTags}
          >
            <PencilIcon />
            {hasTags ? 'Edit' : 'Add tags'}
          </button>
          {watched && (
            <button
              type="button"
              className={rated ? `${styles.editTags} ${styles.rated}` : styles.editTags}
              aria-label={
                rated
                  ? `Your review, ${String(item.myRating)} out of 5: ${movie.title}`
                  : `Rate and share: ${movie.title}`
              }
              onClick={onShare}
            >
              <span aria-hidden="true">★</span> {rated ? `${String(item.myRating)}/5` : 'Share'}
            </button>
          )}
        </div>
      </div>

      <p className={styles.added}>
        {item.addedBy ? `Added by ${item.addedBy.name}` : 'Added'}
        <br />
        <time dateTime={item.addedAt}>{formatShortDate(item.addedAt)}</time>
      </p>

      <div className={styles.status}>
        <label className={styles.check}>
          <input
            type="checkbox"
            checked={watched}
            onChange={(event) => {
              onToggleWatched(event.target.checked);
            }}
          />
          <span>
            Watched<span className="visually-hidden">: {movie.title}</span>
          </span>
        </label>
        {watched && item.watchedAt && (
          <time className={styles.watchedAt} dateTime={item.watchedAt}>
            {formatShortDate(item.watchedAt)}
          </time>
        )}
      </div>

      <button
        type="button"
        className={styles.remove}
        aria-label={`Remove: ${movie.title}`}
        title="Remove from list"
        data-remove={item.id}
        onClick={onRemove}
      >
        <TrashIcon />
      </button>
    </article>
  );
}
