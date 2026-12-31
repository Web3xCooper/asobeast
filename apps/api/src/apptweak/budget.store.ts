import { Injectable } from '@nestjs/common';
import type {
  ExternalDataBudget,
  ExternalDataConnection,
  Prisma,
} from '@prisma/client';
import {
  APPTWEAK_BUDGET_DEFAULTS,
  type AppTweakBudgetSettings,
  type AppTweakBudgetUpdateRequest,
  type AppTweakBudgetResponse,
  type AppTweakErrorCode,
  type AppTweakMetric,
} from '@asobeast/shared';
import { WorkspaceContext } from '../common/tenancy/workspace-context';
import { PrismaService } from '../prisma/prisma.service';
import {
  balanceView,
  credit,
  period,
  windows,
  ZERO,
  type Meter,
} from './credits';
import { AppTweakError } from './errors';

const BUDGET_LOCK = 1_094_343_508;

export async function lockBudget(
  tx: Prisma.TransactionClient,
  workspaceId: string,
) {
  await tx.$executeRaw`SELECT pg_advisory_xact_lock(${BUDGET_LOCK}::int, hashtext(${workspaceId}))`;
}
export const MAX_QUEUE_AGE_MS = 10 * 60_000;
export const MAX_RUN_AGE_MS = 10 * 60_000;
export const RECONCILIATION_HOLD_MS = 24 * 60 * 60_000;

export function holdCutoff(now: Date): Date {
  return new Date(+now - RECONCILIATION_HOLD_MS);
}

export interface BudgetState {
  budget: ExternalDataBudget | null;
  connection: ExternalDataConnection | null;
}

export async function stateOf(
  tx: Prisma.TransactionClient,
): Promise<BudgetState> {
  const row = await tx.externalDataBudget.findFirst({
    include: { activeConnection: true },
  });
  if (!row) return { budget: null, connection: null };
  const { activeConnection, ...budget } = row;
  return {
    budget,
    connection:
      activeConnection?.status === 'disconnected' ? null : activeConnection,
  };
}

export const settingsOf = (
  budget: ExternalDataBudget | null,
): AppTweakBudgetSettings =>
  budget
    ? {
        paidCallsPaused: budget.paidCallsPaused,
        volumeEnabled: budget.volumeEnabled,
        difficultyEnabled: budget.difficultyEnabled,
        keywordRankingsEnabled: budget.keywordRankingsEnabled,
        keywordSuggestionsEnabled: budget.keywordSuggestionsEnabled,
        downloadEstimatesEnabled: false,
        revenueEstimatesEnabled: false,
        perRequestCredits: credit(budget.perRequestCredits),
        dailyCredits: credit(budget.dailyCredits),
        monthlyCredits: credit(budget.monthlyCredits),
        minimumBalanceCredits: budget.minimumBalanceCredits
          ? credit(budget.minimumBalanceCredits)
          : null,
        dailyWarningPercent: budget.dailyWarningPercent,
        keywordMetricsTtlSeconds: budget.keywordMetricsTtlSeconds,
        keywordRankingsTtlSeconds: budget.keywordRankingsTtlSeconds,
        keywordSuggestionsTtlSeconds: budget.keywordSuggestionsTtlSeconds,
        emptyResultTtlSeconds: budget.emptyResultTtlSeconds,
      }
    : APPTWEAK_BUDGET_DEFAULTS;

const CAPABILITY = {
  volume: 'volumeEnabled',
  difficulty: 'difficultyEnabled',
  rank: 'keywordRankingsEnabled',
  suggested_keywords: 'keywordSuggestionsEnabled',
} as const;

export function checkEnabled(
  budget: ExternalDataBudget | null,
  metrics: AppTweakMetric[],
): void {
  const settings = settingsOf(budget);
  if (settings.paidCallsPaused) throw new AppTweakError('PAID_CALLS_PAUSED');
  if (metrics.some((metric) => !settings[CAPABILITY[metric]]))
    throw new AppTweakError('CAPABILITY_DISABLED');
}

@Injectable()
export class BudgetStore {
  constructor(
    private readonly prisma: PrismaService,
    private readonly workspace: WorkspaceContext,
  ) {}

  locked<T>(
    run: (tx: Prisma.TransactionClient, workspaceId: string) => Promise<T>,
  ): Promise<T> {
    const workspaceId = this.workspace.require(
      'an AppTweak budget transaction',
    );
    return this.prisma.withTransaction(async (tx) => {
      await lockBudget(tx, workspaceId);
      return run(tx, workspaceId);
    });
  }

  read(): Promise<AppTweakBudgetResponse> {
    return this.prisma.withTransaction((tx) => this.view(tx));
  }

