import { useEffect, useRef, useState } from 'react';
import { Link, useNavigate, useParams, useSearchParams } from 'react-router';
import { useCircles, type Circle } from '../api/circles';
import { useCurrentUser } from '../auth/hooks';
import { useCircleReviews } from '../api/feed';
import { Button } from '../components/Button';
import { InviteForm, LeaveConfirm } from '../components/CircleForms';
import { Modal } from '../components/Modal';
import { MovieQuickView } from '../components/MovieQuickView';
import { PageHeader } from '../components/PageHeader';
import { Placeholder } from '../components/Placeholder';
import { ReviewCard, ReviewList } from '../components/ReviewCard';
import tabStyles from '../components/CircleTabs.module.css';
import { NotFoundPage } from './NotFoundPage';
import styles from './CirclePage.module.css';

type Tab = 'reviews' | 'participants';

function plural(count: number, word: string) {
  return `${String(count)} ${word}${count === 1 ? '' : 's'}`;
}

function Reviews({ circle }: { circle: Circle }) {
  const { data, isPending, isError, hasNextPage, fetchNextPage, isFetchingNextPage } =
    useCircleReviews(circle.id);
  const [quickViewId, setQuickViewId] = useState<number | null>(null);

  if (isPending) return <p role="status">Loading reviews…</p>;
  if (isError) return <p role="alert">We couldn’t load the reviews. Please try again.</p>;

  const items = data.pages.flatMap((page) => page.items);
  const total = data.pages[0]?.total ?? 0;

  if (items.length === 0) {
    return (
      <Placeholder>
        No one has shared a movie here yet. Mark a movie as watched in the list, then use Share.
      </Placeholder>
    );
  }

  return (
    <>
      <ReviewList>
        {items.map((review) => (
          <ReviewCard
            key={review.id}
            review={review}
            onQuickView={() => {
              setQuickViewId(review.movie.tmdbId);
            }}
          />
        ))}
      </ReviewList>
      <div className={styles.more} aria-busy={isFetchingNextPage}>
        <p className={styles.muted}>{`Showing ${String(items.length)} of ${String(total)}`}</p>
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
      <MovieQuickView
        tmdbId={quickViewId}
        onClose={() => {
          setQuickViewId(null);
        }}
      />
    </>
  );
}

function Participants({
  circle,
  meId,
  onInvite,
  onLeave,
}: {
  circle: Circle;
  meId: string | undefined;
  onInvite: () => void;
  onLeave: () => void;
}) {
  return (
    <>
      <div className={styles.toolbar}>
        <p className={styles.muted}>
          {plural(circle.memberCount, 'person').replace('persons', 'people')}
        </p>
        <Button onClick={onInvite}>
          <span aria-hidden="true">+</span> Invite a friend
        </Button>
      </div>
      <ul className={styles.people} aria-label={`People in ${circle.name}`}>
        {circle.members.map((member) => (
          <li key={member.id} className={styles.person}>
            <span
              className={styles.avatar}
              style={{ background: member.avatarColor }}
              aria-hidden="true"
            >
              {member.name.charAt(0)}
            </span>
            <span className={styles.personName}>
              {member.name}
              {member.id === meId && <span className={styles.muted}> (you)</span>}
            </span>
            {member.role === 'owner' && <span className={styles.badge}>Owner</span>}
          </li>
        ))}
      </ul>
      <div className={styles.leaveRow}>
        <button type="button" className={styles.leave} onClick={onLeave}>
          Leave this circle
        </button>
      </div>
    </>
  );
}

export function CirclePage() {
  const { circleId = '' } = useParams();
  const [params, setParams] = useSearchParams();
  const tab: Tab = params.get('tab') === 'participants' ? 'participants' : 'reviews';
  const { data: circles, isPending } = useCircles();
  const { data: me } = useCurrentUser();
  const navigate = useNavigate();
  const [dialog, setDialog] = useState<'invite' | 'leave' | null>(null);
  const [announcement, setAnnouncement] = useState('');
  const panelRef = useRef<HTMLElement>(null);
  const focusPanel = useRef(false);
  const circle = circles?.find((candidate) => candidate.id === circleId);
  const { data: reviews } = useCircleReviews(circle?.kind === 'shared' ? circle.id : '');

  useEffect(() => {
    if (focusPanel.current) {
      focusPanel.current = false;
      panelRef.current?.querySelector<HTMLElement>('h2')?.focus();
    }
  });

  if (isPending) return <p role="status">Loading…</p>;
  if (circle?.kind !== 'shared') return <NotFoundPage />;

  const reviewCount = reviews?.pages[0]?.total;
  const tabs: { id: Tab; label: string; detail: string }[] = [
    {
      id: 'reviews',
      label: 'Reviews',
      detail: reviewCount === undefined ? '…' : `${String(reviewCount)} shared`,
    },
    {
      id: 'participants',
      label: 'Participants',
      detail: circle.memberCount === 1 ? '1 person' : `${String(circle.memberCount)} people`,
    },
  ];
  const toWatch = circle.movieCount - circle.watchedCount;

  return (
    <>
      <PageHeader
        title={circle.name}
        intro={
          <>
            {`${plural(toWatch, 'movie')} to watch · ${String(circle.watchedCount)} watched · `}
            <Link to={`/list?circle=${circle.id}`} className={styles.listLink}>
              Open list <span aria-hidden="true">→</span>
            </Link>
          </>
        }
      />
      <div className={styles.body}>
        <nav aria-label={`${circle.name} sections`}>
          <ul className={tabStyles.list}>
            {tabs.map((item) => {
              const active = item.id === tab;
              return (
                <li key={item.id}>
                  <Link
                    to={{ search: item.id === 'reviews' ? '' : `?tab=${item.id}` }}
                    className={active ? `${tabStyles.tab} ${tabStyles.active}` : tabStyles.tab}
                    aria-current={active ? 'page' : undefined}
                    onClick={() => {
                      focusPanel.current = true;
                    }}
                  >
                    <span className={tabStyles.name}>{item.label}</span>
                    <span className={tabStyles.members}>{item.detail}</span>
                  </Link>
                </li>
              );
            })}
          </ul>
        </nav>
        <section ref={panelRef} className={styles.panel} aria-labelledby="circle-panel-title">
          <h2 id="circle-panel-title" className="visually-hidden" tabIndex={-1}>
            {tab === 'reviews' ? 'Reviews' : 'Participants'}
          </h2>
          {tab === 'reviews' ? (
            <Reviews circle={circle} />
          ) : (
            <Participants
              circle={circle}
              meId={me?.id}
              onInvite={() => {
                setDialog('invite');
              }}
              onLeave={() => {
                setDialog('leave');
              }}
            />
          )}
        </section>
      </div>

      <Modal
        open={dialog !== null}
        width="small"
        labelledBy="circle-dialog-title"
        onClose={() => {
          setDialog(null);
        }}
      >
        {dialog === 'invite' && (
          <InviteForm
            circle={circle}
            onDone={(name) => {
              setAnnouncement(`${name} joined ${circle.name}.`);
              setDialog(null);
              if (tab !== 'participants') setParams({ tab: 'participants' });
            }}
          />
        )}
        {dialog === 'leave' && (
          <LeaveConfirm
            circle={circle}
            onCancel={() => {
              setDialog(null);
            }}
            onDone={() => {
              void navigate('/circles', { replace: true });
            }}
          />
        )}
      </Modal>
      <p className="visually-hidden" role="status">
        {announcement}
      </p>
    </>
  );
}
