export type NumericRange = readonly [number, number];

export function areNumericRangesEqual(
  a: NumericRange | null | undefined,
  b: NumericRange | null | undefined,
): boolean {
  if (a === b) return true;
  if (!a || !b) return false;
  return a[0] === b[0] && a[1] === b[1];
}
