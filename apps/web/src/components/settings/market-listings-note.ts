export function marketListingsNote(
  count: number | undefined,
  wording: (count: number) => string,
): string | null {
  if (count === undefined || count === 0) return null;
  return wording(count);
}

export function localizationsNote(
  count: number | undefined,
  wording: (count: number) => string,
): string | null {
  if (count === undefined || count === 0) return null;
  return wording(count);
}
