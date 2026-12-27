import type { BudgetCompletion } from "@asobeast/shared";

const MINUTES_PER_HOUR = 60;

export type BudgetCompletionMessageKey =
  | "budgetCompletionNothing"
  | "budgetCompletionStartOnly"
  | "budgetCompletionWithinMinute"
  | "budgetCompletionFinishOne"
  | "budgetCompletionFinishOther";

export interface BudgetCompletionMessage {
  key: BudgetCompletionMessageKey;
  startsAt: string;
  finishAt: string | null;
  hours: number | null;
}

export function budgetCompletionMessage(
  { startsAt, completesAt, hours }: BudgetCompletion,
  totalRequests: number,
): BudgetCompletionMessage | null {
  if (startsAt === null) return null;

  const base = { startsAt, finishAt: completesAt, hours };
  if (totalRequests === 0) {
    return { ...base, key: "budgetCompletionNothing" };
  }
  if (completesAt === null || hours === null) {
    return { ...base, key: "budgetCompletionStartOnly" };
  }
  if (hours * MINUTES_PER_HOUR < 1) {
    return { ...base, key: "budgetCompletionWithinMinute" };
  }

  return {
    ...base,
    key:
      hours === 1 ? "budgetCompletionFinishOne" : "budgetCompletionFinishOther",
  };
}
