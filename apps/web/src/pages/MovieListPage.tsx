import { useEffect, useRef, useState } from 'react';
import { useSearchParams } from 'react-router';
import { useCircles } from '../api/circles';
import {
  useRemoveFromWatchlist,
  useSetWatched,
  useWatchlist,
  type WatchItem,
  type WatchlistFilters,
} from '../api/watchlist';
import { AddMovie } from '../components/AddMovie';
import { Button } from '../components/Button';
import { CircleTabs } from '../components/CircleTabs';
import { EditTags } from '../components/EditTags';
import { ShareReview } from '../components/ShareReview';
import { Modal } from '../components/Modal';
import { MovieQuickView } from '../components/MovieQuickView';
import { PageHeader } from '../components/PageHeader';
import { UndoBar } from '../components/UndoBar';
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
  const [sharingItem, setSharingItem] = useState<WatchItem | null>(null);
  const remove = useRemoveFromWatchlist(circleId);
  const [removing, setRemoving] = useState<WatchItem | null>(null);
  const [removeError, setRemoveError] = useState('');
  const removingRef = useRef<WatchItem | null>(null);
  const focusAfterRender = useRef<{ id: string } | { index: number } | null>(null);

  useEffect(() => {
    removingRef.current = removing;
  }, [removing]);

  const commitRemoval = (item: WatchItem) => {
    remove.hide(item.id);
    remove.mutate(item.id, {
      onError: () => {
        setRemoveError(`We couldn’t remove ${item.movie.title}. It’s back in the list.`);
      },
    });
  };

  const { mutate: removeNow } = remove;
  useEffect(
    () => () => {
      if (removingRef.current) removeNow(removingRef.current.id);
    },
    [removeNow],
  );

  useEffect(() => {
    const target = focusAfterRender.current;
    if (!target) return;
    focusAfterRender.current = null;
    const buttons = [...document.querySelectorAll<HTMLElement>('[data-remove]')];
    const button =
      'id' in target
        ? buttons.find((candidate) => candidate.dataset.remove === target.id)
        : buttons[Math.min(target.index, buttons.length - 1)];
    button?.focus();
  });

  const startRemoval = (item: WatchItem, index: number) => {
    if (removing) commitRemoval(removing);
    setRemoveError('');
    setRemoving(item);
    focusAfterRender.current = { index };
    setAnnouncement(
      `${item.movie.title} removed from the list. Undo is available for a few seconds.`,
    );
  };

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
  const loadedSummary = firstPage?.summary ?? { total: 0, watched: 0, addedBy: [] };
  const removedHere = data.pages.some((page) =>
    page.items.some((item) => item.id === removing?.id),
  );
  const items = data.pages.flatMap((page) => page.items).filter((item) => item.id !== removing?.id);
  const hidden = removedHere && removing ? 1 : 0;
  const summary = {
    ...loadedSummary,
    total: loadedSummary.total - hidden,
    watched: loadedSummary.watched - (hidden && removing?.status === 'watched' ? 1 : 0),
  };
  const matching = (firstPage?.matching ?? 0) - hidden;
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

  const removal = (
    <>
      {removeError && (
        <p role="alert" className={styles.error}>
          {removeError}
        </p>
      )}

      {removing && (
        <UndoBar
          key={removing.id}
          message={`${removing.movie.title} removed from the list.`}
          onUndo={() => {
            focusAfterRender.current = { id: removing.id };
            setAnnouncement(`${removing.movie.title} is back in the list.`);
            setRemoving(null);
          }}
          onExpire={() => {
            commitRemoval(removing);
            setRemoving(null);
          }}
        />
      )}
    </>
  );

  if (summary.total === 0) {
    return (
      <div className={styles.emptyState}>
        <p className={styles.empty}>Nothing here yet. Add a movie you want to see.</p>
        {addButton}
        {addDialog}
        {removal}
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
            {items.map((item, index) => (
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
                  onShare={() => {
                    setSharingItem(item);
                  }}
                  onRemove={() => {
                    startRemoval(item, index);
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

      {removal}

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

      <Modal
        open={sharingItem !== null}
        width="small"
        labelledBy="share-review-title"
        onClose={() => {
          setSharingItem(null);
        }}
      >
        {sharingItem && (
          <ShareReview
            key={sharingItem.id}
            tmdbId={sharingItem.movie.tmdbId}
            title={sharingItem.movie.title}
            circleId={circleId}
            titleId="share-review-title"
            onDone={(message) => {
              setAnnouncement(message);
              setSharingItem(null);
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
