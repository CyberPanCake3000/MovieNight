import type { TagDto } from '../tags/service.js';
import type { WatchItemDto } from '../watchlist/service.js';

export interface PickOptions {
  moods: string[];
  maxRuntime: number | null;
  exclude: string[];
  count: number;
  now: Date;
  random: () => number;
}

export interface Pick {
  item: WatchItemDto;
  matchedTags: TagDto[];
  score: number;
}

export interface PickResult {
  picks: Pick[];
  unwatched: number;
  fitting: number;
}

const DAY_MS = 24 * 60 * 60 * 1000;
const SHORTLIST_SIZE = 10;

export function fitsTime(item: WatchItemDto, maxRuntime: number | null): boolean {
  if (maxRuntime === null) return true;
  return item.movie.runtimeMin !== null && item.movie.runtimeMin <= maxRuntime;
}

export function scoreItem(
  item: WatchItemDto,
  moods: string[],
  now: Date,
): { score: number; matchedTags: TagDto[] } {
  const matchedTags = item.tags.filter((tag) => moods.includes(tag.slug));
  const moodScore = moods.length > 0 ? matchedTags.length / moods.length : 0;
  const ratingScore = (item.movie.tmdbRating ?? 6) / 10;
  const daysWaiting = (now.getTime() - item.addedAt.getTime()) / DAY_MS;
  const waitingScore = Math.min(Math.max(daysWaiting, 0) / 60, 1);
  return { score: 3 * moodScore + ratingScore + 0.5 * waitingScore, matchedTags };
}

function weightedTake<T extends { score: number }>(
  pool: T[],
  count: number,
  random: () => number,
): T[] {
  const remaining = [...pool];
  const taken: T[] = [];
  while (taken.length < count && remaining.length > 0) {
    const weights = remaining.map((entry) => entry.score ** 2 + 0.05);
    const total = weights.reduce((sum, weight) => sum + weight, 0);
    let target = random() * total;
    let index = weights.findIndex((weight) => (target -= weight) < 0);
    if (index === -1) index = remaining.length - 1;
    taken.push(...remaining.splice(index, 1));
  }
  return taken;
}

export function pickMovies(items: WatchItemDto[], options: PickOptions): PickResult {
  const unwatched = items.filter((item) => item.status === 'to_watch');
  const fitting = unwatched.filter((item) => fitsTime(item, options.maxRuntime));
  const fresh = fitting.filter((item) => !options.exclude.includes(item.id));
  const pool = (fresh.length > 0 ? fresh : fitting)
    .map((item) => ({ item, ...scoreItem(item, options.moods, options.now) }))
    .sort((a, b) => b.score - a.score || a.item.id.localeCompare(b.item.id))
    .slice(0, Math.max(SHORTLIST_SIZE, options.count));

  return {
    picks: weightedTake(pool, options.count, options.random),
    unwatched: unwatched.length,
    fitting: fitting.length,
  };
}
