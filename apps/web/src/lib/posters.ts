const TMDB_IMAGE_BASE = 'https://image.tmdb.org/t/p';

export function posterUrl(
  posterPath: string | null,
  width: 'w342' | 'w500' = 'w342',
): string | null {
  return posterPath ? `${TMDB_IMAGE_BASE}/${width}${posterPath}` : null;
}
