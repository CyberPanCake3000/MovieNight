import { useState, type SubmitEvent } from 'react';
import { isApiError } from '../api/client';
import { useCreateCircle, useInviteToCircle, useLeaveCircle, type Circle } from '../api/circles';
import { Button } from './Button';
import { TextField } from './TextField';
import styles from './CircleForms.module.css';

export function CreateCircleForm({ onDone }: { onDone: (circle: Circle) => void }) {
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

export function InviteForm({ circle, onDone }: { circle: Circle; onDone: (name: string) => void }) {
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

export function LeaveConfirm({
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
