import type { ProxyEndpointHealth } from "@asobeast/shared";
import { englishAdmin } from "@/lib/admin-text";

export interface ProxyRefusal {
  status: number;
  endpoints: number;
  sentence: string;
}

function refusalKey(status: number) {
  return status === 402
    ? "refusal.quota"
    : status === 407
      ? "refusal.credentials"
      : "refusal.other";
}

export function proxyRefusals(
  endpoints: readonly ProxyEndpointHealth[],
  { t, count } = englishAdmin,
): ProxyRefusal[] {
  const refused = new Map<number, Set<string>>();
  for (const { endpointId, lastRefusalStatus } of endpoints) {
    if (lastRefusalStatus == null) continue;
    const ids = refused.get(lastRefusalStatus) ?? new Set<string>();
    ids.add(endpointId);
    refused.set(lastRefusalStatus, ids);
  }
  return [...refused]
    .map(([status, ids]) => ({
      status,
      endpoints: ids.size,
      sentence: t(refusalKey(status), {
        ...count(ids.size),
        status: String(status),
      }),
    }))
    .sort((a, b) => b.endpoints - a.endpoints || a.status - b.status);
}
