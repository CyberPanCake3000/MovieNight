import { useState, type SubmitEvent } from 'react';
import { Link, Navigate, useLocation, useNavigate } from 'react-router';
import { isApiError } from '../api/client';
import { useCurrentUser, useLogin } from '../auth/hooks';
import { Button } from '../components/Button';
import { Logo } from '../components/Logo';
import { TextField } from '../components/TextField';
import styles from './LoginPage.module.css';

interface FieldErrors {
  email?: string;
  password?: string;
}

function validate(email: string, password: string): FieldErrors {
  const errors: FieldErrors = {};
  if (!email.trim()) errors.email = 'Enter your email.';
  else if (!/^\S+@\S+\.\S+$/.test(email.trim()))
    errors.email = 'Enter a valid email, like name@example.com.';
  if (!password) errors.password = 'Enter your password.';
  return errors;
}

function loginErrorMessage(error: unknown): string {
  if (isApiError(error, 401)) return 'That email and password don’t match. Please try again.';
  if (isApiError(error, 400)) return 'Please check your email and password.';
  return 'Movie Night can’t reach the server right now. Please try again in a moment.';
}

export function LoginPage() {
  const navigate = useNavigate();
  const location = useLocation();
  const from = (location.state as { from?: string } | null)?.from ?? '/';
  const { data: user } = useCurrentUser();
  const loginMutation = useLogin();
  const [fieldErrors, setFieldErrors] = useState<FieldErrors>({});

  if (user) {
    return <Navigate to={from} replace />;
  }

  function handleSubmit(event: SubmitEvent<HTMLFormElement>) {
    event.preventDefault();
    const form = new FormData(event.currentTarget);
    const text = (name: string) => {
      const value = form.get(name);
      return typeof value === 'string' ? value : '';
    };
    const email = text('email');
    const password = text('password');

    const errors = validate(email, password);
    setFieldErrors(errors);
    if (Object.keys(errors).length > 0) return;

    loginMutation.mutate(
      { email: email.trim(), password },
      { onSuccess: () => void navigate(from, { replace: true }) },
    );
  }

  return (
    <div className={styles.page}>
      <Link to="/" className={styles.home} aria-label="Movie Night, back to the main page">
        <Logo size="medium" />
      </Link>
      <main className={styles.card}>
        <title>Log in · Movie Night</title>
        <h1 className={styles.title}>Log in</h1>
        <p className={styles.intro}>Your watchlists and circles are waiting.</p>
        <form className={styles.form} onSubmit={handleSubmit} noValidate>
          <TextField
            label="Email"
            name="email"
            type="email"
            autoComplete="username"
            error={fieldErrors.email}
          />
          <TextField
            label="Password"
            name="password"
            type="password"
            autoComplete="current-password"
            error={fieldErrors.password}
          />
          {loginMutation.isError && (
            <p role="alert" className={styles.alert}>
              {loginErrorMessage(loginMutation.error)}
            </p>
          )}
          <Button type="submit" disabled={loginMutation.isPending}>
            {loginMutation.isPending ? 'Logging in…' : 'Log in'}
          </Button>
        </form>
      </main>
    </div>
  );
}
