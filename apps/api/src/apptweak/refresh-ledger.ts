import type { ExternalDataUsage, Prisma } from '@prisma/client';
import type {
  AppTweakErrorCode,
  AppTweakFetchEstimateRequest,
  AppTweakFetchResponse,
  AppTweakRefreshStatus,
  AppTweakRefreshRequestDetail,
} from '@asobeast/shared';
import {
  MAX_QUEUE_AGE_MS,
  MAX_RUN_AGE_MS,
  cancelPending,
  holdCutoff,
} from './budget.store';
import { receiptOf } from './paid-receipt';
import { credit, ZERO } from './credits';
import { AppTweakError, errorCode } from './errors';
import { countsOf, sorted, type FetchPlan, type PaidCall } from './fetch-plan';
import { PRICE_VERSION } from './pricing';

const REFRESH_STATES = new Set<string>([
  'queued',
  'running',
  'completed',
  'partial',
  'failed',
  'cancelled',
  'reconciliation_required',
]);

export interface SavedPlan {
  input: AppTweakFetchEstimateRequest;
  plan: FetchPlan;
  identity: string;
}

export const asJson = (value: object): Prisma.InputJsonValue => value;

export function savedPlan(row: ExternalDataUsage): SavedPlan {
  if (row.priceVersion !== PRICE_VERSION)
    throw new AppTweakError('ESTIMATE_CHANGED');
  return storedPlan(row);
}

export function reconciliationPlan(row: ExternalDataUsage): SavedPlan {
  return storedPlan(row);
}

function storedPlan(row: ExternalDataUsage): SavedPlan {
  if (
    !row.parameters ||
    typeof row.parameters !== 'object' ||
    Array.isArray(row.parameters)
  )
    throw new AppTweakError('ESTIMATE_CHANGED');
  return row.parameters as unknown as SavedPlan;
}

export function refreshView(row: ExternalDataUsage): AppTweakFetchResponse {
  if (
    row.kind !== 'refresh' ||
    !row.confirmedAt ||
    !REFRESH_STATES.has(row.status)
  )
    throw new AppTweakError('REFRESH_NOT_FOUND');
  const stored = row.parameters as unknown as SavedPlan;
  return {
    refreshId: row.id,
    status: row.status as AppTweakRefreshStatus,
    estimatedCredits: credit(row.estimatedCredits),
    reservedCredits: credit(row.reservedCredits),
    actualCredits:
      row.actualCredits === null || row.status === 'reconciliation_required'
        ? null
        : credit(row.actualCredits),
    cacheHitCount: countsOf(stored.plan).cacheHitObjectCount,
    snapshotIds: row.snapshotIds,
    errorCode: errorCode(row.errorCode),
  };
}

export async function loadRefresh(tx: Prisma.TransactionClient, id: string) {
  const row = await tx.externalDataUsage.findFirst({
    where: { id, kind: 'refresh', confirmedAt: { not: null } },
  });
  if (!row) throw new AppTweakError('REFRESH_NOT_FOUND');
  const requests = await tx.externalDataUsage.findMany({
    where: { refreshId: id, kind: 'request' },
    orderBy: [{ createdAt: 'asc' }, { id: 'asc' }],
  });
  return { row, requests };
}

export async function detailedRefresh(
  tx: Prisma.TransactionClient,
  id: string,
): Promise<AppTweakFetchResponse> {
  const { row, requests } = await loadRefresh(tx, id);
  const connection = await tx.externalDataConnection.findFirst({
    where: { id: row.connectionId, credentialVersion: row.credentialVersion },
    select: { lastSyncedAt: true },
  });
  const view = refreshView(row);
  return {
    ...view,
    reservedCredits:
      row.status === 'reconciliation_required' &&
      row.reservedAt &&
      row.reservedAt <= holdCutoff(new Date())
        ? '0'
        : view.reservedCredits,
    requests: requests
      .filter((request) => request.endpoint !== null)
      .map(requestDetail),
    freshSnapshotCount: sorted(
      requests
        .filter((request) => !request.cacheHit)
        .flatMap((request) => request.snapshotIds),
    ).length,
    lastSyncedAt: connection?.lastSyncedAt?.toISOString() ?? null,
  };
}

