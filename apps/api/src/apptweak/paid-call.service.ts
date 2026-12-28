import { Injectable } from '@nestjs/common';
import { setTimeout as delay } from 'node:timers/promises';
import type { ExternalDataUsage, Prisma } from '@prisma/client';
import type { AppTweakErrorCode } from '@asobeast/shared';
import { OWNER_ROLE } from '../auth/workspace-roles';
import { AppTweakClient, type ProviderReply } from './apptweak.client';
import {
  BudgetStore,
  cancelPending,
  checkEnabled,
  MAX_RUN_AGE_MS,
  meterOf,
  settingsOf,
  stateOf,
} from './budget.store';
import {
  AppTweakConnectionService,
  assertConnection,
} from './connection.service';
import { balanceView, budgetBlocks, windows, ZERO } from './credits';
import { AppTweakError, errorCode } from './errors';
import type { PaidCall } from './fetch-plan';
import { AppTweakQueue } from './queue';
import { childData, summarizeRefresh } from './refresh-ledger';
import {
  snapshotsOf,
  storeSnapshots,
  type SnapshotValue,
} from './snapshot-values';

const RETRIES = 2;
const MAX_RETRY_WAIT_MS = 5_000;

@Injectable()
export class PaidCallExecutor {
  constructor(
    private readonly budgets: BudgetStore,
    private readonly connections: AppTweakConnectionService,
    private readonly client: AppTweakClient,
    private readonly queue: AppTweakQueue,
  ) {}

  async run(
    parent: ExternalDataUsage,
    call: PaidCall,
    index: number,
    requestId: string,
  ): Promise<AppTweakErrorCode | null> {
    let id = requestId;
    for (let attempt = 0; attempt <= RETRIES; attempt++) {
      const reply = await this.send(parent, call, id);
      const wait = Math.max(
        reply.retryAfterMs,
        300 * 2 ** attempt + Math.random() * 200,
      );
      const retry =
        reply.error === 'APPTWEAK_RATE_LIMITED' &&
        reply.charge?.cost.isZero() === true &&
        attempt < RETRIES &&
        wait <= MAX_RETRY_WAIT_MS;
      const outcome = await this.record(parent, call, id, reply, retry);
      await this.queue.remove(outcome.cancelledIds);
      if (!retry || outcome.stop !== 'APPTWEAK_RATE_LIMITED') {
        if (!reply.charge)
          await this.connections
            .freshBalance(refOf(parent), parent.actorUserId)
            .catch(() => undefined);
        return outcome.stop;
      }
      await delay(wait);
      id = await this.budgets.locked(async (tx) => {
        await this.active(tx, parent, call);
        const original = await tx.externalDataUsage.findFirst({
          where: {
            id,
            refreshId: parent.id,
            errorCode: 'APPTWEAK_RATE_LIMITED',
          },
        });
        if (!original || original.status !== 'failed')
          throw new AppTweakError('ESTIMATE_CHANGED');
        const row = await tx.externalDataUsage.create({
          data: childData(parent, call, index, attempt + 1),
          select: { id: true },
        });
        return row.id;
      });
    }
    return 'APPTWEAK_RATE_LIMITED';
  }

  private async send(
    parent: ExternalDataUsage,
    call: PaidCall,
    id: string,
  ): Promise<ProviderReply> {
    await this.budgets.locked((tx) => this.active(tx, parent, call));
    const balance = await this.connections.freshBalance(
      refOf(parent),
      parent.actorUserId,
    );
    await this.budgets.locked(async (tx) => {
      await this.funded(tx, parent, call, balanceView(balance));
      const result = await tx.externalDataUsage.updateMany({
        where: { id, refreshId: parent.id, status: 'reserved' },
        data: { status: 'running', startedAt: new Date() },
      });
      if (result.count !== 1) throw new AppTweakError('ESTIMATE_CHANGED');
    });
    const { pending, refusal } = await this.budgets.locked(async (tx) => {
      try {
        const row = await this.funded(tx, parent, call, balanceView(balance));
        const current = await tx.externalDataUsage.findFirst({
          where: { id, refreshId: parent.id, status: 'running' },
          select: { id: true },
        });
        if (!current) throw new AppTweakError('ESTIMATE_CHANGED');
        return {
          pending: this.client.paid(this.connections.open(row), call.query),
          refusal: null,
        };
      } catch (error) {
        if (!(error instanceof AppTweakError)) throw error;
        await tx.externalDataUsage.updateMany({
          where: { id, status: 'running' },
          data: {
            status: 'cancelled',
            errorCode: error.code,
            actualCredits: ZERO,
            reservedCredits: ZERO,
            settledAt: new Date(),
          },
        });
        return { pending: null, refusal: error };
      }
    });
    if (refusal) throw refusal;
    return pending;
  }

