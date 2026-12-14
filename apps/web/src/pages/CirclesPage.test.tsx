import { screen, within } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { describe, expect, it } from 'vitest';
import { installFakeApi } from '../test/fakeApi';
import { renderApp } from '../test/renderApp';

async function card(name: string) {
  const heading = await screen.findByRole('heading', { name, level: 2 });
  const item = heading.closest('li');
  if (!item) throw new Error(`no card for ${name}`);
  return item;
}

describe('Your circles', () => {
  it('shows each circle with its people and list', async () => {
    installFakeApi({ loggedIn: true });
    renderApp('/circles');

    const sam = await card('Movie nights with Sam');
    expect(within(sam).getByText('You, Sam')).toBeInTheDocument();
    expect(within(sam).getByText('2 movies to watch · 1 watched')).toBeInTheDocument();
    expect(within(sam).getByText('Owner')).toBeInTheDocument();
    expect(
      within(sam).getByRole('link', { name: 'Open list: Movie nights with Sam' }),
    ).toHaveAttribute('href', '/list?circle=c-sam');

    const personal = await card('Just me');
    expect(within(personal).getByText('No movies yet')).toBeInTheDocument();
    expect(within(personal).queryByRole('button')).not.toBeInTheDocument();
    expect(screen.getByText('2 circles')).toBeInTheDocument();
  });

  it('creates a circle and focuses it', async () => {
    const api = installFakeApi({ loggedIn: true });
    renderApp('/circles');
    await userEvent.click(await screen.findByRole('button', { name: 'New circle' }));

    const dialog = screen.getByRole('dialog', { name: 'New circle' });
    const field = within(dialog).getByRole('textbox', { name: 'Circle name' });
    expect(field).toHaveFocus();
    await userEvent.click(within(dialog).getByRole('button', { name: 'Create circle' }));
    expect(within(dialog).getByText('Give your circle a name.')).toBeInTheDocument();

    await userEvent.type(field, 'Horror Fridays');
    await userEvent.click(within(dialog).getByRole('button', { name: 'Create circle' }));

    expect(await screen.findByRole('heading', { name: 'Horror Fridays' })).toHaveFocus();
    expect(api.requests).toContainEqual({
      method: 'POST',
      path: '/circles',
      body: { name: 'Horror Fridays' },
    });
    expect(screen.getByRole('status')).toHaveTextContent('Circle Horror Fridays created.');
  });

  it('invites a friend by email and explains when that is not possible', async () => {
    installFakeApi({ loggedIn: true });
    renderApp('/circles');
    const sam = await card('Movie nights with Sam');
    await userEvent.click(
      within(sam).getByRole('button', { name: 'Invite a friend to Movie nights with Sam' }),
    );

    const dialog = screen.getByRole('dialog', { name: 'Invite to Movie nights with Sam' });
    const field = within(dialog).getByRole('textbox', { name: 'Friend’s email' });
    await userEvent.type(field, 'nobody@example.com');
    await userEvent.click(within(dialog).getByRole('button', { name: 'Add to circle' }));
    expect(
      await within(dialog).findByText('No one with this email uses Movie Night yet.'),
    ).toBeInTheDocument();
    expect(field).toHaveAccessibleDescription('No one with this email uses Movie Night yet.');

    await userEvent.clear(field);
    await userEvent.type(field, 'sam@movienight.test');
    await userEvent.click(within(dialog).getByRole('button', { name: 'Add to circle' }));
    expect(
      await within(dialog).findByText('This person is already in the circle.'),
    ).toBeInTheDocument();

    await userEvent.clear(field);
    await userEvent.type(field, 'Priya@movienight.test');
    await userEvent.click(within(dialog).getByRole('button', { name: 'Add to circle' }));

    expect(await within(sam).findByText('You, Sam, Priya')).toBeInTheDocument();
    expect(screen.getByRole('status')).toHaveTextContent('Priya joined Movie nights with Sam.');
  });

  it('asks before leaving a circle', async () => {
    const api = installFakeApi({ loggedIn: true });
    renderApp('/circles');
    const sam = await card('Movie nights with Sam');

    await userEvent.click(within(sam).getByRole('button', { name: 'Leave Movie nights with Sam' }));
    const dialog = screen.getByRole('dialog', { name: 'Leave Movie nights with Sam?' });
    expect(within(dialog).getByRole('button', { name: 'Stay' })).toHaveFocus();
    await userEvent.click(within(dialog).getByRole('button', { name: 'Stay' }));
    expect(api.requests.some((request) => request.method === 'DELETE')).toBe(false);

    await userEvent.click(within(sam).getByRole('button', { name: 'Leave Movie nights with Sam' }));
    await userEvent.click(screen.getByRole('button', { name: 'Leave circle' }));

    expect(await screen.findByText('1 circle')).toBeInTheDocument();
    expect(
      screen.queryByRole('heading', { name: 'Movie nights with Sam' }),
    ).not.toBeInTheDocument();
    expect(screen.getByRole('heading', { name: 'Your circles', level: 1 })).toHaveFocus();
    expect(api.requests).toContainEqual({
      method: 'DELETE',
      path: '/circles/c-sam/members/me',
      body: undefined,
    });
  });
});
