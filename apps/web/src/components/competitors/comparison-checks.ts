import type { KeywordComparisonRow } from "@asobeast/shared";

export const isChecked = (
  row: Pick<KeywordComparisonRow, "unchecked">,
  appId: string,
): boolean => row.unchecked?.includes(appId) !== true;

export function effectivePosition(
  row: KeywordComparisonRow,
  appId: string,
  native: number | null,
): number | null {
  const fused = row.appTweak?.ranks[appId];
  if (!fused) return native;
  return fused.value?.state === "ranked" ? fused.value.position : null;
}

export function effectiveChecked(
  row: KeywordComparisonRow,
  appId: string,
): boolean {
  const fused = row.appTweak?.ranks[appId];
  if (!fused) return isChecked(row, appId);
  return fused.value !== null && fused.value.state !== "no_data";
}
