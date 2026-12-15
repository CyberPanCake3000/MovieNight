import { useState, type SubmitEvent } from 'react';
import { Navigate, useLocation, useNavigate } from 'react-router';
import { isApiError } from '../api/client';
import { emailError, focusFirstError, readText } from '../auth/form';
import { useCurrentUser, useRegister } from '../auth/hooks';
import { AuthCard } from '../components/AuthCard';
import { Button } from '../components/Button';
import { TextField } from '../components/TextField';

const MIN_PASSWORD_LENGTH = 8;

interface FieldErrors {
  name?: string | undefined;
  email?: string | undefined;
  password?: string | undefined;
}

function passwordError(password: string): string | undefined {
  if (!password) return 'Choose a password.';
  if (password.length < MIN_PASSWORD_LENGTH) {
    return `Use at least ${String(MIN_PASSWORD_LENGTH)} characters.`;
  }
  return undefined;
}

function signupErrorMessage(error: unknown): string {
  if (isApiError(error, 409)) return 'There is already an account with this email. Try logging in.';
  if (isApiError(error, 429)) return 'Too many attempts. Please wait a minute and try again.';
  if (isApiError(error, 400)) return 'Please check your name, email and password.';
  return 'Movie Night can’t reach the server right now. Please try again in a moment.';
}

export function SignupPage() {
  const navigate = useNavigate();
  const location = useLocation();
  const from = (location.state as { from?: string } | null)?.from ?? '/';
  const { data: user } = useCurrentUser();
  const signup = useRegister();
  const [errors, setErrors] = useState<FieldErrors>({});

  if (user) {
    return <Navigate to={from} replace />;
  }

  function handleSubmit(event: SubmitEvent<HTMLFormElement>) {
    event.preventDefault();
    const form = new FormData(event.currentTarget);
    const name = readText(form, 'name').trim();
    const email = readText(form, 'email').trim();
    const password = readText(form, 'password');

    const found = {
      name: name ? undefined : 'Enter your name.',
      email: emailError(email),
      password: passwordError(password),
    };
    setErrors(found);
    if (focusFirstError(event.currentTarget, found)) return;

    signup.mutate(
      { name, email, password },
      { onSuccess: () => void navigate(from, { replace: true }) },
    );
  }

  return (
    <AuthCard
      title="Create an account"
      intro="Start your list, then invite the people you watch with."
      error={signup.isError ? signupErrorMessage(signup.error) : null}
      from={from}
      onSubmit={handleSubmit}
      action={
        <Button type="submit" disabled={signup.isPending}>
          {signup.isPending ? 'Creating…' : 'Create account'}
        </Button>
      }
    >
      <TextField
        label="Name"
        name="name"
        autoComplete="given-name"
        maxLength={40}
        error={errors.name}
      />
      <TextField
        label="Email"
        name="email"
        type="email"
        autoComplete="username"
        maxLength={254}
        error={errors.email}
      />
      <TextField
        label="Password"
        name="password"
        type="password"
        autoComplete="new-password"
        maxLength={128}
        hint={`At least ${String(MIN_PASSWORD_LENGTH)} characters.`}
        error={errors.password}
      />
    </AuthCard>
  );
}
