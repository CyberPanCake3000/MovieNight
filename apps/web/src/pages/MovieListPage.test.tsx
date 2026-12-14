import { screen, within } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { describe, expect, it } from 'vitest';
import { installFakeApi } from '../test/fakeApi';
import { renderApp } from '../test/renderApp';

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

  it('switches circles and splits the list into to watch and watched', async () => {
    installFakeApi({ loggedIn: true });
    renderApp('/list');

    await userEvent.click(await screen.findByRole('link', { name: /Movie nights with Sam/ }));

    const toWatch = await screen.findByRole('region', { name: /To watch/ });
    expect(
      await within(toWatch).findByRole('heading', { name: 'Spirited Away' }),
    ).toBeInTheDocument();
    expect(within(toWatch).getByRole('list', { name: 'Tags' })).toHaveTextContent('CozyFeel-good');
    expect(within(toWatch).getByText('Added by Sam')).toBeInTheDocument();

    const watched = screen.getByRole('region', { name: /Watched/ });
    expect(within(watched).getByRole('heading', { name: 'Casablanca' })).toBeInTheDocument();
  });

  it('opens the quick view from a list card', async () => {
    installFakeApi({ loggedIn: true });
    renderApp('/list?circle=c-sam');

    await userEvent.click(await screen.findByRole('button', { name: 'Quick view: Spirited Away' }));

    expect(await screen.findByRole('dialog', { name: 'Spirited Away' })).toBeInTheDocument();
  });
});
