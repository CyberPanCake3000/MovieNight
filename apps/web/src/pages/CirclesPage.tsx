import { useEffect, useRef, useState, type SubmitEvent } from 'react';
import { Link } from 'react-router';
import { isApiError } from '../api/client';
import {
  useCircles,
  useCreateCircle,
  useInviteToCircle,
  useLeaveCircle,
  type Circle,
} from '../api/circles';
import { useCurrentUser } from '../auth/hooks';
import { Button } from '../components/Button';
import { Modal } from '../components/Modal';
import { PageHeader } from '../components/PageHeader';
import { TextField } from '../components/TextField';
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
          {circle.name}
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
        <Link
          className={styles.open}
          to={`/list?circle=${circle.id}`}
          aria-label={`Open list: ${circle.name}`}
        >
          Open list <span aria-hidden="true">→</span>
        </Link>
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

function CreateCircleForm({ onDone }: { onDone: (circle: Circle) => void }) {
  const [name, setName] = useState('');
  const [error, setError] = useState<string>();
  const create = useCreateCircle();

  const submit = (event: SubmitEvent<HTMLFormElement>) => {
    event.preventDefault();
    const trimmed = name.trim();
    if (!trimmed) {
      setError('Give your circle a name.');
      return;
    }
    create.mutate(trimmed, {
      onSuccess: onDone,
      onError: () => {
        setError('We couldn’t create the circle. Please try again.');
      },
    });
  };

  return (
    <form className={styles.form} onSubmit={submit} noValidate>
      <h2 id="circle-dialog-title" className={styles.dialogTitle}>
        New circle
      </h2>
      <p className={styles.dialogIntro}>
        A shared list for the people you watch with: a partner, flatmates, a club.
      </p>
      <TextField
        label="Circle name"
        value={name}
        maxLength={60}
        placeholder="Friday horror club"
        data-autofocus
        error={error}
        onChange={(event) => {
          setName(event.target.value);
          setError(undefined);
        }}
      />
      <div className={styles.formActions}>
        <Button type="submit" disabled={create.isPending}>
          {create.isPending ? 'Creating…' : 'Create circle'}
        </Button>
      </div>
    </form>
  );
}

function InviteForm({ circle, onDone }: { circle: Circle; onDone: (name: string) => void }) {
  const [email, setEmail] = useState('');
  const [error, setError] = useState<string>();
  const invite = useInviteToCircle();

  const submit = (event: SubmitEvent<HTMLFormElement>) => {
    event.preventDefault();
    const trimmed = email.trim();
    if (!/^\S+@\S+\.\S+$/.test(trimmed)) {
      setError('Enter an email address, like sam@example.com.');
      return;
    }
    invite.mutate(
      { circleId: circle.id, email: trimmed },
      {
        onSuccess: (member) => {
          onDone(member.name);
        },
        onError: (failure) => {
          setError(
            isApiError(failure, 404)
              ? 'No one with this email uses Movie Night yet.'
              : isApiError(failure, 409)
                ? 'This person is already in the circle.'
                : 'We couldn’t add them. Please try again.',
          );
        },
      },
    );
  };

  return (
    <form className={styles.form} onSubmit={submit} noValidate>
      <h2 id="circle-dialog-title" className={styles.dialogTitle}>
        Invite to {circle.name}
      </h2>
      <p className={styles.dialogIntro}>
        Your friend needs a Movie Night account. They’ll see the circle’s list right away.
      </p>
      <TextField
        label="Friend’s email"
        type="email"
        autoComplete="off"
        value={email}
        data-autofocus
        error={error}
        onChange={(event) => {
          setEmail(event.target.value);
          setError(undefined);
        }}
      />
      <div className={styles.formActions}>
        <Button type="submit" disabled={invite.isPending}>
          {invite.isPending ? 'Adding…' : 'Add to circle'}
        </Button>
      </div>
    </form>
  );
}

function LeaveConfirm({
  circle,
  onCancel,
  onDone,
}: {
  circle: Circle;
  onCancel: () => void;
  onDone: () => void;
}) {
  const leave = useLeaveCircle();
  const last = circle.memberCount === 1;

  return (
    <div className={styles.form}>
      <h2 id="circle-dialog-title" className={styles.dialogTitle}>
        Leave {circle.name}?
      </h2>
      <p className={styles.dialogIntro}>
        {last
          ? 'You’re the last one here, so the circle and its list will be deleted.'
          : 'You’ll stop seeing its list. Movies you added stay for the others.'}
      </p>
      {leave.isError && (
        <p role="alert" className={styles.problem}>
          We couldn’t remove you from the circle. Please try again.
        </p>
      )}
      <div className={styles.formActions}>
        <Button variant="secondary" data-autofocus onClick={onCancel}>
          Stay
        </Button>
        <Button
          className={styles.danger}
          disabled={leave.isPending}
          onClick={() => {
            leave.mutate(circle.id, { onSuccess: onDone });
          }}
        >
          {leave.isPending ? 'Leaving…' : last ? 'Leave and delete' : 'Leave circle'}
        </Button>
      </div>
    </div>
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
