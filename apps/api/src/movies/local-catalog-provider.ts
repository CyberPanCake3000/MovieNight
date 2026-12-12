import type { MovieDetails, MovieProvider, MovieSearchResult } from './types.js';

const MAX_RESULTS = 20;

function normalize(text: string): string {
  return text
    .normalize('NFD')
    .replace(/\p{Diacritic}/gu, '')
    .toLowerCase();
}

function toSearchResult({ runtimeMin: _runtime, ...rest }: MovieDetails): MovieSearchResult {
  return rest;
}

export class LocalCatalogProvider implements MovieProvider {
  readonly source = 'local';
  private readonly byId: Map<number, MovieDetails>;

  constructor(private readonly catalog: readonly MovieDetails[]) {
    this.byId = new Map(catalog.map((movie) => [movie.tmdbId, movie]));
  }

  search(query: string): Promise<MovieSearchResult[]> {
    const needle = normalize(query.trim());
    const results = this.catalog
      .filter((movie) => normalize(movie.title).includes(needle))
      .sort((a, b) => (b.tmdbRating ?? 0) - (a.tmdbRating ?? 0))
      .slice(0, MAX_RESULTS)
      .map(toSearchResult);
    return Promise.resolve(results);
  }

  getDetails(tmdbId: number): Promise<MovieDetails | null> {
    return Promise.resolve(this.byId.get(tmdbId) ?? null);
  }
}
