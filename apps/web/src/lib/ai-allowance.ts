import type { AiAllowanceDetail, AiCallUsage } from "@asobeast/shared";

export function aiAllowanceSpent(usage: AiCallUsage | undefined): boolean {
  return (
    usage !== undefined && usage.limit !== null && usage.used >= usage.limit
  );
}

export interface AiRenewalCopy {
  resetsAt: string;
  trial: boolean;
}

export function aiUsageNote(
  usage: AiCallUsage,
  trialing = false,
): AiRenewalCopy | undefined {
  if (usage.limit === 0) return undefined;
  return { resetsAt: usage.resetsAt, trial: trialing };
}

export type AiCallsLeftCopy =
  | { kind: "none" }
  | { kind: "spent"; resetsAt: string }
  | { kind: "left"; remaining: number; limit: number };

export function aiCallsLeftCopy(usage: AiCallUsage): AiCallsLeftCopy | null {
  if (usage.limit === null) return null;
  if (usage.limit === 0) return { kind: "none" };
  if (aiAllowanceSpent(usage)) {
    return { kind: "spent", resetsAt: usage.resetsAt };
  }
  return {
    kind: "left",
    remaining: usage.limit - usage.used,
    limit: usage.limit,
  };
}

export type AiAllowanceRefusalCopy =
  { kind: "none" } | { kind: "limit"; limit: number; resetsAt: string };

export function aiAllowanceRefusal(
  detail: AiAllowanceDetail,
): AiAllowanceRefusalCopy {
  return detail.limit === 0
    ? { kind: "none" }
    : {
        kind: "limit",
        limit: detail.limit,
        resetsAt: detail.resetsAt,
      };
}
