import type { AppTweakBudgetSettings } from '@asobeast/shared';
import type { ExternalDataUsage, Prisma } from '@prisma/client';
import { ZERO } from './credits';
import type { PaidCall } from './fetch-plan';
import { snapshotsFrom, type PaidReceipt } from './paid-receipt';
import { record } from './provider-shapes';
import { asJson, summarizeRefresh } from './refresh-ledger';
import { storeSnapshots } from './snapshot-values';

export function unchangedSettlement(
  request: ExternalDataUsage | undefined,
  receipt: PaidReceipt | null,
): boolean {
  return (
    request?.status === 'reconciliation_required' &&
    Boolean(
      receipt?.appliedAt || (!receipt?.charge && request.snapshotIds.length),
    )
  );
}

export function responseTime(
  receipt: PaidReceipt,
  request: ExternalDataUsage,
  now: Date,
): Date {
  if (receipt.observedAt) {
    const observed = new Date(receipt.observedAt);
    if (!Number.isNaN(+observed)) return observed;
  }
  return request.startedAt ?? request.settledAt ?? now;
}

export async function restoreSnapshots(
  tx: Prisma.TransactionClient,
  input: {
    active: boolean;
    drift: boolean;
    request: ExternalDataUsage;
    receipt: PaidReceipt;
    workspaceId: string;
    connectionId: string;
    call: PaidCall;
    observedAt: Date;
    settings: AppTweakBudgetSettings;
  },
): Promise<string[]> {
  const { active, drift, request } = input;
  if (!active || drift || request.snapshotIds.length) return [];
  return storeSnapshots(tx, snapshotsFrom(input.receipt), {
    workspaceId: input.workspaceId,
    connectionId: input.connectionId,
    call: input.call,
    now: input.observedAt,
    settings: input.settings,
  });
}

export async function summarizeRecovery(
  tx: Prisma.TransactionClient,
  input: {
    parent: ExternalDataUsage;
    request: ExternalDataUsage;
    receipt: PaidReceipt;
    savedCount: number;
    now: Date;
  },
): Promise<void> {
  const { parent, request, receipt, savedCount, now } = input;
  if (
    request.status !== 'reconciliation_required' ||
    (!receipt.charge && savedCount === 0)
  )
    return;
  const refresh = await tx.externalDataUsage.findFirst({
    where: { id: parent.id, status: 'reconciliation_required' },
  });
  if (refresh) await summarizeRefresh(tx, refresh, now, receipt.error);
}

export function settlementData(
  request: ExternalDataUsage,
  receipt: PaidReceipt,
  snapshotIds: string[],
  now: Date,
): Prisma.ExternalDataUsageUncheckedUpdateManyInput {
  const { charge, error } = receipt;
  const complete = snapshotIds.length > 0 || receipt.snapshots.length === 0;
  return {
    status: !charge
      ? 'reconciliation_required'
      : error
        ? 'failed'
        : 'completed',
    errorCode: error,
    actualCredits: charge?.cost ?? null,
    reservedCredits: charge ? ZERO : request.reservedCredits,
    chargeType: charge?.type,
    snapshotIds,
    ...(complete
      ? {
          parameters: asJson({
            ...record(request.parameters),
            paidReceipt: {
              ...receipt,
              snapshots: [],
              appliedAt: now.toISOString(),
            },
          }),
        }
      : {}),
    settledAt: request.settledAt ?? now,
    durationMs: request.startedAt
      ? +(request.settledAt ?? now) - +request.startedAt
      : null,
  };
}
