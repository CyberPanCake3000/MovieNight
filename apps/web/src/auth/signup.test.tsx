import { screen } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { describe, expect, it } from 'vitest';
import { installFakeApi } from '../test/fakeApi';
import { renderApp } from '../test/renderApp';

async function fillSignup(name: string, email: string, password: string) {
  await userEvent.type(await screen.findByLabelText('Name'), name);
  await userEvent.type(screen.getByLabelText('Email'), email);
  await userEvent.type(screen.getByLabelText('Password'), password);
  await userEvent.click(screen.getByRole('button', { name: 'Create account' }));
}

describe('sign up', () => {
  it('goes from the landing page to a signed-in main page', async () => {
    const api = installFakeApi();
    renderApp('/');

    await userEvent.click((await screen.findAllByRole('link', { name: 'Log in' }))[0] as Element);
    await userEvent.click(await screen.findByRole('link', { name: /Sign up/ }));
    expect(screen.getByRole('heading', { name: 'Create an account' })).toHaveFocus();
    await fillSignup('Mia', 'mia@example.com', 'long-enough');

    expect(await screen.findByRole('button', { name: 'Log out' })).toBeInTheDocument();
    expect(screen.getByText('Mia')).toBeInTheDocument();
    expect(api.requests).toContainEqual({
      method: 'POST',
      path: '/auth/register',
      body: { name: 'Mia', email: 'mia@example.com', password: 'long-enough' },
    });
  });

  it('explains what to fix and moves focus to the first problem', async () => {
    const api = installFakeApi();
    renderApp('/signup');

    expect(await screen.findByLabelText('Password')).toHaveAccessibleDescription(
      'At least 8 characters.',
    );
    await fillSignup('Mia', 'mia', 'short');

    expect(screen.getByLabelText('Email')).toHaveFocus();
    expect(screen.getByLabelText('Email')).toHaveAccessibleDescription(/valid email/);
    expect(screen.getByLabelText('Password')).toHaveAccessibleDescription(
      'Use at least 8 characters.',
    );
    expect(api.requests.filter((r) => r.path === '/auth/register')).toHaveLength(0);
  });

  it('points to login when the email is taken', async () => {
    installFakeApi();
    renderApp('/signup');

    await fillSignup('Alex', 'alex@movienight.test', 'long-enough');

    expect(await screen.findByRole('alert')).toHaveTextContent('already an account');
    await userEvent.click(screen.getByRole('link', { name: /Log in/ }));
    expect(await screen.findByRole('heading', { name: 'Log in' })).toBeInTheDocument();
  });
});
