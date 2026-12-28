import { Prisma } from '@prisma/client';
import type {
  AppTweakBalance,
  AppTweakBudgetBlockCode,
  AppTweakBudgetPeriod,
  AppTweakCredits,
} from '@asobeast/shared';
import {
  providerCredits,
  invalidResponse,
  record,
  utcDay,
} from './provider-shapes';

export const ZERO = new Prisma.Decimal(0);
export const credit = (value: Prisma.Decimal | number): AppTweakCredits =>
  new Prisma.Decimal(value).toFixed() as AppTweakCredits;
export const nonnegative = (value: Prisma.Decimal) =>
  Prisma.Decimal.max(ZERO, value);

export interface Balance {
  balanceMonthlyCredits: Prisma.Decimal;
  balanceExtraCredits: Prisma.Decimal;
  balanceCheckedAt: Date;
  nextRenewalAt: Date | null;
}

export function parseBalance(result: unknown, now = new Date()): Balance {
  const data = record(result);
  const raw = data.next_renewal_date;
  const nextRenewalAt =
    raw == null
      ? null
      : typeof raw === 'string'
        ? new Date(raw)
        : invalidResponse();
  if (nextRenewalAt && !Number.isFinite(+nextRenewalAt)) invalidResponse();
  return {
    balanceMonthlyCredits: providerCredits(data.current_monthly_api_credits),
    balanceExtraCredits: providerCredits(data.additional_api_credits),
    balanceCheckedAt: now,
    nextRenewalAt,
  };
}

export function balanceView(
  row: { [K in keyof Balance]: Balance[K] | null } | null,
): AppTweakBalance | null {
  if (
    !row?.balanceCheckedAt ||
    !row.balanceMonthlyCredits ||
    !row.balanceExtraCredits
  )
    return null;
  return {
    monthlyCredits: credit(row.balanceMonthlyCredits),
    extraCredits: credit(row.balanceExtraCredits),
    remainingCredits: credit(
      row.balanceMonthlyCredits.plus(row.balanceExtraCredits),
    ),
    checkedAt: row.balanceCheckedAt.toISOString(),
    nextRenewalAt: row.nextRenewalAt?.toISOString() ?? null,
  };
}

export function windows(now: Date) {
  const day = utcDay(now);
  const month = new Date(Date.UTC(day.getUTCFullYear(), day.getUTCMonth(), 1));
  const tomorrow = new Date(+day + 86_400_000);
  const nextMonth = new Date(
    Date.UTC(day.getUTCFullYear(), day.getUTCMonth() + 1, 1),
  );
  return { day, month, tomorrow, nextMonth };
}

export interface Meter {
  todayUsed: Prisma.Decimal;
  monthUsed: Prisma.Decimal;
  held: Prisma.Decimal;
}

export interface Limits {
  perRequestCredits: Prisma.Decimal.Value;
  dailyCredits: Prisma.Decimal.Value;
  monthlyCredits: Prisma.Decimal.Value;
  minimumBalanceCredits: Prisma.Decimal.Value | null;
}

export function budgetBlocks(
  limits: Limits,
  meter: Meter,
  balance: AppTweakBalance | null,
  request: number,
  accountRequired = request,
): AppTweakBudgetBlockCode[] {
  if (request === 0) return [];
  const blocked: AppTweakBudgetBlockCode[] = [];
  if (new Prisma.Decimal(limits.perRequestCredits).lt(request))
    blocked.push('REQUEST_BUDGET_EXCEEDED');
  if (
    new Prisma.Decimal(limits.dailyCredits).lt(
      meter.todayUsed.plus(meter.held).plus(request),
    )
  )
    blocked.push('DAILY_BUDGET_EXCEEDED');
  if (
    new Prisma.Decimal(limits.monthlyCredits).lt(
      meter.monthUsed.plus(meter.held).plus(request),
    )
  )
    blocked.push('MONTHLY_BUDGET_EXCEEDED');
  if (
    !balance ||
    new Prisma.Decimal(balance.remainingCredits).lt(
      meter.held.plus(accountRequired).plus(limits.minimumBalanceCredits ?? 0),
    )
  )
    blocked.push('ACCOUNT_BALANCE_TOO_LOW');
  return blocked;
}

export function period(
  used: Prisma.Decimal,
  held: Prisma.Decimal,
  limit: Prisma.Decimal.Value,
  resetsAt: Date,
): AppTweakBudgetPeriod {
  return {
    usedCredits: credit(used),
    reservedCredits: credit(held),
    remainingCredits: credit(
      nonnegative(new Prisma.Decimal(limit).minus(used).minus(held)),
    ),
    resetsAt: resetsAt.toISOString(),
  };
}
