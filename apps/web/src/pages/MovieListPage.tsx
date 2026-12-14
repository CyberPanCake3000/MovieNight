import { useState } from 'react';
import { useSearchParams } from 'react-router';
import { useCircles } from '../api/circles';
import {
  useSetWatched,
  useWatchlist,
  type WatchItem,
  type WatchlistFilters,
} from '../api/watchlist';
import { AddMovie } from '../components/AddMovie';
import { Button } from '../components/Button';
import { CircleTabs } from '../components/CircleTabs';
import { EditTags } from '../components/EditTags';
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

function CircleWatchlist({ circleId, circleName }: { circleId: string; circleName: string }) {
  const [searchParams, setSearchParams] = useSearchParams();
  const status = readStatus(searchParams.get('status'));
  const addedBy = searchParams.get('by') ?? '';
  const sort = readSort(searchParams.get('sort'));
  const filters: WatchlistFilters = { status, addedBy, sort };

  const {
    data,
    isPending,
    isError,
    fetchNextPage,
    hasNextPage,
    isFetchingNextPage,
    isPlaceholderData,
  } = useWatchlist(circleId, filters);
  const setWatched = useSetWatched(circleId);
  const [openMovieId, setOpenMovieId] = useState<number | null>(null);
  const [announcement, setAnnouncement] = useState('');
  const [adding, setAdding] = useState(false);
  const [editingItem, setEditingItem] = useState<WatchItem | null>(null);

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

  const firstPage = data.pages[0];
  const summary = firstPage?.summary ?? { total: 0, watched: 0, addedBy: [] };
  const matching = firstPage?.matching ?? 0;
  const items = data.pages.flatMap((page) => page.items);
  const filtered = status !== 'all' || addedBy !== '';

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

  if (summary.total === 0) {
    return (
      <div className={styles.emptyState}>
        <p className={styles.empty}>Nothing here yet. Add a movie you want to see.</p>
        {addButton}
        {addDialog}
      </div>
    );
  }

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
            {summary.addedBy.map((person) => (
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
            {filtered
              ? `${String(matching)} of ${String(summary.total)} match`
              : `${String(summary.total)} movies · ${String(summary.watched)} watched`}
          </p>
          {addButton}
        </div>
      </div>

      {items.length === 0 ? (
        <div className={styles.noMatch}>
          <p>No movies match these filters.</p>
          <Button variant="secondary" onClick={clearFilters}>
            Clear filters
          </Button>
        </div>
      ) : (
        <>
          <ul className={styles.list} aria-busy={isPlaceholderData}>
            {items.map((item) => (
              <li key={item.id}>
                <WatchItemRow
                  item={item}
                  onToggleWatched={(watched) => {
                    setWatched.mutate({ itemId: item.id, watched });
                  }}
                  onQuickView={() => {
                    setOpenMovieId(item.movie.tmdbId);
                  }}
                  onEditTags={() => {
                    setEditingItem(item);
                  }}
                />
              </li>
            ))}
          </ul>
          <div className={styles.more}>
            <p className={styles.shown}>
              Showing {items.length} of {matching}
            </p>
            {hasNextPage && (
              <Button
                variant="secondary"
                disabled={isFetchingNextPage}
                onClick={() => {
                  void fetchNextPage();
                }}
              >
                {isFetchingNextPage ? 'Loading…' : 'Show more'}
              </Button>
            )}
          </div>
        </>
      )}

      {setWatched.isError && (
        <p role="alert" className={styles.error}>
          We couldn’t save that change. Please try again.
        </p>
      )}

      {addDialog}

      <Modal
        open={editingItem !== null}
        width="small"
        labelledBy="edit-tags-title"
        onClose={() => {
          setEditingItem(null);
        }}
      >
        {editingItem && (
          <EditTags
            key={editingItem.id}
            circleId={circleId}
            item={editingItem}
            titleId="edit-tags-title"
            onDone={(message) => {
              setAnnouncement(message);
              setEditingItem(null);
            }}
            onCancel={() => {
              setEditingItem(null);
            }}
          />
        )}
      </Modal>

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
