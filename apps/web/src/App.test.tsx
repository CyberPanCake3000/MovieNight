import { screen, within } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { beforeEach, describe, expect, it } from 'vitest';
import { installFakeApi } from './test/fakeApi';
import { renderApp } from './test/renderApp';

describe('App shell', () => {
  beforeEach(() => {
    installFakeApi({ loggedIn: true });
  });

  it('has three pages in the primary navigation', async () => {
    renderApp('/');

    const nav = await screen.findByRole('navigation', { name: 'Primary' });
    expect(
      within(nav)
        .getAllByRole('link')
        .map((link) => link.textContent),
    ).toEqual(['Main', 'Movie list', 'Your circles']);
  });

  it('shows the big Movie Night hero and the feed only on the main page', async () => {
    renderApp('/');

    expect(
      await screen.findByRole('heading', { level: 1, name: 'Movie Night' }),
    ).toBeInTheDocument();
    expect(screen.getByText('Stop scrolling, start watching.')).toBeInTheDocument();
    for (const section of ['Tonight', 'Fresh in your lists', 'From your circles']) {
      expect(screen.getByRole('heading', { level: 2, name: section })).toBeInTheDocument();
    }
  });

  it('sends the old Tonight address to the main page', async () => {
    renderApp('/tonight');

    expect(
      await screen.findByRole('heading', { level: 1, name: 'Movie Night' }),
    ).toBeInTheDocument();
  });

  it.each([
    ['/list', 'Movie list'],
    ['/circles', 'Your circles'],
  ])('renders %s with its own title and no hero', async (path, title) => {
    renderApp(path);

    expect(await screen.findByRole('heading', { level: 1, name: title })).toBeInTheDocument();
    expect(screen.getByRole('link', { name: title })).toHaveAttribute('aria-current', 'page');
    expect(screen.queryByText('Stop scrolling, start watching.')).not.toBeInTheDocument();
  });

  it('links from a feed section to its page', async () => {
    renderApp('/');

    await userEvent.click(await screen.findByRole('link', { name: /See your circles/ }));

    expect(screen.getByRole('heading', { level: 1, name: 'Your circles' })).toBeInTheDocument();
  });

  it('offers a skip link to the main content', async () => {
    renderApp('/');
    expect(await screen.findByRole('link', { name: 'Skip to content' })).toHaveAttribute(
      'href',
      '#main',
    );
  });

  it('shows a friendly page for unknown routes', async () => {
    renderApp('/nope');
    expect(
      await screen.findByRole('heading', { name: 'Nothing playing here' }),
    ).toBeInTheDocument();
  });
});
