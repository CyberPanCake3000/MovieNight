import { localCatalog } from './catalog.js';
import { LocalCatalogProvider } from './local-catalog-provider.js';
import { TmdbProvider } from './tmdb-provider.js';
import type { MovieProvider } from './types.js';

export function createMovieProvider(tmdbReadToken: string | undefined): MovieProvider {
  return tmdbReadToken ? new TmdbProvider(tmdbReadToken) : new LocalCatalogProvider(localCatalog);
}
