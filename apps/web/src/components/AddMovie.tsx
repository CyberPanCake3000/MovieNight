import { useId, useState, type KeyboardEvent } from 'react';
import { isApiError } from '../api/client';
import { useMovieSearch, type MovieSearchResult } from '../api/movies';
import { useAddToWatchlist, useCircleTags } from '../api/watchlist';
import { posterUrl } from '../lib/posters';
import { useDebouncedValue } from '../lib/useDebouncedValue';
import { Button } from './Button';
import styles from './AddMovie.module.css';

interface AddMovieProps {
  circleId: string;
  circleName: string;
  existingTmdbIds: Set<number>;
  onAdded: (title: string) => void;
}

function Thumb({ movie, size }: { movie: MovieSearchResult; size: 'small' | 'large' }) {
  const src = posterUrl(movie.posterPath);
  return (
    <span className={size === 'small' ? styles.thumbSmall : styles.thumbLarge}>
      {src ? <img src={src} alt="" /> : <span aria-hidden="true">{movie.title.charAt(0)}</span>}
    </span>
  );
}

function Rating({ value }: { value: number }) {
  return (
    <p className={styles.rating}>
      <span aria-hidden="true">★</span> {value.toFixed(1)}
      <span className={styles.ratingScale}> / 10 on TMDB</span>
    </p>
  );
}

function metaLine(movie: MovieSearchResult): string {
  return [movie.releaseYear, movie.genres.slice(0, 2).join(', ')].filter(Boolean).join(' · ');
}

function Draft({
  circleId,
  movie,
  onCancel,
  onAdded,
}: {
  circleId: string;
  movie: MovieSearchResult;
  onCancel: () => void;
  onAdded: () => void;
}) {
  const { data: tags = [] } = useCircleTags(circleId);
  const add = useAddToWatchlist(circleId);
  const [selected, setSelected] = useState<string[]>([]);
  const [newTag, setNewTag] = useState('');
  const headingId = useId();

  const toggle = (label: string) => {
    setSelected((current) =>
      current.includes(label) ? current.filter((l) => l !== label) : [...current, label],
    );
  };

  const addCustomTag = () => {
    const label = newTag.trim();
    if (label && !selected.includes(label)) setSelected((current) => [...current, label]);
    setNewTag('');
  };

  const customSelected = selected.filter((label) => !tags.some((tag) => tag.label === label));

  return (
    <section className={styles.draft} aria-labelledby={headingId}>
      <div className={styles.intro}>
        <Thumb movie={movie} size="large" />
        <div className={styles.introText}>
          <h3 id={headingId} className={styles.draftTitle}>
            {movie.title}
          </h3>
          <p className={styles.meta}>{metaLine(movie)}</p>
          {movie.tmdbRating !== null && <Rating value={movie.tmdbRating} />}
          <p className={styles.overview}>{movie.overview ?? 'No description yet.'}</p>
        </div>
      </div>

      <fieldset className={styles.tagPicker}>
        <legend>Tags (optional)</legend>
        <div className={styles.tagOptions}>
          {[...tags.map((tag) => tag.label), ...customSelected].map((label) => (
            <button
              key={label}
              type="button"
              className={styles.tagToggle}
              aria-pressed={selected.includes(label)}
              onClick={() => {
                toggle(label);
              }}
            >
              {label}
            </button>
          ))}
          <form
            className={styles.newTag}
            onSubmit={(event) => {
              event.preventDefault();
              addCustomTag();
            }}
          >
            <label className="visually-hidden" htmlFor={`${headingId}-new-tag`}>
              New tag
            </label>
            <input
              id={`${headingId}-new-tag`}
              value={newTag}
              maxLength={40}
              placeholder="+ New tag"
              onChange={(event) => {
                setNewTag(event.target.value);
              }}
            />
          </form>
        </div>
      </fieldset>

      <div className={styles.actions}>
        <Button
          disabled={add.isPending}
          onClick={() => {
            add.mutate(
              { tmdbId: movie.tmdbId, tags: selected },
              {
                onSuccess: onAdded,
              },
            );
          }}
        >
          {add.isPending ? 'Adding…' : 'Add to list'}
        </Button>
        <Button variant="secondary" onClick={onCancel}>
          Cancel
        </Button>
        {add.isError && (
          <p role="alert" className={styles.error}>
            {isApiError(add.error, 409)
              ? 'This movie is already in the list.'
              : 'We couldn’t add this movie. Please try again.'}
          </p>
        )}
      </div>
    </section>
  );
}

