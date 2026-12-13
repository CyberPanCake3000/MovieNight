import type { ReactNode } from 'react';
import { posterUrl } from '../lib/posters';
import styles from './MovieCard.module.css';

interface MovieCardProps {
  title: string;
  releaseYear: number | null;
  genres: string[];
  posterPath: string | null;
  headingLevel?: 'h2' | 'h3';
  aside?: ReactNode;
  onQuickView?: () => void;
  children?: ReactNode;
}

export function MovieCard({
  title,
  releaseYear,
  genres,
  posterPath,
  headingLevel: Heading = 'h3',
  aside,
  onQuickView,
  children,
}: MovieCardProps) {
  const src = posterUrl(posterPath);
  const meta = [releaseYear, genres.slice(0, 2).join(', ')].filter(Boolean).join(' · ');

  return (
    <article className={styles.card}>
      <div className={styles.poster}>
        {src ? (
          <img src={src} alt="" loading="lazy" />
        ) : (
          <span className={styles.noPoster} aria-hidden="true">
            {title.charAt(0)}
          </span>
        )}
        {onQuickView && (
          <button
            type="button"
            className={styles.quickView}
            aria-label={`Quick view: ${title}`}
            onClick={onQuickView}
          >
            <svg viewBox="0 0 24 24" width="22" height="22" aria-hidden="true">
              <path
                d="M2 12s3.6-7 10-7 10 7 10 7-3.6 7-10 7S2 12 2 12Z"
                fill="none"
                stroke="currentColor"
                strokeWidth="2"
                strokeLinejoin="round"
              />
              <circle cx="12" cy="12" r="3" fill="currentColor" />
            </svg>
          </button>
        )}
      </div>
      <div className={styles.titleRow}>
        <Heading className={styles.title}>{title}</Heading>
        {aside}
      </div>
      {meta && <p className={styles.meta}>{meta}</p>}
      {children}
    </article>
  );
}
