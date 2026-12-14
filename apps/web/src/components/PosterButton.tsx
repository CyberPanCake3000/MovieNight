import { posterUrl } from '../lib/posters';
import styles from './PosterButton.module.css';

export function PosterButton({
  title,
  posterPath,
  onClick,
  className,
}: {
  title: string;
  posterPath: string | null;
  onClick: () => void;
  className?: string | undefined;
}) {
  const src = posterUrl(posterPath);
  return (
    <button
      type="button"
      className={className ? `${styles.poster} ${className}` : styles.poster}
      aria-label={`Quick view: ${title}`}
      onClick={onClick}
    >
      {src ? (
        <img src={src} alt="" loading="lazy" />
      ) : (
        <span className={styles.initial} aria-hidden="true">
          {title.charAt(0)}
        </span>
      )}
      <span className={styles.overlay} aria-hidden="true">
        <svg viewBox="0 0 24 24" width="28" height="28">
          <path
            d="M2 12s3.6-7 10-7 10 7 10 7-3.6 7-10 7S2 12 2 12Z"
            fill="none"
            stroke="currentColor"
            strokeWidth="2"
            strokeLinejoin="round"
          />
          <circle cx="12" cy="12" r="3" fill="currentColor" />
        </svg>
      </span>
    </button>
  );
}
