import { Prisma } from '@prisma/client';
import type {
  AppTweakErrorCode,
  AppTweakUnknownCostReason,
  AppTweakUpstreamDetail,
} from '@asobeast/shared';
import type { ProviderReply } from './apptweak.client';
import type { PaidCall } from './fetch-plan';
import { AppTweakError } from './errors';
import { record } from './provider-shapes';
import { snapshotsOf, type SnapshotValue } from './snapshot-values';

type StoredSnapshot = Omit<SnapshotValue, 'date' | 'value' | 'raw'> & {
  date: string | null;
  value: Prisma.InputJsonValue | null;
  raw?: Prisma.InputJsonObject;
};

export interface PaidReceipt {
  observedAt: string;
  appliedAt?: string;
  error: AppTweakErrorCode | null;
  charge: { cost: string; type: 'free' | 'credits' | 'thread' } | null;
  upstream: AppTweakUpstreamDetail | null;
  unknownCostReason: AppTweakUnknownCostReason | null;
  drift: boolean;
  snapshots: StoredSnapshot[];
}

export function prepareReceipt(
  call: PaidCall,
  reply: ProviderReply,
): PaidReceipt {
  const drift = costDrift(call, reply);
  let error = drift ? ('CREDIT_COST_CHANGED' as const) : reply.error;
  let snapshots: SnapshotValue[] = [];
  if (!reply.error) {
    try {
      snapshots = snapshotsOf(call, reply.result);
    } catch (failure) {
      if (!(failure instanceof AppTweakError)) throw failure;
      error ??= 'APPTWEAK_INVALID_RESPONSE';
    }
  }
  return {
    observedAt: new Date().toISOString(),
    charge: reply.charge && {
      cost: reply.charge.cost.toString(),
      type: reply.charge.type,
    },
    upstream: reply.upstream ?? null,
    unknownCostReason: reply.charge
      ? null
      : (reply.unknownCostReason ??
        (reply.result == null ? 'no_response' : 'missing_charge')),
    error: error ?? (reply.charge ? null : 'APPTWEAK_CHARGE_UNKNOWN'),
    snapshots: snapshots.map(({ date, value, raw, ...snapshot }) => ({
      ...snapshot,
      date: date?.toISOString() ?? null,
      value:
        value === Prisma.JsonNull ? null : (value as Prisma.InputJsonValue),
      ...(raw ? { raw } : {}),
    })),
    drift,
  };
}

function costDrift(call: PaidCall, reply: ProviderReply): boolean {
  return Boolean(
    reply.charge &&
    (reply.charge.cost.gt(call.credits) ||
      (!reply.error && !reply.charge.cost.eq(call.credits))),
  );
}

export function receiptOf(parameters: unknown): PaidReceipt | null {
  return (record(parameters).paidReceipt as PaidReceipt | undefined) ?? null;
}

export function snapshotsFrom(receipt: PaidReceipt): SnapshotValue[] {
  return receipt.snapshots.map(({ date, value, ...snapshot }) => ({
    ...snapshot,
    date: date ? new Date(date) : null,
    value: value ?? Prisma.JsonNull,
  }));
}
