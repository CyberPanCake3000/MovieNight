import { screen, within } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { describe, expect, it } from 'vitest';
import { installFakeApi, watchlists } from '../test/fakeApi';
import { renderApp } from '../test/renderApp';

describe('rate and share a watched movie', () => {
  it('only offers it for watched movies', async () => {
    installFakeApi({ loggedIn: true });
    renderApp('/list?circle=c-sam');

    expect(
      await screen.findByRole('button', { name: 'Rate and share: Casablanca' }),
    ).toBeInTheDocument();
    expect(
      screen.queryByRole('button', { name: 'Rate and share: Arrival' }),
    ).not.toBeInTheDocument();
  });

  it('asks for stars, then shares with the circle you are looking at', async () => {
    const api = installFakeApi({ loggedIn: true });
    renderApp('/list?circle=c-sam');
    await userEvent.click(
      await screen.findByRole('button', { name: 'Rate and share: Casablanca' }),
    );

    const dialog = await screen.findByRole('dialog', { name: 'Rate and share' });
    const circle = within(dialog).getByRole('button', { name: 'Movie nights with Sam' });
    expect(circle).toHaveAttribute('aria-pressed', 'true');
    await userEvent.click(within(dialog).getByRole('button', { name: 'Save and share' }));
    expect(within(dialog).getByRole('group', { name: 'Your rating' })).toHaveAccessibleDescription(
      'Pick from 1 to 5 stars.',
    );

    await userEvent.click(within(dialog).getByRole('radio', { name: '4 out of 5' }));
    await userEvent.type(within(dialog).getByRole('textbox', { name: /A few words/ }), 'Timeless.');
    expect(within(dialog).getByText('9 of 280 characters')).toBeInTheDocument();
    await userEvent.click(within(dialog).getByRole('button', { name: 'Save and share' }));

    expect(
      await screen.findByText('Casablanca shared with Movie nights with Sam.'),
    ).toBeInTheDocument();
    expect(
      await screen.findByRole('button', { name: 'Your review, 4 out of 5: Casablanca' }),
    ).toHaveTextContent('★ 4/5');
    expect(api.requests).toContainEqual({
      method: 'PUT',
      path: '/reviews/mine/1004',
      body: { rating: 4, comment: 'Timeless.', circleIds: ['c-sam'] },
    });
  });

  it('opens an existing review to edit, and can keep it private', async () => {
    const rated = structuredClone(watchlists);
    for (const item of rated['c-sam'] ?? []) if (item.id === 'w-22') item.myRating = 5;
    const api = installFakeApi({
      loggedIn: true,
      watchlists: rated,
      myReviews: { 1004: { rating: 5, comment: 'Classic', circleIds: ['c-sam'] } },
    });
    renderApp('/list?circle=c-sam');
    await userEvent.click(
      await screen.findByRole('button', { name: 'Your review, 5 out of 5: Casablanca' }),
    );

    const dialog = await screen.findByRole('dialog', { name: 'Your review' });
    expect(within(dialog).getByRole('radio', { name: '5 out of 5' })).toBeChecked();
    expect(within(dialog).getByRole('textbox', { name: /A few words/ })).toHaveValue('Classic');
    await userEvent.click(within(dialog).getByRole('button', { name: 'Movie nights with Sam' }));
    await userEvent.click(within(dialog).getByRole('button', { name: 'Save rating' }));

    expect(await screen.findByText('Your rating for Casablanca is saved.')).toBeInTheDocument();
    expect(api.requests.filter((request) => request.method === 'PUT').at(-1)).toMatchObject({
      body: { circleIds: [] },
    });
  });
});
