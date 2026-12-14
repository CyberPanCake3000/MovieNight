import { assertCircleMember } from '../circles/access.js';
import type { Database } from '../db/index.js';
import { listUnwatched } from '../watchlist/service.js';
import { pickMovies } from './pick.js';

export const PICK_COUNT = 3;

export interface PickRequest {
  moods: string[];
  maxRuntime: 90 | 120 | null;
  exclude: string[];
}

export async function pickForCircle(
  db: Database,
  userId: string,
  circleId: string,
  request: PickRequest,
) {
  await assertCircleMember(db, circleId, userId);
  const items = await listUnwatched(db, circleId);
  const result = pickMovies(items, {
    ...request,
    count: PICK_COUNT,
    now: new Date(),
    random: Math.random,
  });
  return {
    picks: result.picks.map(({ item, matchedTags }) => ({ item, matchedTags })),
    unwatched: result.unwatched,
    fitting: result.fitting,
  };
}
