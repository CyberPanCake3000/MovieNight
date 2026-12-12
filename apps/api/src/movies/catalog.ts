import catalogJson from './catalog.json' with { type: 'json' };
import type { MovieDetails } from './types.js';

export const localCatalog: readonly MovieDetails[] = catalogJson;
