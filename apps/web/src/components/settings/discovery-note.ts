import type { DiscoveryBudget } from "@asobeast/shared";

export function discoveryNote(
  discovery: DiscoveryBudget | undefined,
  wording: (checks: number, requests: number) => string,
): string | null {
  if (!discovery || discovery.checksPerWeek === 0) return null;
  return wording(discovery.checksPerWeek, discovery.requestsPerWeek);
}
