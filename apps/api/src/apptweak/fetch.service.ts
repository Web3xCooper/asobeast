import { Injectable } from '@nestjs/common';
import { createHash } from 'node:crypto';
import { Prisma, type ExternalDataUsage } from '@prisma/client';
import type {
  AppTweakFetchEstimateRequest,
  AppTweakFetchEstimateResponse,
  AppTweakFetchRequest,
  AppTweakFetchResponse,
} from '@asobeast/shared';
import { PrismaService } from '../prisma/prisma.service';
import {
  BudgetStore,
  cancelPending,
  checkEnabled,
  meterOf,
  settingsOf,
  stateOf,
} from './budget.store';
import {
  AppTweakConnectionService,
  assertConnection,
} from './connection.service';
import {
  balanceView,
  budgetBlocks,
  credit,
  nonnegative,
  ZERO,
} from './credits';
import { AppTweakError } from './errors';
import {
  countsOf,
  selectedMetrics,
  sorted,
  type FetchPlan,
} from './fetch-plan';
import { FetchPlanner } from './fetch-planner.service';
import { PRICE_VERSION } from './pricing';
import { PaidCallExecutor } from './paid-call.service';
import { AppTweakQueue } from './queue';
import {
  asJson,
  detailedRefresh,
  loadRefresh,
  releaseExpiredHolds,
  releaseAbandoned,
  reconciliationPlan,
  savedPlan,
  writeChildren,
} from './refresh-ledger';

const ESTIMATE_MS = 5 * 60_000;

@Injectable()
export class AppTweakFetchService {
  constructor(
    private readonly prisma: PrismaService,
    private readonly budgets: BudgetStore,
    private readonly connections: AppTweakConnectionService,
    private readonly planner: FetchPlanner,
    private readonly queue: AppTweakQueue,
    private readonly paid: PaidCallExecutor,
  ) {}

  async estimate(
    input: AppTweakFetchEstimateRequest,
    actor: string,
  ): Promise<AppTweakFetchEstimateResponse> {
    const ref = await this.connections.current();
    const firstPlan = await this.prisma.withTransaction(async (tx) => {
      const { budget, connection } = await stateOf(tx);
      assertConnection(connection, ref);
      checkEnabled(budget, selectedMetrics(input.metrics));
      return this.planner.build(tx, ref.id, input, new Date());
    });
    const checked =
      firstPlan.credits > 0
        ? await this.connections.freshBalance(ref, actor)
        : null;
    const { estimate, expiredIds } = await this.budgets.locked(
      async (tx, workspaceId) => {
        const now = new Date();
        const expiredIds = await releaseAbandoned(tx, now);
        const { budget, connection } = await stateOf(tx);
        assertConnection(connection, ref);
        const metrics = selectedMetrics(input.metrics);
        checkEnabled(budget, metrics);
        const plan = await this.planner.build(tx, ref.id, input, now);
        if (plan.credits && !checked)
          throw new AppTweakError('ESTIMATE_CHANGED');
        const settings = settingsOf(budget);
        const meter = await meterOf(tx, now);
        const balance = balanceView(checked ?? connection);
        const [first, ...other] = budgetBlocks(
          settings,
          meter,
          balance,
          plan.credits,
        );
        const todayRemaining = new Prisma.Decimal(settings.dailyCredits)
          .minus(meter.todayUsed)
          .minus(meter.held)
          .minus(plan.credits);
        const monthRemaining = new Prisma.Decimal(settings.monthlyCredits)
          .minus(meter.monthUsed)
          .minus(meter.held)
          .minus(plan.credits);
        const details = {
          ...countsOf(plan),
          mode: plan.mode,
          forceRefresh: plan.forceRefresh,
          lines: plan.lines,
          estimatedCredits: credit(plan.credits),
          forceRefreshExtraCredits: credit(plan.forceExtra),
          balance,
          todayRemainingAfterCredits: credit(nonnegative(todayRemaining)),
          monthRemainingAfterCredits: credit(nonnegative(monthRemaining)),
          dailyWarning: meter.todayUsed
            .plus(meter.held)
            .plus(plan.credits)
            .mul(100)
            .gte(
              new Prisma.Decimal(settings.dailyCredits).mul(
                settings.dailyWarningPercent,
              ),
            ),
        };
        if (first)
          return {
            estimate: {
              ...details,
              status: 'blocked',
              estimateId: null,
              expiresAt: null,
              blockedBy: [first, ...other],
            } satisfies AppTweakFetchEstimateResponse,
            expiredIds,
          };
        const expires = new Date(+now + ESTIMATE_MS);
        const row = await tx.externalDataUsage.create({
          data: {
            workspaceId,
            connectionId: ref.id,
            credentialVersion: ref.credentialVersion,
            actorUserId: actor,
            appIds: sorted(input.targets.map(({ appId }) => appId)),
            kind: 'refresh',
            status: 'estimated',
            estimatedCredits: plan.credits,
            parameters: asJson({
              input,
              plan,
              identity: planId(plan),
              metrics,
            }),
            priceVersion: PRICE_VERSION,
            estimateExpiresAt: expires,
          },
        });
        return {
          estimate: {
            ...details,
            status: 'ready',
            estimateId: row.id,
            expiresAt: expires.toISOString(),
            blockedBy: [],
          } satisfies AppTweakFetchEstimateResponse,
          expiredIds,
        };
      },
    );
    await this.queue.remove(expiredIds);
    return estimate;
  }

