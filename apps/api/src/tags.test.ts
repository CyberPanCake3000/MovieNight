import { describe, expect, it } from 'vitest';
import { toTagSlug } from './tags.js';

describe('toTagSlug', () => {
  it.each([
    ['Feel-good', 'feel-good'],
    ['Date night ', 'date-night'],
    ['Light & easy', 'light-and-easy'],
    ['Sci-Fi', 'sci-fi'],
    ['To my mom', 'to-my-mom'],
  ])('turns %j into %j', (label, slug) => {
    expect(toTagSlug(label)).toBe(slug);
  });

  it('returns an empty string when nothing is left', () => {
    expect(toTagSlug(' !!! ')).toBe('');
  });
});
