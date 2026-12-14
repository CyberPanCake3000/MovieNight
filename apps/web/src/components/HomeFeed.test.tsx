import { screen, within } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { describe, expect, it } from 'vitest';
import { installFakeApi } from '../test/fakeApi';
import { renderApp } from '../test/renderApp';

describe('main page feed', () => {
  it('shows fresh movies from every list, with who added them and where', async () => {
    installFakeApi({ loggedIn: true });
    renderApp('/');

    const fresh = await screen.findByRole('region', { name: 'Fresh in your lists' });
    const arrival = (await within(fresh).findByRole('heading', { name: 'Arrival' })).closest('li');
    if (!arrival) throw new Error('no tile');
    expect(within(arrival).getByText('Alex · Movie nights with Sam')).toBeInTheDocument();
    expect(within(fresh).queryByRole('heading', { name: 'Heat' })).not.toBeInTheDocument();
  });

  it('shows what friends shared, with rating, quote and circle', async () => {
    installFakeApi({ loggedIn: true });
    renderApp('/');

    const shared = await screen.findByRole('region', { name: 'From your circles' });
    const card = (await within(shared).findByRole('heading', { name: /^Spirited Away/ })).closest(
      'li',
    );
    if (!card) throw new Error('no card');
    expect(within(card).getByText('Rated 4 out of 5')).toBeInTheDocument();
    expect(within(card).getByText('Cried twice, would cry again.')).toBeInTheDocument();
    expect(card).toHaveTextContent('Sam shared with Movie nights with Sam · 10 Dec 2026');

    await userEvent.click(within(card).getByRole('button', { name: 'Quick view: Spirited Away' }));
    expect(await screen.findByRole('dialog')).toBeInTheDocument();
  });

  it('explains empty sections', async () => {
    installFakeApi({ loggedIn: true, watchlists: {}, shared: [] });
    renderApp('/');

    expect(
      await screen.findByText('Nothing new to watch. Add a movie to one of your lists.'),
    ).toBeInTheDocument();
    expect(
      screen.getByText(
        'When friends share a movie they loved with your circles, it shows up here.',
      ),
    ).toBeInTheDocument();
  });
});