  async execute(
    input: AppTweakFetchRequest,
    actor: string,
  ): Promise<AppTweakFetchResponse> {
    if (input.confirmCredits !== true)
      throw new AppTweakError('CONFIRMATION_REQUIRED');
    const initial = await this.prisma.withTransaction((tx) =>
      this.admitted(tx, input, actor, new Date()),
    );
    const checked = initial.row.estimatedCredits.gt(0)
      ? await this.connections.freshBalance(initial.connection, actor)
      : null;
    const { row, enqueue, expiredIds } = await this.budgets.locked(
      async (tx) => {
        const now = new Date();
        const expiredIds = await releaseAbandoned(tx, now);
        const { row, stored, budget, connection } = await this.admitted(
          tx,
          input,
          actor,
          now,
        );
        const plan = await this.planner.build(
          tx,
          connection.id,
          stored.input,
          now,
        );
        if (planId(plan) !== stored.identity)
          throw new AppTweakError('ESTIMATE_CHANGED');
        const existing =
          plan.credits > 0
            ? await tx.externalDataUsage.findFirst({
                where: {
                  kind: 'refresh',
                  status: { in: ['queued', 'running'] },
                  connectionId: connection.id,
                  credentialVersion: connection.credentialVersion,
                  actorUserId: actor,
                  parameters: { path: ['identity'], equals: stored.identity },
                },
              })
            : null;
        if (existing) {
          await tx.externalDataUsage.updateMany({
            where: { id: row.id, status: 'estimated' },
            data: {
              status: 'cancelled',
              errorCode: 'ESTIMATE_USED',
              settledAt: now,
            },
          });
          return { row: existing, enqueue: false, expiredIds };
        }
        const blocks = budgetBlocks(
          settingsOf(budget),
          await meterOf(tx, now),
          balanceView(checked),
          plan.credits,
        );
        if (blocks[0]) throw new AppTweakError(blocks[0]);
        const updated = await reserve(tx, row, plan, now);
        return { row: updated, enqueue: plan.credits > 0, expiredIds };
      },
    );
    await this.queue.remove(expiredIds);
    if (enqueue) return this.enqueue(row);
    return this.refresh(row.id);
  }

  refresh(id: string): Promise<AppTweakFetchResponse> {
    return this.prisma.withTransaction((tx) => detailedRefresh(tx, id));
  }

