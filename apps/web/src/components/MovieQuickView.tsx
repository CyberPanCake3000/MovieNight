import { useEffect, useRef } from 'react';
import { usePublicMovie } from '../api/public';
import { posterUrl } from '../lib/posters';
import { Button } from './Button';
import styles from './MovieQuickView.module.css';

function formatRuntime(minutes: number): string {
  const h = Math.floor(minutes / 60);
  const m = minutes % 60;
  return h > 0 ? `${String(h)} h ${String(m)} min` : `${String(m)} min`;
}

function pluralReviews(count: number): string {
  return count === 1 ? '1 review' : `${String(count)} reviews`;
}

interface MovieQuickViewProps {
  tmdbId: number | null;
  onClose: () => void;
}

export function MovieQuickView({ tmdbId, onClose }: MovieQuickViewProps) {
  const dialogRef = useRef<HTMLDialogElement>(null);
  const { data: movie, isPending, isError, refetch, isFetching } = usePublicMovie(tmdbId);

  useEffect(() => {
    const dialog = dialogRef.current;
    if (!dialog) return;
    if (tmdbId !== null && !dialog.open) dialog.showModal();
    if (tmdbId === null && dialog.open) dialog.close();
  }, [tmdbId]);

  const src = movie ? posterUrl(movie.posterPath, 'w500') : null;

  return (
    <dialog
      ref={dialogRef}
      className={styles.dialog}
      aria-labelledby="quick-view-title"
      onClose={onClose}
      onClick={(event) => {
        if (event.target === event.currentTarget) event.currentTarget.close();
      }}
    >
      <div className={styles.body}>
        <button
          type="button"
          className={styles.close}
          aria-label="Close"
          onClick={() => dialogRef.current?.close()}
        >
          <svg viewBox="0 0 24 24" width="20" height="20" aria-hidden="true">
            <path
              d="M6 6l12 12M18 6L6 18"
              stroke="currentColor"
              strokeWidth="2.5"
              strokeLinecap="round"
            />
          </svg>
        </button>

        {isPending ? (
          <p role="status" id="quick-view-title">
            Loading movie…
          </p>
        ) : isError ? (
          <div className={styles.problem}>
            <h2 id="quick-view-title" className={styles.problemTitle}>
              We couldn’t load this movie
            </h2>
            <p role="alert">Movie Night can’t reach the server right now.</p>
            <Button
              variant="secondary"
              disabled={isFetching}
              onClick={() => {
                void refetch();
              }}
            >
              {isFetching ? 'Trying again…' : 'Try again'}
            </Button>
          </div>
        ) : (
          <div className={styles.layout}>
            <div className={styles.poster}>
              {src ? (
                <img src={src} alt={`Poster of ${movie.title}`} />
              ) : (
                <span aria-hidden="true">{movie.title.charAt(0)}</span>
              )}
            </div>
            <div className={styles.info}>
              <h2 id="quick-view-title" className={styles.title}>
                {movie.title}
              </h2>
              {movie.genres.length > 0 && (
                <ul className={styles.genres} aria-label="Genres">
                  {movie.genres.map((genre) => (
                    <li key={genre}>{genre}</li>
                  ))}
                </ul>
              )}
              <dl className={styles.facts}>
                {movie.releaseYear !== null && (
                  <div>
                    <dt>Year</dt>
                    <dd>{movie.releaseYear}</dd>
                  </div>
                )}
                {movie.runtimeMin !== null && (
                  <div>
                    <dt>Length</dt>
                    <dd>{formatRuntime(movie.runtimeMin)}</dd>
                  </div>
                )}
                <div>
                  <dt>Movie Night rating</dt>
                  <dd>
                    {movie.community.averageRating === null
                      ? 'Not rated yet'
                      : `★ ${movie.community.averageRating.toFixed(1)} / 5 · ${pluralReviews(movie.community.reviewCount)}`}
                  </dd>
                </div>
                {movie.tmdbRating !== null && (
                  <div>
                    <dt>TMDB rating</dt>
                    <dd>{movie.tmdbRating.toFixed(1)} / 10</dd>
                  </div>
                )}
              </dl>
              <p className={styles.overview}>{movie.overview ?? 'No description yet.'}</p>
            </div>
          </div>
        )}
      </div>
    </dialog>
  );
}
