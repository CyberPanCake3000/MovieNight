import { useState } from 'react';
import { useSearchParams } from 'react-router';
import { useCircles } from '../api/circles';
import { useWatchlist, type WatchItem } from '../api/watchlist';
import { CircleTabs } from '../components/CircleTabs';
import { MovieCard } from '../components/MovieCard';
import { MovieQuickView } from '../components/MovieQuickView';
import { PageHeader } from '../components/PageHeader';
import styles from './MovieListPage.module.css';

function WatchItemCard({ item, onQuickView }: { item: WatchItem; onQuickView: () => void }) {
  return (
    <MovieCard
      title={item.movie.title}
      releaseYear={item.movie.releaseYear}
      genres={item.movie.genres}
      posterPath={item.movie.posterPath}
      onQuickView={onQuickView}
    >
      {item.tags.length > 0 && (
        <ul className={styles.tags} aria-label="Tags">
          {item.tags.map((tag) => (
            <li key={tag.id}>{tag.label}</li>
          ))}
        </ul>
      )}
      {item.addedBy && <p className={styles.addedBy}>Added by {item.addedBy.name}</p>}
    </MovieCard>
  );
}

function ItemSection({
  title,
  emptyText,
  items,
  onQuickView,
}: {
  title: string;
  emptyText: string;
  items: WatchItem[];
  onQuickView: (tmdbId: number) => void;
}) {
  const headingId = `section-${title.toLowerCase().replace(/\s+/g, '-')}`;
  return (
    <section aria-labelledby={headingId} className={styles.section}>
      <h2 id={headingId} className={styles.sectionTitle}>
        {title} <span className={styles.count}>{items.length}</span>
      </h2>
      {items.length === 0 ? (
        <p className={styles.empty}>{emptyText}</p>
      ) : (
        <ul className={styles.grid}>
          {items.map((item) => (
            <li key={item.id}>
              <WatchItemCard
                item={item}
                onQuickView={() => {
                  onQuickView(item.movie.tmdbId);
                }}
              />
            </li>
          ))}
        </ul>
      )}
    </section>
  );
}

function CircleWatchlist({ circleId }: { circleId: string }) {
  const { data: items, isPending, isError } = useWatchlist(circleId);
  const [openMovieId, setOpenMovieId] = useState<number | null>(null);

  if (isPending) return <p role="status">Loading the list…</p>;
  if (isError) return <p role="alert">We couldn’t load this list. Please try again.</p>;

  return (
    <>
      <ItemSection
        title="To watch"
        emptyText="Nothing here yet. Add a movie you want to see."
        items={items.filter((item) => item.status === 'to_watch')}
        onQuickView={setOpenMovieId}
      />
      <ItemSection
        title="Watched"
        emptyText="No watched movies yet."
        items={items.filter((item) => item.status === 'watched')}
        onQuickView={setOpenMovieId}
      />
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
            <div className={styles.panel}>
              <CircleWatchlist key={active.id} circleId={active.id} />
            </div>
          </>
        )}
      </div>
    </>
  );
}
