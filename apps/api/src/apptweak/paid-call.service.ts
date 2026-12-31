import { Injectable, Logger } from '@nestjs/common';
import { setTimeout as delay } from 'node:timers/promises';
import type { Prisma, ExternalDataUsage } from '@prisma/client';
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
import { AppTweakError } from './errors';
import type { PaidCall } from './fetch-plan';
import { AppTweakQueue } from './queue';
import { asJson, childData } from './refresh-ledger';
import { prepareReceipt, receiptOf, type PaidReceipt } from './paid-receipt';
import { record } from './provider-shapes';
import {
  responseTime,
  restoreSnapshots,
  settlementData,
  summarizeRecovery,
  unchangedSettlement,
} from './receipt-settlement';

const RETRIES = 2;
const MAX_RETRY_WAIT_MS = 5_000;

@Injectable()
export class PaidCallExecutor {
  private readonly logger = new Logger(PaidCallExecutor.name);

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
      const started = Date.now();
      const reply = await this.send(parent, call, id);
      const receipt = prepareReceipt(call, reply);
      const wait = Math.max(
        reply.retryAfterMs,
        300 * 2 ** attempt + Math.random() * 200,
      );
      const retry = shouldRetry(reply, attempt, wait);
      await this.saveReceipt(parent.id, id, receipt);
      const outcome = await this.applyReceipt(parent, call, id, retry);
      this.logger.log({
        event: 'apptweak.request.settled',
        refreshId: parent.id,
        requestId: id,
        index,
        attempt,
        endpoint: call.query.endpoint,
        upstreamStatus: receipt.upstream?.status ?? null,
        upstreamType: receipt.upstream?.type ?? null,
        upstreamCode: receipt.upstream?.code ?? null,
        chargeParsed: reply.chargeParsed ?? null,
        cost: receipt.charge?.cost ?? null,
        snapshotCount: outcome.snapshotCount,
        durationMs: Date.now() - started,
        code: outcome.stop ?? receipt.error,
        status: outcome.status,
      });
      await this.queue.remove(outcome.cancelledIds);
      if (!retry || outcome.stop !== 'APPTWEAK_RATE_LIMITED')
        return outcome.stop;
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
            startedAt: null,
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

  async reconcile(
    parent: ExternalDataUsage,
    plan: { calls: PaidCall[] },
    requests: ExternalDataUsage[],
  ): Promise<void> {
    for (const request of requests) {
      if (request.status !== 'reconciliation_required') continue;
      const index = record(request.parameters).index;
      const call = typeof index === 'number' ? plan.calls[index] : undefined;
      const receipt = receiptOf(request.parameters);
      if (!call || !receipt || (!receipt.charge && request.snapshotIds.length))
        continue;
      const result = await this.applyReceipt(parent, call, request.id, false);
      await this.queue.remove(result.cancelledIds);
    }
  }

  private saveReceipt(refreshId: string, id: string, receipt: PaidReceipt) {
    return this.budgets.locked(async (tx) => {
      const request = await tx.externalDataUsage.findFirst({
        where: {
          id,
          refreshId,
          status: { in: ['running', 'reconciliation_required'] },
        },
      });
      if (!request || receiptOf(request.parameters)) return;
      await tx.externalDataUsage.updateMany({
        where: { id, refreshId },
        data: {
          parameters: asJson({
            ...record(request.parameters),
            paidReceipt: receipt,
          }),
        },
      });
    });
  }

  private async applyReceipt(
    parent: ExternalDataUsage,
    call: PaidCall,
    requestId: string,
    retry: boolean,
  ) {
    return this.budgets.locked(async (tx, workspaceId) => {
      const now = new Date();
      const request = await tx.externalDataUsage.findFirst({
        where: {
          id: requestId,
          refreshId: parent.id,
          status: { in: ['running', 'reconciliation_required'] },
        },
      });
      const previous = receiptOf(request?.parameters);
      if (!request || !previous || unchangedSettlement(request, previous))
        return {
          stop: 'ESTIMATE_CHANGED' as const,
          cancelledIds: [],
          status: request?.status ?? null,
          snapshotCount: 0,
        };
      const { charge, drift, error } = previous;
      const observedAt = responseTime(previous, request, now);
      const { budget, connection } = await stateOf(tx);
      const active =
        connection?.id === parent.connectionId &&
        connection.credentialVersion === parent.credentialVersion;
      const saved = await restoreSnapshots(tx, {
        active,
        drift,
        request,
        receipt: previous,
        workspaceId,
        connectionId: parent.connectionId,
        call,
        observedAt,
        settings: settingsOf(budget),
      });
      const snapshotIds = [...request.snapshotIds, ...saved];
      const status = !charge
        ? 'reconciliation_required'
        : error
          ? 'failed'
          : 'completed';
      await tx.externalDataUsage.updateMany({
        where: { id: requestId, refreshId: parent.id },
        data: settlementData(request, previous, snapshotIds, now),
      });
      await summarizeRecovery(tx, {
        parent,
        request,
        receipt: previous,
        savedCount: saved.length,
        now,
      });
      if (active && saved.length)
        await tx.externalDataConnection.updateMany({
          where: {
            id: parent.connectionId,
            OR: [{ lastSyncedAt: null }, { lastSyncedAt: { lt: observedAt } }],
          },
          data: { lastSyncedAt: observedAt },
        });
      return this.outcome(
        tx,
        { status, snapshotCount: snapshotIds.length },
        {
          active,
          drift,
          error,
          retry,
          connectionId: parent.connectionId,
        },
      );
    });
  }

  private async outcome(
    tx: Prisma.TransactionClient,
    final: { status: string; snapshotCount: number },
    decision: {
      active: boolean;
      drift: boolean;
      error: AppTweakErrorCode | null;
      retry: boolean;
      connectionId: string;
    },
  ) {
    const { active, drift, error, retry, connectionId } = decision;
    if (drift) {
      await tx.externalDataBudget.updateMany({
        data: { paidCallsPaused: true },
      });
      return {
        ...final,
        stop: 'CREDIT_COST_CHANGED' as const,
        cancelledIds: await cancelPending(tx, 'CREDIT_COST_CHANGED'),
      };
    }
    if (active && error === 'CREDENTIAL_REJECTED') {
      await tx.externalDataConnection.updateMany({
        where: { id: connectionId },
        data: { status: 'rejected', lastErrorCode: error },
      });
      return {
        ...final,
        stop: error,
        cancelledIds: await cancelPending(tx, error),
      };
    }
    return {
      ...final,
      stop: !active
        ? ('CONNECTION_CHANGED' as const)
        : retry || error !== 'APP_NOT_AVAILABLE'
          ? error
          : null,
      cancelledIds: [],
    };
  }
}

function shouldRetry(
  reply: ProviderReply,
  attempt: number,
  wait: number,
): boolean {
  return (
    reply.error === 'APPTWEAK_RATE_LIMITED' &&
    reply.charge?.cost.isZero() === true &&
    attempt < RETRIES &&
    wait <= MAX_RETRY_WAIT_MS
  );
}

function refOf(parent: ExternalDataUsage) {
  return {
    id: parent.connectionId,
    credentialVersion: parent.credentialVersion,
  };
}