function requestDetail(
  request: ExternalDataUsage,
): AppTweakRefreshRequestDetail {
  const receipt = receiptOf(request.parameters);
  return {
    id: request.id,
    endpoint: request.endpoint as AppTweakRefreshRequestDetail['endpoint'],
    status: request.status as AppTweakRefreshRequestDetail['status'],
    cacheHit: request.cacheHit === true,
    startedAt: request.startedAt?.toISOString() ?? null,
    settledAt: request.settledAt?.toISOString() ?? null,
    actualCredits:
      request.actualCredits === null ? null : credit(request.actualCredits),
    errorCode: errorCode(request.errorCode),
    upstream: receipt?.upstream ?? null,
    unknownCostReason:
      request.status === 'reconciliation_required'
        ? receipt
          ? receipt.unknownCostReason
          : 'no_response'
        : null,
  };
}

export function childData(
  parent: ExternalDataUsage,
  call: PaidCall,
  index: number,
  attempt = 0,
): Prisma.ExternalDataUsageUncheckedCreateInput {
  return {
    workspaceId: parent.workspaceId,
    connectionId: parent.connectionId,
    credentialVersion: parent.credentialVersion,
    refreshId: parent.id,
    actorUserId: parent.actorUserId,
    appIds: call.appIds,
    kind: 'request',
    status: 'reserved',
    endpoint: call.query.endpoint,
    cacheHit: false,
    parameters: asJson({ ...call.query, index, attempt }),
    priceVersion: parent.priceVersion,
    estimatedCredits: call.credits,
    reservedCredits: call.credits,
    reservedAt: parent.reservedAt,
  };
}

export async function writeChildren(
  tx: Prisma.TransactionClient,
  row: ExternalDataUsage,
  plan: FetchPlan,
  now: Date,
): Promise<void> {
  const cache = plan.hits.map(
    (hit): Prisma.ExternalDataUsageCreateManyInput => ({
      workspaceId: row.workspaceId,
      connectionId: row.connectionId,
      credentialVersion: row.credentialVersion,
      refreshId: row.id,
      actorUserId: row.actorUserId,
      kind: 'request',
      status: 'completed',
      endpoint: hit.endpoint,
      appIds: hit.appIds,
      snapshotIds: hit.snapshotIds,
      cacheHit: true,
      chargeType: 'free',
      priceVersion: PRICE_VERSION,
      actualCredits: ZERO,
      settledAt: now,
    }),
  );
  if (cache.length || plan.calls.length)
    await tx.externalDataUsage.createMany({
      data: [
        ...cache,
        ...plan.calls.map((call, index) => childData(row, call, index)),
      ],
    });
}

export async function settleRefresh(
  tx: Prisma.TransactionClient,
  refreshId: string,
  stop: AppTweakErrorCode | null,
  uncertain = false,
) {
  const row = await tx.externalDataUsage.findFirst({
    where: { id: refreshId, kind: 'refresh', status: 'running' },
  });
  if (!row) return;
  const now = new Date();
  await tx.externalDataUsage.updateMany({
    where: { refreshId, status: 'reserved' },
    data: {
      status: 'cancelled',
      actualCredits: ZERO,
      reservedCredits: ZERO,
      errorCode: stop,
      settledAt: now,
    },
  });
  if (uncertain)
    await tx.externalDataUsage.updateMany({
      where: { refreshId, status: 'running' },
      data: {
        status: 'reconciliation_required',
        errorCode: stop,
        settledAt: now,
      },
    });
  return summarizeRefresh(tx, row, now, stop);
}

