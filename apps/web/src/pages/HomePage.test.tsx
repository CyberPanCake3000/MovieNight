import { screen, within } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { describe, expect, it } from 'vitest';
import { installFakeApi } from '../test/fakeApi';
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

  it('marks a pick as watched in the list', async () => {
    const api = installFakeApi({ loggedIn: true });
    renderApp('/');
    const picker = await openPicker();
    await chooseSam(picker);
    await userEvent.click(within(picker).getByRole('button', { name: 'Pick for me' }));

    await userEvent.click(await screen.findByRole('button', { name: 'We watched it: Arrival' }));

    expect(await screen.findByText('Marked as watched')).toBeInTheDocument();
    expect(api.requests).toContainEqual({
      method: 'PATCH',
      path: '/watch-items/w-333',
      body: { status: 'watched' },
    });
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
