import { useState } from 'react';
import { useSearchParams } from 'react-router';
import { useCircles } from '../api/circles';
import { useSetWatched, useWatchlist, type WatchItem } from '../api/watchlist';
import { AddMovie } from '../components/AddMovie';
import { Button } from '../components/Button';
import { CircleTabs } from '../components/CircleTabs';
import { Modal } from '../components/Modal';
import { MovieQuickView } from '../components/MovieQuickView';
import { PageHeader } from '../components/PageHeader';
import { WatchItemRow } from '../components/WatchItemRow';
import styles from './MovieListPage.module.css';

type StatusFilter = 'all' | 'to_watch' | 'watched';
type SortOrder = 'newest' | 'oldest';

const STATUS_OPTIONS: { value: StatusFilter; label: string }[] = [
  { value: 'all', label: 'All' },
  { value: 'to_watch', label: 'To watch' },
  { value: 'watched', label: 'Watched' },
];

function readStatus(value: string | null): StatusFilter {
  return value === 'to_watch' || value === 'watched' ? value : 'all';
}

function readSort(value: string | null): SortOrder {
  return value === 'oldest' ? 'oldest' : 'newest';
}

function adders(items: WatchItem[]): { id: string; name: string }[] {
  const byId = new Map<string, string>();
  for (const item of items) {
    if (item.addedBy) byId.set(item.addedBy.id, item.addedBy.name);
  }
  return [...byId].map(([id, name]) => ({ id, name })).sort((a, b) => a.name.localeCompare(b.name));
}

function CircleWatchlist({ circleId, circleName }: { circleId: string; circleName: string }) {
  const [searchParams, setSearchParams] = useSearchParams();
  const { data: items, isPending, isError } = useWatchlist(circleId);
  const setWatched = useSetWatched(circleId);
  const [openMovieId, setOpenMovieId] = useState<number | null>(null);
  const [announcement, setAnnouncement] = useState('');
  const [adding, setAdding] = useState(false);

  const status = readStatus(searchParams.get('status'));
  const addedBy = searchParams.get('by') ?? '';
  const sort = readSort(searchParams.get('sort'));

  const updateFilter = (name: string, value: string, defaultValue: string) => {
    setSearchParams(
      (params) => {
        if (value === defaultValue) params.delete(name);
        else params.set(name, value);
        return params;
      },
      { replace: true },
    );
  };

  const clearFilters = () => {
    setSearchParams({ circle: circleId }, { replace: true });
  };

  if (isPending) return <p role="status">Loading the list…</p>;
  if (isError) return <p role="alert">We couldn’t load this list. Please try again.</p>;

  const addButton = (
    <Button
      className={styles.addButton}
      onClick={() => {
        setAdding(true);
      }}
    >
      <span aria-hidden="true">+</span> Add a movie
    </Button>
  );

  const addDialog = (
    <>
      <Modal
        open={adding}
        width="medium"
        labelledBy="add-movie-title"
        onClose={() => {
          setAdding(false);
        }}
      >
        <div className={styles.addHeader}>
          <h2 id="add-movie-title" className={styles.addTitle}>
            Add a movie
          </h2>
          <p className={styles.addTo}>to {circleName}</p>
        </div>
        {adding && (
          <AddMovie
            circleId={circleId}
            circleName={circleName}
            existingTmdbIds={new Set(items.map((item) => item.movie.tmdbId))}
            onAdded={(title) => {
              setAnnouncement(`${title} added to the list.`);
              setAdding(false);
            }}
          />
        )}
      </Modal>
      <p className="visually-hidden" role="status">
        {announcement}
      </p>
    </>
  );

  if (items.length === 0) {
    return (
      <div className={styles.emptyState}>
        <p className={styles.empty}>Nothing here yet. Add a movie you want to see.</p>
        {addButton}
        {addDialog}
      </div>
    );
  }

  const people = adders(items);
  const visible = items
    .filter((item) => status === 'all' || item.status === status)
    .filter((item) => addedBy === '' || item.addedBy?.id === addedBy)
    .sort((a, b) => {
      const diff = Date.parse(a.addedAt) - Date.parse(b.addedAt);
      return sort === 'newest' ? -diff : diff;
    });
  const watchedCount = items.filter((item) => item.status === 'watched').length;

  return (
    <>
      <div className={styles.toolbar} role="group" aria-label="Filters">
        <fieldset className={styles.segmented}>
          <legend className="visually-hidden">Show</legend>
          {STATUS_OPTIONS.map((option) => (
            <label key={option.value}>
              <input
                type="radio"
                name="status"
                value={option.value}
                checked={status === option.value}
                onChange={() => {
                  updateFilter('status', option.value, 'all');
                }}
              />
              <span>{option.label}</span>
            </label>
          ))}
        </fieldset>

        <label className={styles.select}>
          <span>Added by</span>
          <select
            value={addedBy}
            onChange={(event) => {
              updateFilter('by', event.target.value, '');
            }}
          >
            <option value="">Anyone</option>
            {people.map((person) => (
              <option key={person.id} value={person.id}>
                {person.name}
              </option>
            ))}
          </select>
        </label>

        <label className={styles.select}>
          <span>Date added</span>
          <select
            value={sort}
            onChange={(event) => {
              updateFilter('sort', event.target.value, 'newest');
            }}
          >
            <option value="newest">Newest first</option>
            <option value="oldest">Oldest first</option>
          </select>
        </label>

        <div className={styles.toolbarEnd}>
          <p className={styles.summary} aria-live="polite">
            {visible.length === items.length
              ? `${String(items.length)} movies · ${String(watchedCount)} watched`
              : `Showing ${String(visible.length)} of ${String(items.length)}`}
          </p>
          {addButton}
        </div>
      </div>

      {visible.length === 0 ? (
        <div className={styles.noMatch}>
          <p>No movies match these filters.</p>
          <Button variant="secondary" onClick={clearFilters}>
            Clear filters
          </Button>
        </div>
      ) : (
        <ul className={styles.list}>
          {visible.map((item) => (
            <li key={item.id}>
              <WatchItemRow
                item={item}
                onToggleWatched={(watched) => {
                  setWatched.mutate({ itemId: item.id, watched });
                }}
                onQuickView={() => {
                  setOpenMovieId(item.movie.tmdbId);
                }}
              />
            </li>
          ))}
        </ul>
      )}

      {setWatched.isError && (
        <p role="alert" className={styles.error}>
          We couldn’t save that change. Please try again.
        </p>
      )}

      {addDialog}

      <MovieQuickView
        tmdbId={openMovieId}
        onClose={() => {
          setOpenMovieId(null);
        }}
      />
    </>
  );
}

export function MovieListPage() {
  const [searchParams] = useSearchParams();
  const { data: circles, isPending, isError } = useCircles();

  const requested = searchParams.get('circle');
  const active = circles?.find((circle) => circle.id === requested) ?? circles?.[0];

  return (
    <>
      <PageHeader
        title="Movie list"
        intro="Everything you want to watch, alone or together, in one place."
      />
      <div className={styles.body}>
        {isPending ? (
          <p role="status">Loading your circles…</p>
        ) : isError ? (
          <p role="alert">We couldn’t load your circles. Please try again.</p>
        ) : !active ? (
          <p>You are not in any circle yet.</p>
        ) : (
          <>
            <CircleTabs circles={circles} activeId={active.id} />
            <section className={styles.panel} aria-label={`${active.name} list`}>
              <CircleWatchlist
                key={active.id}
                circleId={active.id}
                circleName={active.kind === 'personal' ? 'your personal list' : active.name}
              />
            </section>
          </>
        )}
      </div>
    </>
  );
}
