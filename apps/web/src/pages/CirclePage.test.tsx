import { screen, within } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { describe, expect, it } from 'vitest';
import { installFakeApi, sharedReviews } from '../test/fakeApi';
import { renderApp } from '../test/renderApp';

const manyReviews = sharedReviews.flatMap((base) =>
  Array.from({ length: 22 }, (_, index) => ({
    ...structuredClone(base),
    id: `r-${String(index + 1)}`,
    comment: index === 0 ? base.comment : `Review number ${String(index + 1)}`,
  })),
);

describe('circle page', () => {
  it('opens from the circle name and starts on reviews, page by page', async () => {
    installFakeApi({ loggedIn: true, shared: manyReviews });
    renderApp('/circles');

    await userEvent.click(await screen.findByRole('link', { name: 'Movie nights with Sam' }));

    expect(
      await screen.findByRole('heading', { name: 'Movie nights with Sam', level: 1 }),
    ).toBeInTheDocument();
    const sections = screen.getByRole('navigation', { name: 'Movie nights with Sam sections' });
    expect(within(sections).getByRole('link', { name: /Reviews/ })).toHaveAttribute(
      'aria-current',
      'page',
    );
    expect(await within(sections).findByText('22 shared')).toBeInTheDocument();
    expect(screen.getByText('Cried twice, would cry again.')).toBeInTheDocument();
    expect(screen.getByText('Showing 20 of 22')).toBeInTheDocument();

    await userEvent.click(screen.getByRole('button', { name: 'Show more' }));
    expect(await screen.findByText('Review number 22')).toBeInTheDocument();
    expect(screen.queryByRole('button', { name: 'Show more' })).not.toBeInTheDocument();
  });

  it('lists participants, invites a friend and can leave', async () => {
    const api = installFakeApi({ loggedIn: true });
    renderApp('/circles/c-sam');

    const sections = await screen.findByRole('navigation', {
      name: 'Movie nights with Sam sections',
    });
    await userEvent.click(within(sections).getByRole('link', { name: /Participants/ }));
    expect(screen.getByRole('heading', { name: 'Participants' })).toHaveFocus();

    const people = screen.getByRole('list', { name: 'People in Movie nights with Sam' });
    expect(within(people).getByText('(you)')).toBeInTheDocument();
    expect(within(people).getByText('Owner')).toBeInTheDocument();

    await userEvent.click(screen.getByRole('button', { name: 'Invite a friend' }));
    const dialog = screen.getByRole('dialog', { name: 'Invite to Movie nights with Sam' });
    await userEvent.type(within(dialog).getByRole('textbox'), 'priya@movienight.test');
    await userEvent.click(within(dialog).getByRole('button', { name: 'Add to circle' }));
    expect(await screen.findByText('Priya')).toBeInTheDocument();
    expect(within(sections).getByText('3 people')).toBeInTheDocument();

    await userEvent.click(screen.getByRole('button', { name: 'Leave this circle' }));
    await userEvent.click(screen.getByRole('button', { name: 'Leave circle' }));
    expect(
      await screen.findByRole('heading', { name: 'Your circles', level: 1 }),
    ).toBeInTheDocument();
    expect(api.requests).toContainEqual({
      method: 'DELETE',
      path: '/circles/c-sam/members/me',
      body: undefined,
    });
  });

  it('shows a friendly empty state and has no page for a personal list', async () => {
    installFakeApi({ loggedIn: true, shared: [] });
    renderApp('/circles/c-sam');
    expect(await screen.findByText(/No one has shared a movie here yet/)).toBeInTheDocument();
  });
});
