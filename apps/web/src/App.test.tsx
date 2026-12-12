import { render, screen } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { MemoryRouter } from 'react-router';
import { describe, expect, it } from 'vitest';
import { App } from './App';

function renderAt(path: string) {
  return render(
    <MemoryRouter initialEntries={[path]}>
      <App />
    </MemoryRouter>,
  );
}

describe('App shell', () => {
  it('shows the main navigation and marks the current page', () => {
    renderAt('/watchlist');

    const nav = screen.getByRole('navigation', { name: 'Main' });
    expect(nav).toBeInTheDocument();
    expect(screen.getByRole('link', { name: 'Watchlist' })).toHaveAttribute('aria-current', 'page');
    expect(screen.getByRole('heading', { level: 1, name: 'Watchlist' })).toBeInTheDocument();
  });

  it('navigates between pages', async () => {
    renderAt('/watchlist');

    await userEvent.click(screen.getByRole('link', { name: 'Tonight' }));

    expect(screen.getByRole('heading', { level: 1, name: 'Tonight' })).toBeInTheDocument();
  });

  it('offers a skip link to the main content', () => {
    renderAt('/');
    expect(screen.getByRole('link', { name: 'Skip to content' })).toHaveAttribute('href', '#main');
  });

  it('shows a friendly page for unknown routes', () => {
    renderAt('/nope');
    expect(screen.getByRole('heading', { name: 'Nothing playing here' })).toBeInTheDocument();
  });
});
