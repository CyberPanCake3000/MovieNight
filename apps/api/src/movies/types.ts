export interface MovieDetails {
  tmdbId: number;
  title: string;
  releaseYear: number | null;
  runtimeMin: number | null;
  genres: string[];
  posterPath: string | null;
  overview: string | null;
  tmdbRating: number | null;
}

export type MovieSearchResult = Omit<MovieDetails, 'runtimeMin'>;

export interface MovieProvider {
  readonly source: 'tmdb' | 'local';
  search(query: string): Promise<MovieSearchResult[]>;
  getDetails(tmdbId: number): Promise<MovieDetails | null>;
}

export class MovieProviderError extends Error {
  override readonly name = 'MovieProviderError';
}
