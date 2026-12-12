export function toTagSlug(label: string): string {
  return label
    .normalize('NFKC')
    .trim()
    .toLowerCase()
    .replace(/&/g, ' and ')
    .replace(/[^\p{L}\p{N}]+/gu, '-')
    .replace(/^-+|-+$/g, '');
}

export const DEFAULT_TAG_LABELS = [
  'Feel-good',
  'Mind-bending',
  'Rewatch',
  'Date night',
  'Light & easy',
  'Cozy',
  'Dark',
  'Tearjerker',
] as const;
