import { screen, within } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { describe, expect, it } from 'vitest';
import { installFakeApi } from '../test/fakeApi';
import { renderApp } from '../test/renderApp';

describe('public landing page', () => {
  it('greets guests on the main page instead of sending them to log in', async () => {
    installFakeApi();
    renderApp('/');

    expect(
      await screen.findByRole('heading', { level: 1, name: 'Movie Night' }),
    ).toBeInTheDocument();
    expect(screen.getByRole('heading', { name: 'Why Movie Night' })).toBeInTheDocument();
    expect(screen.queryByRole('navigation', { name: 'Primary' })).not.toBeInTheDocument();
    expect(screen.queryByRole('banner')).not.toBeInTheDocument();
  });

  it('shows community favorites with an accessible average rating', async () => {
    installFakeApi();
    renderApp('/');

    const section = await screen.findByRole('region', { name: 'Loved by our community' });
    expect(
      await within(section).findByRole('heading', { name: 'Spirited Away' }),
    ).toBeInTheDocument();
    expect(
      within(section).getByText('Average rating 4.7 out of 5 from 3 reviews'),
    ).toBeInTheDocument();
    expect(
      within(section).getByText('Average rating 4.5 out of 5 from 1 review'),
    ).toBeInTheDocument();
    expect(within(section).getByRole('heading', { name: 'Casablanca' })).toBeInTheDocument();
  });

  it('leads guests to the login page', async () => {
    installFakeApi();
    renderApp('/');

    const hero = await screen.findByRole('region', { name: 'Movie Night' });
    await userEvent.click(within(hero).getByRole('link', { name: 'Log in' }));

    expect(await screen.findByRole('heading', { level: 1, name: 'Log in' })).toBeInTheDocument();
  });

  it('shows the personal main page to logged-in users', async () => {
    installFakeApi({ loggedIn: true });
    renderApp('/');

    expect(await screen.findByRole('heading', { name: 'Fresh in your lists' })).toBeInTheDocument();
    expect(
      screen.queryByRole('heading', { name: 'Loved by our community' }),
    ).not.toBeInTheDocument();
  });

  it('opens a quick view with the movie details and closes it again', async () => {
    installFakeApi();
    renderApp('/');

    await userEvent.click(await screen.findByRole('button', { name: 'Quick view: Spirited Away' }));

    const dialog = await screen.findByRole('dialog', { name: 'Spirited Away' });
    expect(within(dialog).getByText('2 h 5 min')).toBeInTheDocument();
    expect(within(dialog).getByText('★ 4.7 / 5 · 3 reviews')).toBeInTheDocument();
    expect(within(dialog).getByText('8.5 / 10')).toBeInTheDocument();
    expect(within(dialog).getByText('A girl wanders into a world of spirits.')).toBeInTheDocument();

    await userEvent.click(within(dialog).getByRole('button', { name: 'Close' }));
    expect(screen.queryByRole('dialog')).not.toBeInTheDocument();
  });

  it('explains a failed quick view and offers to try again', async () => {
    installFakeApi();
    renderApp('/');

    await userEvent.click(await screen.findByRole('button', { name: 'Quick view: Casablanca' }));

    const dialog = await screen.findByRole(
      'dialog',
      { name: 'We couldn’t load this movie' },
      { timeout: 5000 },
    );
    expect(within(dialog).getByRole('button', { name: 'Try again' })).toBeInTheDocument();
  });
});
