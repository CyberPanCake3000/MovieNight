import { z } from 'zod';
import {
  MovieProviderError,
  type MovieDetails,
  type MovieProvider,
  type MovieSearchResult,
} from './types.js';

const TMDB_API = 'https://api.themoviedb.org/3';
const REQUEST_TIMEOUT_MS = 5000;

const GENRES: Record<number, string> = {
  28: 'Action',
  12: 'Adventure',
  16: 'Animation',
  35: 'Comedy',
  80: 'Crime',
  99: 'Documentary',
  18: 'Drama',
  10751: 'Family',
  14: 'Fantasy',
  36: 'History',
  27: 'Horror',
  10402: 'Music',
  9648: 'Mystery',
  10749: 'Romance',
  878: 'Science Fiction',
  10770: 'TV Movie',
  53: 'Thriller',
  10752: 'War',
  37: 'Western',
};

const baseMovie = z.object({
  id: z.number().int(),
  title: z.string(),
  release_date: z.string().optional().nullable(),
  poster_path: z.string().nullable(),
  overview: z.string().nullable().optional(),
  vote_average: z.number().optional(),
});

const searchResponse = z.object({
  results: z.array(baseMovie.extend({ genre_ids: z.array(z.number()).default([]) })),
});

const detailsResponse = baseMovie.extend({
  runtime: z.number().nullable().optional(),
  genres: z.array(z.object({ name: z.string() })).default([]),
});

function releaseYear(date: string | null | undefined): number | null {
  const year = Number(date?.slice(0, 4));
  return Number.isInteger(year) && year > 0 ? year : null;
}

function rating(voteAverage: number | undefined): number | null {
  return voteAverage === undefined ? null : Math.round(voteAverage * 10) / 10;
}

export class TmdbProvider implements MovieProvider {
  readonly source = 'tmdb';

  constructor(
    private readonly readToken: string,
    private readonly fetchFn: typeof fetch = fetch,
  ) {}

  async search(query: string): Promise<MovieSearchResult[]> {
    const params = new URLSearchParams({ query, include_adult: 'false', language: 'en-US' });
    const body = searchResponse.parse(await this.request(`/search/movie?${params.toString()}`));
    return body.results.map((movie) => ({
      tmdbId: movie.id,
      title: movie.title,
      releaseYear: releaseYear(movie.release_date),
      genres: movie.genre_ids.flatMap((id) => GENRES[id] ?? []),
      posterPath: movie.poster_path,
      overview: movie.overview ?? null,
      tmdbRating: rating(movie.vote_average),
    }));
  }

  async getDetails(tmdbId: number): Promise<MovieDetails | null> {
    const body = await this.request(`/movie/${tmdbId}?language=en-US`);
    if (body === null) return null;
    const movie = detailsResponse.parse(body);
    return {
      tmdbId: movie.id,
      title: movie.title,
      releaseYear: releaseYear(movie.release_date),
      runtimeMin: movie.runtime && movie.runtime > 0 ? movie.runtime : null,
      genres: movie.genres.map((genre) => genre.name),
      posterPath: movie.poster_path,
      overview: movie.overview ?? null,
      tmdbRating: rating(movie.vote_average),
    };
  }

  private async request(path: string): Promise<unknown> {
    let response: Response;
    try {
      response = await this.fetchFn(`${TMDB_API}${path}`, {
        headers: { Authorization: `Bearer ${this.readToken}`, Accept: 'application/json' },
        signal: AbortSignal.timeout(REQUEST_TIMEOUT_MS),
      });
    } catch (error) {
      throw new MovieProviderError('TMDB is unreachable', { cause: error });
    }
    if (response.status === 404) return null;
    if (!response.ok) {
      throw new MovieProviderError(`TMDB responded with ${response.status}`);
    }
    return response.json();
  }
}