  update(
    input: AppTweakBudgetUpdateRequest,
  ): Promise<{ result: AppTweakBudgetResponse; cancelledIds: string[] }> {
    return this.locked(async (tx, workspaceId) => {
      const { budget } = await stateOf(tx);
      const data = {
        ...input,
        downloadEstimatesEnabled: false,
        revenueEstimatesEnabled: false,
      };
      if (budget) await tx.externalDataBudget.updateMany({ data });
      else
        await tx.externalDataBudget.create({ data: { workspaceId, ...data } });
      const disabled = (
        Object.entries(CAPABILITY) as [
          AppTweakMetric,
          (typeof CAPABILITY)[AppTweakMetric],
        ][]
      )
        .filter(
          ([, capability]) =>
            input[capability] === false && budget?.[capability],
        )
        .map(([metric]) => metric);
      const cancelledIds = input.paidCallsPaused
        ? await cancelPending(tx, 'PAID_CALLS_PAUSED')
        : await cancelDisabled(tx, disabled);
      return { result: await this.view(tx), cancelledIds };
    });
  }

  private async view(
    tx: Prisma.TransactionClient,
  ): Promise<AppTweakBudgetResponse> {
    const now = new Date();
    const { budget, connection } = await stateOf(tx);
    const meter = await meterOf(tx, now);
    const { tomorrow, nextMonth } = windows(now);
    const settings = settingsOf(budget);
    return {
      settings,
      balance: balanceView(connection),
      today: period(
        meter.todayUsed,
        meter.held,
        settings.dailyCredits,
        tomorrow,
      ),
      month: period(
        meter.monthUsed,
        meter.held,
        settings.monthlyCredits,
        nextMonth,
      ),
    };
  }
}

export async function meterOf(
  tx: Prisma.TransactionClient,
  now: Date,
  except?: string,
): Promise<Meter> {
  const { day, month } = windows(now);
  const parent = {
    kind: 'refresh' as const,
    id: except ? { not: except } : undefined,
  };
  const today = await tx.externalDataUsage.aggregate({
    where: { ...parent, reservedAt: { gte: day } },
    _sum: { actualCredits: true },
  });
  const monthly = await tx.externalDataUsage.aggregate({
    where: { ...parent, reservedAt: { gte: month } },
    _sum: { actualCredits: true },
  });
  const held = await tx.externalDataUsage.aggregate({
    where: {
      ...parent,
      reservedCredits: { gt: 0 },
      OR: [
        { status: { not: 'reconciliation_required' } },
        { reservedAt: { gt: holdCutoff(now) } },
      ],
    },
    _sum: { reservedCredits: true },
  });
  const freeToday = await tx.externalDataUsage.aggregate({
    where: { kind: 'request', refreshId: null, createdAt: { gte: day } },
    _sum: { actualCredits: true },
  });
  const freeMonth = await tx.externalDataUsage.aggregate({
    where: { kind: 'request', refreshId: null, createdAt: { gte: month } },
    _sum: { actualCredits: true },
  });
  return {
    todayUsed: (today._sum.actualCredits ?? ZERO).plus(
      freeToday._sum.actualCredits ?? ZERO,
    ),
    monthUsed: (monthly._sum.actualCredits ?? ZERO).plus(
      freeMonth._sum.actualCredits ?? ZERO,
    ),
    held: held._sum.reservedCredits ?? ZERO,
  };
}

export async function cancelPending(
  tx: Prisma.TransactionClient,
  code: AppTweakErrorCode,
  only?: string[],
): Promise<string[]> {
  const now = new Date();
  const where = {
    kind: 'refresh' as const,
    status: 'queued' as const,
    id: only ? { in: only } : undefined,
  };
  const queued = await tx.externalDataUsage.findMany({
    where,
    select: { id: true },
  });
  const ids = queued.map(({ id }) => id);
  const pending = only ?? ids;
  await tx.externalDataUsage.updateMany({
    where: { ...where, id: { in: ids } },
    data: {
      status: 'cancelled',
      reservedCredits: ZERO,
      actualCredits: ZERO,
      settledAt: now,
      errorCode: code,
    },
  });
  await tx.externalDataUsage.updateMany({
    where: {
      kind: 'request',
      status: 'reserved',
      refreshId: only ? { in: pending } : { not: null },
    },
    data: {
      status: 'cancelled',
      reservedCredits: ZERO,
      actualCredits: ZERO,
      settledAt: now,
      errorCode: code,
    },
  });
  if (!only)
    await tx.externalDataUsage.updateMany({
      where: { kind: 'refresh', status: 'estimated' },
      data: { status: 'cancelled', errorCode: code, settledAt: now },
    });
  return ids;
}

async function cancelDisabled(
  tx: Prisma.TransactionClient,
  metrics: AppTweakMetric[],
): Promise<string[]> {
  if (!metrics.length) return [];
  const affected = await tx.externalDataUsage.findMany({
    where: {
      kind: 'refresh',
      status: { in: ['estimated', 'queued', 'running'] },
      OR: metrics.map((metric) => ({
        parameters: { path: ['metrics'], array_contains: [metric] },
      })),
    },
    select: { id: true },
  });
  if (!affected.length) return [];
  const ids = affected.map(({ id }) => id);
  await tx.externalDataUsage.updateMany({
    where: { id: { in: ids }, status: 'estimated' },
    data: {
      status: 'cancelled',
      errorCode: 'CAPABILITY_DISABLED',
      settledAt: new Date(),
    },
  });
  return cancelPending(tx, 'CAPABILITY_DISABLED', ids);
}