export async function summarizeRefresh(
  tx: Prisma.TransactionClient,
  row: ExternalDataUsage,
  now: Date,
  stop: AppTweakErrorCode | null,
) {
  const children = await tx.externalDataUsage.findMany({
    where: { refreshId: row.id },
    select: {
      status: true,
      actualCredits: true,
      reservedCredits: true,
      snapshotIds: true,
      errorCode: true,
    },
  });
  const known = children.reduce(
    (sum, child) => sum.plus(child.actualCredits ?? ZERO),
    ZERO,
  );
  const held = children.reduce(
    (sum, child) => sum.plus(child.reservedCredits),
    ZERO,
  );
  const succeeded = children.some((child) => child.status === 'completed');
  const failed = children.some(
    (child) =>
      child.status === 'failed' &&
      (child.errorCode !== 'APPTWEAK_RATE_LIMITED' || child.errorCode === stop),
  );
  const cancelled = children.some((child) => child.status === 'cancelled');
  const unknown = children.some(
    (child) => child.status === 'reconciliation_required',
  );
  const status =
    unknown || held.gt(0)
      ? 'reconciliation_required'
      : !stop && !failed && !cancelled
        ? 'completed'
        : succeeded
          ? 'partial'
          : failed
            ? 'failed'
            : 'cancelled';
  const childError = children.find(
    (child) => child.errorCode && child.errorCode !== 'APPTWEAK_RATE_LIMITED',
  )?.errorCode;
  const snapshotIds = sorted(children.flatMap((child) => child.snapshotIds));
  const code = stop ?? errorCode(childError ?? null);
  await tx.externalDataUsage.updateMany({
    where: { id: row.id, status: row.status },
    data: {
      status,
      actualCredits: known,
      reservedCredits: held,
      snapshotIds,
      errorCode: code,
      settledAt: now,
      durationMs: row.startedAt ? +now - +row.startedAt : null,
    },
  });
  return {
    status,
    code,
    snapshotCount: snapshotIds.length,
    durationMs: row.startedAt ? +now - +row.startedAt : null,
  };
}

export async function releaseExpiredHolds(
  tx: Prisma.TransactionClient,
  now: Date,
  id?: string,
): Promise<void> {
  const where = {
    kind: 'refresh' as const,
    id,
    status: 'reconciliation_required' as const,
    reservedAt: { lte: holdCutoff(now) },
    reservedCredits: { gt: 0 },
  };
  const rows = await tx.externalDataUsage.findMany({
    where,
    select: { id: true },
  });
  if (!rows.length) return;
  const ids = rows.map((row) => row.id);
  await tx.externalDataUsage.updateMany({
    where: { refreshId: { in: ids }, status: 'reconciliation_required' },
    data: { reservedCredits: ZERO },
  });
  await tx.externalDataUsage.updateMany({
    where: { ...where, id: { in: ids } },
    data: { reservedCredits: ZERO },
  });
}

export async function releaseAbandoned(
  tx: Prisma.TransactionClient,
  now: Date,
): Promise<string[]> {
  const queued = await tx.externalDataUsage.findMany({
    where: {
      kind: 'refresh',
      status: 'queued',
      reservedAt: { lt: new Date(+now - MAX_QUEUE_AGE_MS) },
    },
    select: { id: true },
  });
  const running = await tx.externalDataUsage.findMany({
    where: {
      kind: 'refresh',
      status: 'running',
      startedAt: { lt: new Date(+now - MAX_RUN_AGE_MS) },
    },
    select: { id: true },
  });
  for (const row of running)
    await settleRefresh(tx, row.id, 'APPTWEAK_UPSTREAM_TIMEOUT', true);
  await releaseExpiredHolds(tx, now);
  return queued.length
    ? cancelPending(
        tx,
        'ESTIMATE_EXPIRED',
        queued.map(({ id }) => id),
      )
    : [];
}