export function AddMovie({ circleId, circleName, existingTmdbIds, onAdded }: AddMovieProps) {
  const [query, setQuery] = useState('');
  const [activeIndex, setActiveIndex] = useState(-1);
  const [picked, setPicked] = useState<MovieSearchResult | null>(null);
  const listId = useId();
  const inputId = useId();

  const debounced = useDebouncedValue(query, 300);
  const search = useMovieSearch(debounced);
  const results = (search.data ?? []).slice(0, 6);
  const showList = debounced.trim().length >= 2;

  const choose = (movie: MovieSearchResult) => {
    if (existingTmdbIds.has(movie.tmdbId)) return;
    setPicked(movie);
    setQuery('');
    setActiveIndex(-1);
  };

  const onKeyDown = (event: KeyboardEvent<HTMLInputElement>) => {
    if (event.key === 'ArrowDown') {
      event.preventDefault();
      setActiveIndex((index) => Math.min(index + 1, results.length - 1));
    } else if (event.key === 'ArrowUp') {
      event.preventDefault();
      setActiveIndex((index) => Math.max(index - 1, 0));
    } else if (event.key === 'Enter') {
      const movie = results[activeIndex];
      if (showList && movie) {
        event.preventDefault();
        choose(movie);
      }
    }
  };

  if (picked) {
    return (
      <Draft
        circleId={circleId}
        movie={picked}
        onCancel={() => {
          setPicked(null);
        }}
        onAdded={() => {
          onAdded(picked.title);
          setPicked(null);
        }}
      />
    );
  }

  const optionId = (index: number) => `${listId}-option-${String(index)}`;

  return (
    <div className={styles.search}>
      <label htmlFor={inputId} className="visually-hidden">
        Search movies to add to {circleName}
      </label>
      <div className={styles.field}>
        <svg
          className={styles.searchIcon}
          viewBox="0 0 24 24"
          width="22"
          height="22"
          aria-hidden="true"
        >
          <circle cx="11" cy="11" r="6.5" fill="none" stroke="currentColor" strokeWidth="2.5" />
          <path d="M16 16l4.5 4.5" stroke="currentColor" strokeWidth="2.5" strokeLinecap="round" />
        </svg>
        <input
          id={inputId}
          autoFocus
          type="text"
          role="combobox"
          data-autofocus
          autoComplete="off"
          aria-autocomplete="list"
          aria-expanded={showList}
          aria-controls={listId}
          aria-activedescendant={showList && activeIndex >= 0 ? optionId(activeIndex) : undefined}
          placeholder="Search by title…"
          value={query}
          onChange={(event) => {
            setQuery(event.target.value);
            setActiveIndex(-1);
          }}
          onKeyDown={onKeyDown}
        />
      </div>
      {showList && (
        <div className={styles.popover}>
          {search.isPending ? (
            <p className={styles.hint} role="status">
              Searching…
            </p>
          ) : search.isError ? (
            <p className={styles.hint} role="alert">
              Search is unavailable right now.
            </p>
          ) : results.length === 0 ? (
            <p className={styles.hint} role="status">
              No movies found for “{debounced.trim()}”.
            </p>
          ) : null}
          <ul id={listId} role="listbox" aria-label="Search results" className={styles.results}>
            {results.map((movie, index) => {
              const inList = existingTmdbIds.has(movie.tmdbId);
              return (
                <li
                  key={movie.tmdbId}
                  id={optionId(index)}
                  role="option"
                  aria-selected={index === activeIndex}
                  aria-disabled={inList}
                  className={styles.result}
                  onMouseDown={(event) => {
                    event.preventDefault();
                  }}
                  onMouseEnter={() => {
                    setActiveIndex(index);
                  }}
                  onClick={() => {
                    choose(movie);
                  }}
                >
                  <Thumb movie={movie} size="small" />
                  <span className={styles.resultText}>
                    <span className={styles.resultTitle}>{movie.title}</span>
                    <span className={styles.meta}>
                      {metaLine(movie)}
                      {movie.tmdbRating !== null && movie.tmdbRating > 0 && (
                        <> · ★ {movie.tmdbRating.toFixed(1)}</>
                      )}
                    </span>
                  </span>
                  {inList && <span className={styles.inList}>Already in this list</span>}
                </li>
              );
            })}
          </ul>
        </div>
      )}
    </div>
  );
}
