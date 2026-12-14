const shortDate = new Intl.DateTimeFormat('en-GB', {
  day: 'numeric',
  month: 'short',
  year: 'numeric',
});

export function formatShortDate(iso: string): string {
  return shortDate.format(new Date(iso));
}
