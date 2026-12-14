import { act, screen, waitFor, within } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { afterEach, describe, expect, it, vi } from 'vitest';
import { installFakeApi, watchlists } from '../test/fakeApi';
import { renderApp } from '../test/renderApp';
import { UNDO_MS } from '../components/UndoBar';

function titles(): string[] {
  return screen.getAllByRole('heading', { level: 3 }).map((heading) => heading.textContent);
}

describe('Movie list page', () => {
  it('shows one tab per circle and opens the personal list first', async () => {
    installFakeApi({ loggedIn: true });
    renderApp('/list');

    const tabs = await screen.findByRole('navigation', { name: 'Circles' });
    expect(
      within(tabs)
        .getAllByRole('link')
        .map((link) => link.textContent),
    ).toEqual(['Just meonly you', 'Movie nights with Sam2 people']);
    expect(within(tabs).getByRole('link', { current: 'page' })).toHaveTextContent('Just me');
    expect(
      await screen.findByText('Nothing here yet. Add a movie you want to see.'),
    ).toBeInTheDocument();
  });

  it('keeps watched and unwatched movies in one list, newest first', async () => {
    installFakeApi({ loggedIn: true });
    renderApp('/list');

    await userEvent.click(await screen.findByRole('link', { name: /Movie nights with Sam/ }));

    expect(await screen.findByText('3 movies · 1 watched')).toBeInTheDocument();
    expect(titles()).toEqual(['Arrival', 'Spirited Away', 'Casablanca']);
    expect(screen.getByRole('checkbox', { name: 'Watched: Casablanca' })).toBeChecked();
    expect(screen.getByRole('checkbox', { name: 'Watched: Arrival' })).not.toBeChecked();
    expect(screen.getByText('Added by Sam')).toBeInTheDocument();
  });

  it('filters by status and by who added the movie, and sorts by date', async () => {
    installFakeApi({ loggedIn: true });
    renderApp('/list?circle=c-sam');
    await screen.findByText('3 movies · 1 watched');

    await userEvent.click(screen.getByRole('radio', { name: 'To watch' }));
    expect(titles()).toEqual(['Arrival', 'Spirited Away']);

    await userEvent.selectOptions(screen.getByRole('combobox', { name: 'Added by' }), 'Alex');
    expect(titles()).toEqual(['Arrival']);
    expect(screen.getByText('1 of 3 match')).toBeInTheDocument();

    await userEvent.click(screen.getByRole('radio', { name: 'All' }));
    await userEvent.selectOptions(screen.getByRole('combobox', { name: 'Date added' }), 'oldest');
    expect(titles()).toEqual(['Casablanca', 'Arrival']);
  });

  it('offers to clear filters when nothing matches', async () => {
    installFakeApi({ loggedIn: true });
    renderApp('/list?circle=c-sam&status=watched&by=u-Sam');

    expect(await screen.findByText('No movies match these filters.')).toBeInTheDocument();
    await userEvent.click(screen.getByRole('button', { name: 'Clear filters' }));
    expect(titles()).toHaveLength(3);
  });

  it('marks a movie as watched with a checkbox and shows the date', async () => {
    const api = installFakeApi({ loggedIn: true });
    renderApp('/list?circle=c-sam');

    const checkbox = await screen.findByRole('checkbox', { name: 'Watched: Arrival' });
    await userEvent.click(checkbox);

    expect(checkbox).toBeChecked();
    expect(api.requests).toContainEqual({
      method: 'PATCH',
      path: '/watch-items/w-333',
      body: { status: 'watched' },
    });
    expect(await screen.findByText('3 movies · 2 watched')).toBeInTheDocument();
    expect(screen.getByText('14 Dec 2026')).toBeInTheDocument();
  });

  it('opens the quick view from a row', async () => {
    installFakeApi({ loggedIn: true });
    renderApp('/list?circle=c-sam');

    await userEvent.click(await screen.findByRole('button', { name: 'Quick view: Spirited Away' }));

    expect(await screen.findByRole('dialog', { name: 'Spirited Away' })).toBeInTheDocument();
  });

  it('loads a long list page by page from the server', async () => {
    const template = watchlists['c-sam']?.[0];
    if (!template) throw new Error('fixture missing');
    const many = Array.from({ length: 35 }, (_, index) => ({
      ...template,
      id: `w-many-${String(index).padStart(2, '0')}`,
      addedAt: new Date(Date.UTC(2026, 10, 1 + index)).toISOString(),
      movie: { ...template.movie, tmdbId: 5000 + index, title: `Movie ${String(index + 1)}` },
    }));
    const api = installFakeApi({ loggedIn: true, watchlists: { ...watchlists, 'c-sam': many } });
    renderApp('/list?circle=c-sam');

    expect(await screen.findByText('Showing 30 of 35')).toBeInTheDocument();
    expect(titles()).toHaveLength(30);
    expect(titles()[0]).toBe('Movie 35');

    await userEvent.click(screen.getByRole('button', { name: 'Show more' }));

    expect(await screen.findByText('Showing 35 of 35')).toBeInTheDocument();
    expect(titles().at(-1)).toBe('Movie 1');
    expect(screen.queryByRole('button', { name: 'Show more' })).not.toBeInTheDocument();
    expect(api.requests.some((request) => request.path.includes('cursor='))).toBe(true);
  });

  it('edits the tags of a movie already in the list', async () => {
    const api = installFakeApi({ loggedIn: true });
    renderApp('/list?circle=c-sam');

    await userEvent.click(await screen.findByRole('button', { name: 'Edit tags: Spirited Away' }));
    const dialog = screen.getByRole('dialog', { name: 'Edit tags' });
    expect(within(dialog).getByRole('button', { name: 'Cozy' })).toHaveAttribute(
      'aria-pressed',
      'true',
    );

    await userEvent.click(within(dialog).getByRole('button', { name: 'Cozy' }));
    await userEvent.type(within(dialog).getByLabelText('New tag'), 'Ghibli{Enter}');
    await userEvent.click(within(dialog).getByRole('button', { name: 'Save tags' }));

    await waitFor(() => {
      expect(screen.queryByRole('dialog')).not.toBeInTheDocument();
    });
    expect(api.requests).toContainEqual({
      method: 'PATCH',
      path: '/watch-items/w-1',
      body: { tags: ['Feel-good', 'Ghibli'] },
    });
    const row = screen.getByRole('heading', { name: 'Spirited Away' }).closest('article');
    if (!row) throw new Error('row missing');
    expect(
      within(within(row).getByRole('list', { name: 'Tags' })).getByText('Ghibli'),
    ).toBeVisible();
    expect(within(row).queryByText('Cozy')).not.toBeInTheDocument();
    expect(screen.getByRole('status')).toHaveTextContent('Tags updated for Spirited Away.');
  });

  it('stops at ten tags so the save cannot fail', async () => {
    installFakeApi({ loggedIn: true });
    renderApp('/list?circle=c-sam');

    await userEvent.click(await screen.findByRole('button', { name: 'Add tags: Arrival' }));
    const dialog = screen.getByRole('dialog', { name: 'Edit tags' });
    const input = within(dialog).getByLabelText('New tag');
    for (const label of ['A1', 'A2', 'A3', 'A4', 'A5', 'A6', 'A7', 'A8', 'A9', 'A10']) {
      await userEvent.type(input, `${label}{Enter}`);
    }

    expect(within(dialog).getByText('10 of 10')).toBeInTheDocument();
    expect(input).toBeDisabled();
    expect(within(dialog).getByRole('button', { name: 'Cozy' })).toBeDisabled();
    expect(within(dialog).getByRole('button', { name: 'A1' })).toBeEnabled();
  });

  it('offers to add tags to a movie without any', async () => {
    installFakeApi({ loggedIn: true });
    renderApp('/list?circle=c-sam');

    expect(await screen.findByRole('button', { name: 'Add tags: Arrival' })).toBeInTheDocument();
  });

  describe('adding a movie', () => {
    async function openAddDialog() {
      await userEvent.click(await screen.findByRole('button', { name: 'Add a movie' }));
      return screen.getByRole('dialog', { name: 'Add a movie' });
    }

    it('searches in a dialog and adds the picked movie with tags on top of the list', async () => {
      const api = installFakeApi({ loggedIn: true });
      renderApp('/list?circle=c-sam');

      const dialog = await openAddDialog();
      expect(within(dialog).getByText('to Movie nights with Sam')).toBeInTheDocument();
      const search = within(dialog).getByRole('combobox', {
        name: 'Search movies to add to Movie nights with Sam',
      });
      expect(search).toHaveFocus();

      await userEvent.type(search, 'howl');
      await userEvent.click(
        await within(dialog).findByRole('option', { name: /Howl’s Moving Castle/ }),
      );

      const draft = within(dialog).getByRole('region', { name: 'Howl’s Moving Castle' });
      await userEvent.click(within(draft).getByRole('button', { name: 'Cozy' }));
      await userEvent.type(
        within(draft).getByRole('textbox', { name: 'New tag' }),
        'Ghibli{Enter}',
      );
      expect(within(draft).getByRole('button', { name: 'Ghibli' })).toHaveAttribute(
        'aria-pressed',
        'true',
      );
      await userEvent.click(within(draft).getByRole('button', { name: 'Add to list' }));

      expect(
        await screen.findByText('Howl’s Moving Castle added to the list.'),
      ).toBeInTheDocument();
      expect(screen.queryByRole('dialog')).not.toBeInTheDocument();
      expect(titles()[0]).toBe('Howl’s Moving Castle');
      expect(api.requests).toContainEqual({
        method: 'POST',
        path: '/circles/c-sam/watchlist',
        body: { tmdbId: 4935, tags: ['Cozy', 'Ghibli'] },
      });
    });

    it('works with the keyboard and marks movies that are already in the list', async () => {
      installFakeApi({ loggedIn: true });
      renderApp('/list?circle=c-sam');

      const dialog = await openAddDialog();
      await userEvent.keyboard('spirited');
      const option = await within(dialog).findByRole('option', { name: /Spirited Away/ });
      expect(option).toHaveAttribute('aria-disabled', 'true');
      expect(option).toHaveTextContent('Already in this list');

      await userEvent.keyboard('{ArrowDown}{Enter}');
      expect(within(dialog).queryByRole('button', { name: 'Add to list' })).not.toBeInTheDocument();
    });

    it('can be opened from an empty list', async () => {
      installFakeApi({ loggedIn: true });
      renderApp('/list');

      const dialog = await openAddDialog();
      expect(within(dialog).getByText('to your personal list')).toBeInTheDocument();
    });
  });

  describe('removing a movie', () => {
    afterEach(() => {
      vi.useRealTimers();
    });

    const setup = (failing: string[] = []) => {
      vi.useFakeTimers({ shouldAdvanceTime: true });
      const user = userEvent.setup({ advanceTimers: vi.advanceTimersByTime.bind(vi) });
      const api = installFakeApi({ loggedIn: true, failing });
      renderApp('/list?circle=c-sam');
      return { user, api };
    };

    const deletes = (api: { requests: { method: string; path: string }[] }) =>
      api.requests.filter((request) => request.method === 'DELETE');

    it('hides the movie at once and deletes it when the undo time runs out', async () => {
      const { user, api } = setup();
      await user.click(await screen.findByRole('button', { name: 'Remove: Arrival' }));

      expect(screen.queryByRole('heading', { name: 'Arrival' })).not.toBeInTheDocument();
      expect(screen.getByText('Arrival removed from the list.')).toBeInTheDocument();
      expect(screen.getByText('2 movies · 1 watched')).toBeInTheDocument();
      expect(screen.getByRole('button', { name: 'Remove: Spirited Away' })).toHaveFocus();
      expect(deletes(api)).toHaveLength(0);

      await act(() => vi.advanceTimersByTimeAsync(UNDO_MS));

      expect(deletes(api)).toEqual([
        { method: 'DELETE', path: '/watch-items/w-333', body: undefined },
      ]);
      expect(screen.queryByRole('button', { name: 'Undo' })).not.toBeInTheDocument();
      expect(screen.queryByRole('heading', { name: 'Arrival' })).not.toBeInTheDocument();
    });

    it('brings the movie back with Undo and never calls the server', async () => {
      const { user, api } = setup();
      await user.click(await screen.findByRole('button', { name: 'Remove: Arrival' }));
      await user.click(screen.getByRole('button', { name: 'Undo' }));

      expect(screen.getByRole('heading', { name: 'Arrival' })).toBeInTheDocument();
      expect(screen.getByRole('button', { name: 'Remove: Arrival' })).toHaveFocus();
      expect(screen.getByRole('status')).toHaveTextContent('Arrival is back in the list.');

      await act(() => vi.advanceTimersByTimeAsync(UNDO_MS * 2));
      expect(deletes(api)).toHaveLength(0);
    });

    it('pauses the countdown while the pointer is on the bar', async () => {
      const { user, api } = setup();
      await user.click(await screen.findByRole('button', { name: 'Remove: Arrival' }));
      await user.hover(screen.getByRole('button', { name: 'Undo' }));

      await act(() => vi.advanceTimersByTimeAsync(UNDO_MS * 2));
      expect(deletes(api)).toHaveLength(0);

      await user.unhover(screen.getByRole('button', { name: 'Undo' }));
      await act(() => vi.advanceTimersByTimeAsync(UNDO_MS));
      expect(deletes(api)).toHaveLength(1);
    });

    it('puts the movie back and explains when the server refuses', async () => {
      const { user } = setup(['DELETE /watch-items/w-333']);
      await user.click(await screen.findByRole('button', { name: 'Remove: Arrival' }));
      await user.click(screen.getByRole('button', { name: 'Dismiss' }));

      expect(await screen.findByRole('alert')).toHaveTextContent(
        'We couldn’t remove Arrival. It’s back in the list.',
      );
      expect(await screen.findByRole('heading', { name: 'Arrival' })).toBeInTheDocument();
    });
  });
});
