import { useState, type SubmitEvent } from 'react';
import { Navigate, useLocation, useNavigate } from 'react-router';
import { isApiError } from '../api/client';
import { emailError, focusFirstError, readText } from '../auth/form';
import { useCurrentUser, useLogin } from '../auth/hooks';
import { AuthCard } from '../components/AuthCard';
import { Button } from '../components/Button';
import { TextField } from '../components/TextField';

function loginErrorMessage(error: unknown): string {
  if (isApiError(error, 401)) return 'That email and password don’t match. Please try again.';
  if (isApiError(error, 429)) return 'Too many attempts. Please wait a minute and try again.';
  if (isApiError(error, 400)) return 'Please check your email and password.';
  return 'Movie Night can’t reach the server right now. Please try again in a moment.';
}

export function LoginPage() {
  const navigate = useNavigate();
  const location = useLocation();
  const from = (location.state as { from?: string } | null)?.from ?? '/';
  const { data: user } = useCurrentUser();
  const loginMutation = useLogin();
  const [errors, setErrors] = useState<{
    email?: string | undefined;
    password?: string | undefined;
  }>({});

  if (user) {
    return <Navigate to={from} replace />;
  }

  function handleSubmit(event: SubmitEvent<HTMLFormElement>) {
    event.preventDefault();
    const form = new FormData(event.currentTarget);
    const email = readText(form, 'email').trim();
    const password = readText(form, 'password');

    const found = {
      email: emailError(email),
      password: password ? undefined : 'Enter your password.',
    };
    setErrors(found);
    if (focusFirstError(event.currentTarget, found)) return;

    loginMutation.mutate(
      { email, password },
      { onSuccess: () => void navigate(from, { replace: true }) },
    );
  }

  return (
    <AuthCard
      title="Log in"
      intro="Your watchlists and circles are waiting."
      error={loginMutation.isError ? loginErrorMessage(loginMutation.error) : null}
      from={from}
      onSubmit={handleSubmit}
      action={
        <Button type="submit" disabled={loginMutation.isPending}>
          {loginMutation.isPending ? 'Logging in…' : 'Log in'}
        </Button>
      }
    >
      <TextField
        label="Email"
        name="email"
        type="email"
        autoComplete="username"
        error={errors.email}
      />
      <TextField
        label="Password"
        name="password"
        type="password"
        autoComplete="current-password"
        error={errors.password}
      />
    </AuthCard>
  );
}