  private async active(
    tx: Prisma.TransactionClient,
    parent: ExternalDataUsage,
    call: PaidCall,
  ) {
    const { budget, connection } = await stateOf(tx);
    const row = assertConnection(connection, refOf(parent));
    checkEnabled(
      budget,
      call.cells.map(({ metric }) => metric),
    );
    const running = await tx.externalDataUsage.findFirst({
      where: { id: parent.id, status: 'running' },
      select: { startedAt: true },
    });
    const now = new Date();
    if (
      !running?.startedAt ||
      +now - +running.startedAt >= MAX_RUN_AGE_MS ||
      !parent.reservedAt ||
      parent.reservedAt < windows(now).day
    )
      throw new AppTweakError('ESTIMATE_EXPIRED');
    const owner = await tx.user.findFirst({
      where: { id: parent.actorUserId, role: OWNER_ROLE },
      select: { id: true },
    });
    if (!owner) throw new AppTweakError('APPTWEAK_ACCESS_DENIED');
    return { row, budget, now };
  }

  private async funded(
    tx: Prisma.TransactionClient,
    parent: ExternalDataUsage,
    call: PaidCall,
    balance: ReturnType<typeof balanceView>,
  ) {
    const { row, budget, now } = await this.active(tx, parent, call);
    const meter = await meterOf(tx, now, parent.id);
    const account = await tx.externalDataUsage.aggregate({
      where: { refreshId: parent.id, status: { in: ['reserved', 'running'] } },
      _sum: { reservedCredits: true },
    });
    const [blocked] = budgetBlocks(
      settingsOf(budget),
      meter,
      balance,
      parent.estimatedCredits.toNumber(),
      account._sum.reservedCredits?.toNumber() ?? call.credits,
    );
    if (blocked) throw new AppTweakError(blocked);
    return row;
  }

  private async record(
    parent: ExternalDataUsage,
    call: PaidCall,
    requestId: string,
    reply: ProviderReply,
    retry: boolean,
  ) {
    const drift = Boolean(
      reply.charge &&
      (reply.charge.cost.gt(call.credits) ||
        (!reply.error && !reply.charge.cost.eq(call.credits))),
    );
    const outcome = parseOutcome(call, reply, drift);
    return this.budgets.locked(async (tx, workspaceId) => {
      const now = new Date();
      const request = await tx.externalDataUsage.findFirst({
        where: {
          id: requestId,
          refreshId: parent.id,
          status: { in: ['running', 'reconciliation_required'] },
        },
      });
      if (!request)
        return { stop: 'ESTIMATE_CHANGED' as const, cancelledIds: [] };
      const { budget, connection } = await stateOf(tx);
      const active =
        connection?.id === parent.connectionId &&
        connection.credentialVersion === parent.credentialVersion;
      const snapshotIds =
        active && !drift
          ? await storeSnapshots(tx, outcome.snapshots, {
              workspaceId,
              connectionId: parent.connectionId,
              call,
              now,
              settings: settingsOf(budget),
            })
          : [];
      await tx.externalDataUsage.updateMany({
        where: { id: requestId },
        data: {
          status: !reply.charge
            ? 'reconciliation_required'
            : outcome.error
              ? 'failed'
              : 'completed',
          errorCode: outcome.error,
          actualCredits: reply.charge?.cost,
          reservedCredits: reply.charge ? ZERO : request.reservedCredits,
          chargeType: reply.charge?.type,
          snapshotIds,
          settledAt: now,
          durationMs: request.startedAt ? +now - +request.startedAt : null,
        },
      });
      if (request.status === 'reconciliation_required' && reply.charge) {
        const refresh = await tx.externalDataUsage.findFirst({
          where: { id: parent.id, status: 'reconciliation_required' },
        });
        if (refresh)
          await summarizeRefresh(
            tx,
            refresh,
            now,
            outcome.error ?? errorCode(refresh.errorCode),
          );
      }
      if (drift) {
        await tx.externalDataBudget.updateMany({
          data: { paidCallsPaused: true },
        });
        return {
          stop: 'CREDIT_COST_CHANGED' as const,
          cancelledIds: await cancelPending(tx, 'CREDIT_COST_CHANGED'),
        };
      }
      if (active && outcome.error === 'CREDENTIAL_REJECTED') {
        await tx.externalDataConnection.updateMany({
          where: { id: parent.connectionId },
          data: { status: 'rejected', lastErrorCode: outcome.error },
        });
        return {
          stop: outcome.error,
          cancelledIds: await cancelPending(tx, outcome.error),
        };
      }
      if (active && snapshotIds.length)
        await tx.externalDataConnection.updateMany({
          where: { id: parent.connectionId },
          data: { lastSyncedAt: now },
        });
      if (!active)
        return { stop: 'CONNECTION_CHANGED' as const, cancelledIds: [] };
      return {
        stop:
          retry || outcome.error !== 'APP_NOT_AVAILABLE' ? outcome.error : null,
        cancelledIds: [],
      };
    });
  }
}

function parseOutcome(
  call: PaidCall,
  reply: ProviderReply,
  drift: boolean,
): { error: AppTweakErrorCode | null; snapshots: SnapshotValue[] } {
  if (drift) return { error: 'CREDIT_COST_CHANGED', snapshots: [] };
  if (reply.error || !reply.charge)
    return { error: reply.error ?? 'APPTWEAK_UPSTREAM_FAILED', snapshots: [] };
  try {
    return { error: null, snapshots: snapshotsOf(call, reply.result) };
  } catch (error) {
    if (!(error instanceof AppTweakError)) throw error;
    return { error: error.code, snapshots: [] };
  }
}

function refOf(parent: ExternalDataUsage) {
  return {
    id: parent.connectionId,
    credentialVersion: parent.credentialVersion,
  };
}
