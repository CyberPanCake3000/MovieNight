import { screen } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { describe, expect, it } from 'vitest';
import { installFakeApi, PASSWORD } from '../test/fakeApi';
import { renderApp } from '../test/renderApp';

async function fillLogin(email: string, password: string) {
  const user = userEvent.setup();
  if (email) await user.type(await screen.findByLabelText('Email'), email);
  if (password) await user.type(screen.getByLabelText('Password'), password);
  await user.click(screen.getByRole('button', { name: 'Log in' }));
}

describe('authentication', () => {
  it('sends a visitor without a session to the login page', async () => {
    installFakeApi();
    renderApp('/list');

    expect(await screen.findByRole('heading', { name: 'Log in' })).toBeInTheDocument();
  });

  it('logs in and returns to the page the visitor asked for', async () => {
    const api = installFakeApi();
    renderApp('/list');

    await fillLogin('Alex@movienight.test ', PASSWORD);

    expect(
      await screen.findByRole('heading', { level: 1, name: 'Movie list' }),
    ).toBeInTheDocument();
    expect(screen.getByText('Alex')).toBeInTheDocument();
    expect(api.requests).toContainEqual({
      method: 'POST',
      path: '/auth/login',
      body: { email: 'Alex@movienight.test', password: PASSWORD },
    });
  });

  it('explains wrong credentials without leaving the form', async () => {
    installFakeApi();
    renderApp('/login');

    await fillLogin('alex@movienight.test', 'wrong');

    expect(await screen.findByRole('alert')).toHaveTextContent('don’t match');
    expect(screen.getByLabelText('Email')).toHaveValue('alex@movienight.test');
  });

  it('validates empty fields before calling the API', async () => {
    const api = installFakeApi();
    renderApp('/login');

    await fillLogin('', '');

    expect(screen.getByLabelText('Email')).toHaveAccessibleDescription('Enter your email.');
    expect(screen.getByLabelText('Password')).toHaveAccessibleDescription('Enter your password.');
    expect(api.requests.filter((r) => r.path === '/auth/login')).toHaveLength(0);
  });

  it('logs out and goes back to the public landing page', async () => {
    installFakeApi({ loggedIn: true });
    renderApp('/');

    await userEvent.click(await screen.findByRole('button', { name: 'Log out' }));

    expect(
      await screen.findByRole('heading', { name: 'Loved by our community' }),
    ).toBeInTheDocument();
    expect(screen.queryByRole('navigation', { name: 'Primary' })).not.toBeInTheDocument();
  });

  it('lands on the landing page after logging out from a private page', async () => {
    installFakeApi({ loggedIn: true });
    renderApp('/list');

    await userEvent.click(await screen.findByRole('button', { name: 'Log out' }));

    expect(await screen.findByRole('heading', { name: 'Why Movie Night' })).toBeInTheDocument();
  });

  it('tells the user when the server is unreachable', async () => {
    installFakeApi({ serverDown: true });
    renderApp('/');

    expect(await screen.findByRole('alert')).toHaveTextContent('can’t reach the server');
  });
});
