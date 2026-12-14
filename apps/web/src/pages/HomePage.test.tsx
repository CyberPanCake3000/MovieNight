import { screen, within } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { describe, expect, it } from 'vitest';
import { installFakeApi, watchlists } from '../test/fakeApi';
import { renderApp } from '../test/renderApp';

async function chooseSam(picker: HTMLElement) {
  await userEvent.selectOptions(
    within(picker).getByRole('combobox', { name: 'Who’s watching' }),
    'Movie nights with Sam',
  );
}

async function openPicker() {
  const section = await screen.findByRole('region', { name: 'Tonight' });
  await within(section).findByRole('option', { name: 'Movie nights with Sam' });
  return section;
}

describe('Tonight picker on the main page', () => {
  it('picks from the chosen circle and explains each pick', async () => {
    const api = installFakeApi({ loggedIn: true });
    renderApp('/');
    const picker = await openPicker();

    expect(within(picker).getByRole('combobox', { name: 'Who’s watching' })).toHaveDisplayValue(
      'Just me',
    );
    await chooseSam(picker);
    await userEvent.click(within(picker).getByRole('button', { name: 'Mood Any mood' }));
    await userEvent.click(await within(picker).findByRole('checkbox', { name: 'Cozy' }));
    await userEvent.keyboard('{Escape}');
    expect(within(picker).getByRole('button', { name: 'Mood Cozy' })).toHaveFocus();
    expect(within(picker).queryByRole('checkbox')).not.toBeInTheDocument();
    await userEvent.selectOptions(
      within(picker).getByRole('combobox', { name: 'Time' }),
      'Up to 2 h',
    );
    await userEvent.click(within(picker).getByRole('button', { name: 'Pick for me' }));

    const heading = await screen.findByRole('heading', { name: '2 picks for tonight' });
    expect(heading).toHaveFocus();
    expect(api.requests).toContainEqual({
      method: 'POST',
      path: '/circles/c-sam/picks',
      body: { moods: ['cozy'], maxRuntime: 120, exclude: [] },
    });

    const spirited = screen.getByRole('article', { name: 'Spirited Away' });
    expect(within(spirited).getByText('Matches Cozy')).toBeInTheDocument();
    expect(within(spirited).getByText('2001 · 2 h · ★ 7.5')).toBeInTheDocument();
    const arrival = screen.getByRole('article', { name: 'Arrival' });
    expect(within(arrival).getByText('A wildcard outside your mood')).toBeInTheDocument();
  });

  it('shuffles without repeating the movies already shown', async () => {
    const api = installFakeApi({ loggedIn: true });
    renderApp('/');
    const picker = await openPicker();
    await chooseSam(picker);
    await userEvent.click(within(picker).getByRole('button', { name: 'Pick for me' }));
    await userEvent.click(await screen.findByRole('button', { name: 'Shuffle again' }));

    const posts = api.requests.filter((request) => request.path === '/circles/c-sam/picks');
    expect(posts.at(-1)?.body).toMatchObject({ exclude: ['w-1', 'w-333'] });
  });

  it('swaps a watched pick for a new one', async () => {
    const template = watchlists['c-sam']?.[0];
    if (!template) throw new Error('fixture missing');
    const extra = ['Paprika', 'Perfect Blue'].map((title, index) => ({
      ...template,
      id: `w-extra-${String(index)}`,
      addedAt: `2026-11-0${String(index + 1)}T20:00:00.000Z`,
      tags: [],
      movie: { ...template.movie, tmdbId: 7000 + index, title },
    }));
    const api = installFakeApi({
      loggedIn: true,
      watchlists: structuredClone({
        ...watchlists,
        'c-sam': [...(watchlists['c-sam'] ?? []), ...extra],
      }),
    });
    renderApp('/');
    const picker = await openPicker();
    await chooseSam(picker);
    await userEvent.click(within(picker).getByRole('button', { name: 'Pick for me' }));
    expect(await screen.findByRole('heading', { name: '3 picks for tonight' })).toBeInTheDocument();
    expect(screen.getAllByRole('article')).toHaveLength(3);

    await userEvent.click(screen.getByRole('button', { name: 'We watched it: Arrival' }));

    expect(await screen.findByRole('article', { name: 'Perfect Blue' })).toBeInTheDocument();
    expect(screen.queryByRole('article', { name: 'Arrival' })).not.toBeInTheDocument();
    expect(screen.getAllByRole('article')).toHaveLength(3);
    expect(within(picker).getByRole('button', { name: 'Quick view: Perfect Blue' })).toHaveFocus();
    expect(screen.getByRole('status')).toHaveTextContent(
      'Arrival marked as watched. New pick: Perfect Blue.',
    );
    expect(api.requests).toContainEqual({
      method: 'PATCH',
      path: '/watch-items/w-333',
      body: { status: 'watched' },
    });
  });

  it('removes a watched pick when nothing else fits', async () => {
    installFakeApi({ loggedIn: true });
    renderApp('/');
    const picker = await openPicker();
    await chooseSam(picker);
    await userEvent.click(within(picker).getByRole('button', { name: 'Pick for me' }));

    await userEvent.click(await screen.findByRole('button', { name: 'We watched it: Arrival' }));

    expect(
      await screen.findByRole('heading', { name: 'Your pick for tonight' }),
    ).toBeInTheDocument();
    expect(screen.queryByRole('article', { name: 'Arrival' })).not.toBeInTheDocument();
    expect(screen.getByRole('status')).toHaveTextContent(
      'Arrival marked as watched. No more movies fit right now.',
    );
  });

  it('offers to drop the time limit when nothing fits', async () => {
    installFakeApi({ loggedIn: true });
    renderApp('/');
    const picker = await openPicker();
    await chooseSam(picker);
    await userEvent.selectOptions(
      within(picker).getByRole('combobox', { name: 'Time' }),
      'Under 1.5 h',
    );
    await userEvent.click(within(picker).getByRole('button', { name: 'Pick for me' }));

    expect(
      await screen.findByRole('heading', { name: 'Nothing fits under 1.5 hours' }),
    ).toHaveFocus();
    await userEvent.click(screen.getByRole('button', { name: 'Ignore the time limit' }));

    expect(await screen.findByRole('heading', { name: '2 picks for tonight' })).toBeInTheDocument();
    expect(within(picker).getByRole('combobox', { name: 'Time' })).toHaveDisplayValue('Any length');
  });

  it('sends you to the list when there is nothing left to watch', async () => {
    installFakeApi({ loggedIn: true });
    renderApp('/');
    const picker = await openPicker();
    await userEvent.click(within(picker).getByRole('button', { name: 'Pick for me' }));

    expect(
      await screen.findByRole('heading', { name: 'Nothing left to watch in Just me' }),
    ).toBeInTheDocument();
    expect(screen.getByRole('link', { name: 'Add movies to the list' })).toHaveAttribute(
      'href',
      '/list?circle=c-personal',
    );
  });
});
