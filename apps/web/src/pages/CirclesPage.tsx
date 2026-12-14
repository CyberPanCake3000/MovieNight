import { useEffect, useRef, useState } from 'react';
import { Link } from 'react-router';
import { useCircles, type Circle } from '../api/circles';
import { useCurrentUser } from '../auth/hooks';
import { Button } from '../components/Button';
import { Modal } from '../components/Modal';
import { PageHeader } from '../components/PageHeader';
import { CreateCircleForm, InviteForm, LeaveConfirm } from '../components/CircleForms';
import styles from './CirclesPage.module.css';

type Dialog =
  | { kind: 'create' }
  | { kind: 'invite'; circle: Circle }
  | { kind: 'leave'; circle: Circle }
  | null;

function plural(count: number, word: string) {
  return `${String(count)} ${word}${count === 1 ? '' : 's'}`;
}

function CircleCard({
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
  const personal = circle.kind === 'personal';
  const toWatch = circle.movieCount - circle.watchedCount;
  const names = circle.members.map((member) => (member.id === meId ? 'You' : member.name));

  return (
    <li className={personal ? `${styles.card} ${styles.personal}` : styles.card}>
      <div className={styles.cardHead}>
        <h2 id={`circle-${circle.id}`} className={styles.name} tabIndex={-1}>
          {personal ? (
            circle.name
          ) : (
            <Link to={`/circles/${circle.id}`} className={styles.nameLink}>
              {circle.name}
              <span aria-hidden="true"> →</span>
            </Link>
          )}
        </h2>
        {!personal && circle.role === 'owner' && <span className={styles.badge}>Owner</span>}
      </div>

      <div className={styles.people}>
        <span className={styles.avatars} aria-hidden="true">
          {circle.members.slice(0, 5).map((member) => (
            <span
              key={member.id}
              className={styles.avatar}
              style={{ background: member.avatarColor }}
            >
              {member.name.charAt(0)}
            </span>
          ))}
        </span>
        <p className={styles.names}>
          {personal ? 'Only you. A private list for solo nights.' : names.join(', ')}
        </p>
      </div>

      <p className={styles.stats}>
        {circle.movieCount === 0
          ? 'No movies yet'
          : `${plural(toWatch, 'movie')} to watch · ${String(circle.watchedCount)} watched`}
      </p>

      <div className={styles.actions}>
        <span className={styles.links}>
          <Link
            className={styles.open}
            to={`/list?circle=${circle.id}`}
            aria-label={`Open list: ${circle.name}`}
          >
            Open list <span aria-hidden="true">→</span>
          </Link>
        </span>
        {!personal && (
          <span className={styles.secondary}>
            <Button
              variant="secondary"
              className={styles.small}
              aria-label={`Invite a friend to ${circle.name}`}
              onClick={onInvite}
            >
              Invite
            </Button>
            <button
              type="button"
              className={styles.leave}
              aria-label={`Leave ${circle.name}`}
              onClick={onLeave}
            >
              Leave
            </button>
          </span>
        )}
      </div>
    </li>
  );
}

export function CirclesPage() {
  const { data: circles, isPending, isError } = useCircles();
  const { data: me } = useCurrentUser();
  const [dialog, setDialog] = useState<Dialog>(null);
  const [announcement, setAnnouncement] = useState('');
  const focusTarget = useRef<string | null>(null);

  useEffect(() => {
    const target = focusTarget.current;
    if (!target) return;
    const element =
      target === 'page'
        ? document.querySelector<HTMLElement>('main h1')
        : document.getElementById(target);
    if (element) {
      focusTarget.current = null;
      element.focus();
    }
  });

  const close = () => {
    setDialog(null);
  };

  return (
    <>
      <PageHeader
        title="Your circles"
        intro="Your partner, colleagues, old friends: the people you watch and share movies with."
      />
      <div className={styles.body}>
        <div className={styles.toolbar}>
          <p className={styles.count}>{circles ? plural(circles.length, 'circle') : ' '}</p>
          <Button
            onClick={() => {
              setDialog({ kind: 'create' });
            }}
          >
            <span aria-hidden="true">+</span> New circle
          </Button>
        </div>

        {isPending ? (
          <p role="status">Loading your circles…</p>
        ) : isError ? (
          <p role="alert">We couldn’t load your circles. Please try again.</p>
        ) : (
          <ul className={styles.grid}>
            {circles.map((circle) => (
              <CircleCard
                key={circle.id}
                circle={circle}
                meId={me?.id}
                onInvite={() => {
                  setDialog({ kind: 'invite', circle });
                }}
                onLeave={() => {
                  setDialog({ kind: 'leave', circle });
                }}
              />
            ))}
          </ul>
        )}
      </div>

      <Modal open={dialog !== null} width="small" labelledBy="circle-dialog-title" onClose={close}>
        {dialog?.kind === 'create' && (
          <CreateCircleForm
            onDone={(circle) => {
              focusTarget.current = `circle-${circle.id}`;
              setAnnouncement(`Circle ${circle.name} created.`);
              close();
            }}
          />
        )}
        {dialog?.kind === 'invite' && (
          <InviteForm
            circle={dialog.circle}
            onDone={(name) => {
              focusTarget.current = `circle-${dialog.circle.id}`;
              setAnnouncement(`${name} joined ${dialog.circle.name}.`);
              close();
            }}
          />
        )}
        {dialog?.kind === 'leave' && (
          <LeaveConfirm
            circle={dialog.circle}
            onCancel={close}
            onDone={() => {
              focusTarget.current = 'page';
              setAnnouncement(`You left ${dialog.circle.name}.`);
              close();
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
