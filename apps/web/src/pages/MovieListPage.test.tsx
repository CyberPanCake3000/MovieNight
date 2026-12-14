import { screen, within } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { describe, expect, it } from 'vitest';
import { installFakeApi } from '../test/fakeApi';
import { renderApp } from '../test/renderApp';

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
    expect(screen.getByText('Showing 1 of 3')).toBeInTheDocument();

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
});