  async recheck(id: string, actor: string): Promise<AppTweakFetchResponse> {
    const { row, requests } = await this.budgets.locked(async (tx) => {
      const refresh = await loadRefresh(tx, id);
      if (refresh.row.status === 'reconciliation_required')
        await releaseExpiredHolds(tx, new Date(), id);
      return refresh;
    });
    if (row.status !== 'reconciliation_required') return this.refresh(id);
    const plan = reconciliationPlan(row).plan;
    await this.paid.reconcile(row, plan, requests);
    const result = await this.refresh(id);
    if (result.status !== 'reconciliation_required') return result;
    const balanceCheck = await this.connections
      .freshBalance(
        {
          id: row.connectionId,
          credentialVersion: row.credentialVersion,
        },
        actor,
      )
      .then(
        () => 'refreshed' as const,
        () => 'unavailable' as const,
      );
    return { ...(await this.refresh(id)), balanceCheck };
  }

  private async admitted(
    tx: Prisma.TransactionClient,
    input: AppTweakFetchRequest,
    actor: string,
    now: Date,
  ) {
    const row = await tx.externalDataUsage.findFirst({
      where: { id: input.estimateId, kind: 'refresh', actorUserId: actor },
    });
    if (!row) throw new AppTweakError('ESTIMATE_NOT_FOUND');
    if (!this.connections.available)
      throw new AppTweakError('APPTWEAK_UNAVAILABLE');
    const { budget, connection } = await stateOf(tx);
    const active = assertConnection(connection, {
      id: row.connectionId,
      credentialVersion: row.credentialVersion,
    });
    const stored = savedPlan(row);
    checkEnabled(budget, selectedMetrics(stored.input.metrics));
    if (row.confirmedAt || row.errorCode === 'ESTIMATE_USED')
      throw new AppTweakError('ESTIMATE_USED');
    if (row.status !== 'estimated') throw new AppTweakError('ESTIMATE_CHANGED');
    if (!row.estimateExpiresAt || row.estimateExpiresAt <= now)
      throw new AppTweakError('ESTIMATE_EXPIRED');
    if (!row.estimatedCredits.eq(input.confirmedCredits))
      throw new AppTweakError('ESTIMATE_CHANGED');
    if (stored.plan.forceRefresh && input.confirmForceRefresh !== true)
      throw new AppTweakError('FORCE_REFRESH_CONFIRMATION_REQUIRED');
    return { row, stored, budget, connection: active };
  }

  private async enqueue(
    row: ExternalDataUsage,
  ): Promise<AppTweakFetchResponse> {
    try {
      await this.queue.enqueue({
        workspaceId: row.workspaceId,
        connectionId: row.connectionId,
        refreshId: row.id,
      });
    } catch (error) {
      const cancelled = await this.budgets.locked((tx) =>
        cancelPending(tx, 'APPTWEAK_UPSTREAM_FAILED', [row.id]),
      );
      if (!cancelled.length) return this.refresh(row.id);
      throw error;
    }
    const refresh = await this.refresh(row.id);
    if (refresh.status === 'cancelled') await this.queue.remove([row.id]);
    return refresh;
  }
}

export const planId = (plan: FetchPlan): string =>
  createHash('sha256').update(JSON.stringify(plan)).digest('hex');

async function reserve(
  tx: Prisma.TransactionClient,
  row: ExternalDataUsage,
  plan: FetchPlan,
  now: Date,
): Promise<ExternalDataUsage> {
  const result = await tx.externalDataUsage.updateMany({
    where: {
      id: row.id,
      status: 'estimated',
      confirmedAt: null,
      estimateExpiresAt: { gt: now },
    },
    data: {
      status: plan.credits ? 'queued' : 'completed',
      confirmedAt: now,
      reservedAt: now,
      reservedCredits: plan.credits,
      actualCredits: plan.credits ? null : ZERO,
      settledAt: plan.credits ? null : now,
      snapshotIds: sorted(plan.hits.flatMap(({ snapshotIds }) => snapshotIds)),
    },
  });
  if (result.count !== 1) throw new AppTweakError('ESTIMATE_USED');
  const updated = await tx.externalDataUsage.findFirstOrThrow({
    where: { id: row.id },
  });
  await writeChildren(tx, updated, plan, now);
  return updated;
}
