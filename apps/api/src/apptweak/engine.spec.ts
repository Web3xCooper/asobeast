import { AppTweakUsageService } from './usage.service';
import { Prisma } from '@prisma/client';
import type { AppTweakClient } from './apptweak.client';
import type { AppTweakFetchRequest } from '@asobeast/shared';
import { budgetBlocks, ZERO } from './credits';
import { defaultInput, engine, success, token } from './engine.fixture';
import { receiptOf } from './paid-receipt';
import { asJson } from './refresh-ledger';
import type { RefreshJob } from './queue';

const confirmation = (
  estimateId: string,
  confirmedCredits: AppTweakFetchRequest['confirmedCredits'] = '1',
): AppTweakFetchRequest => ({
  estimateId,
  confirmCredits: true,
  confirmedCredits,
});
const beta = {
  ...defaultInput,
  targets: [{ ...defaultInput.targets[0], keywords: ['beta'] }],
};

afterEach(() => jest.restoreAllMocks());

it('seals the token, creates a free estimate, and never reserves or charges without confirmation', async () => {
  const e = engine();
  const connection = await e.connect();
  await e.inWorkspace(async () => {
    const estimate = await e.estimated();
    expect(estimate).toMatchObject({ status: 'ready', estimatedCredits: '1' });
    expect(
      e.usage
        .find((row) => row.id === estimate.estimateId)
        ?.reservedCredits.toNumber(),
    ).toBe(0);
    await expect(
      e.service.execute(
        {
          ...confirmation(estimate.estimateId!),
          confirmCredits: false,
        } as unknown as AppTweakFetchRequest,
        'owner',
      ),
    ).rejects.toMatchObject({ code: 'CONFIRMATION_REQUIRED' });
    await expect(
      e.service.execute(confirmation(estimate.estimateId!, '2'), 'owner'),
    ).rejects.toMatchObject({ code: 'ESTIMATE_CHANGED' });
  });
  expect(e.paid).not.toHaveBeenCalled();
  expect(e.queue.enqueue).not.toHaveBeenCalled();
  expect(JSON.stringify([e.usage, e.snapshots, connection])).not.toContain(
    token,
  );
});

it('charges once, serves the same cells from cache for zero, and requires a second force-refresh confirmation', async () => {
  const e = engine();
  await e.connect();
  const refresh = await e.inWorkspace(() => e.enqueue());
  await e.work();
  await e.inWorkspace(async () => {
    await expect(e.service.refresh(refresh.refreshId)).resolves.toMatchObject({
      status: 'completed',
      actualCredits: '1',
      reservedCredits: '0',
    });
    const cached = await e.enqueue();
    expect(cached).toMatchObject({
      status: 'completed',
      estimatedCredits: '0',
      actualCredits: '0',
      cacheHitCount: 1,
    });
    expect(e.usage).toEqual(
      expect.arrayContaining([
        expect.objectContaining({
          refreshId: cached.refreshId,
          cacheHit: true,
          chargeType: 'free',
        }),
      ]),
    );
    const forced = await e.estimated({ ...defaultInput, forceRefresh: true });
    expect(forced).toMatchObject({
      estimatedCredits: '1',
      forceRefreshExtraCredits: '1',
    });
    await expect(
      e.service.execute(confirmation(forced.estimateId!), 'owner'),
    ).rejects.toMatchObject({ code: 'FORCE_REFRESH_CONFIRMATION_REQUIRED' });
  });
  expect(e.paid).toHaveBeenCalledTimes(1);
});

it('atomically admits only one of two competing reservations', async () => {
  const e = engine();
  await e.connect();
  await e.inWorkspace(async () => {
    await e.budgets.update({ dailyCredits: '1' });
    const [a, b] = await Promise.all([e.estimated(), e.estimated(beta)]);
    const results = await Promise.allSettled([
      e.service.execute(confirmation(a.estimateId!), 'owner'),
      e.service.execute(confirmation(b.estimateId!), 'owner'),
    ]);
    expect(results).toEqual(
      expect.arrayContaining([
        {
          status: 'fulfilled',
          value: expect.objectContaining({ status: 'queued' }) as unknown,
        },
        {
          status: 'rejected',
          reason: expect.objectContaining({
            code: 'DAILY_BUDGET_EXCEEDED',
          }) as unknown,
        },
      ]),
    );
    await expect(e.budgets.read()).resolves.toMatchObject({
      today: { reservedCredits: '1', remainingCredits: '0' },
    });
  });
  expect(e.queue.enqueue).toHaveBeenCalledTimes(1);
  expect(e.paid).not.toHaveBeenCalled();
});

it('coalesces identical concurrent plans and consumes their estimates only once', async () => {
  const e = engine();
  await e.connect();
  await e.inWorkspace(async () => {
    const [a, b] = await Promise.all([e.estimated(), e.estimated()]);
    const [first, second] = await Promise.all([
      e.service.execute(confirmation(a.estimateId!), 'owner'),
      e.service.execute(confirmation(b.estimateId!), 'owner'),
    ]);
    expect(first.refreshId).toBe(second.refreshId);
    await expect(
      e.service.execute(confirmation(a.estimateId!), 'owner'),
    ).rejects.toMatchObject({ code: 'ESTIMATE_USED' });
    await expect(
      e.service.execute(confirmation(b.estimateId!), 'owner'),
    ).rejects.toMatchObject({ code: 'ESTIMATE_USED' });
  });
  expect(e.queue.enqueue).toHaveBeenCalledTimes(1);
});

it('checks the immediately available request, UTC day, UTC month, and provider balance independently', () => {
  const balance = {
    monthlyCredits: '4',
    extraCredits: '0',
    remainingCredits: '4',
    checkedAt: '',
    nextRenewalAt: null,
  } as const;
  const meter = {
    todayUsed: new Prisma.Decimal(2),
    monthUsed: new Prisma.Decimal(10),
    held: new Prisma.Decimal(1),
  };
  expect(
    budgetBlocks(
      {
        perRequestCredits: '1',
        dailyCredits: '4',
        monthlyCredits: '12',
        minimumBalanceCredits: '2',
      },
      meter,
      balance,
      2,
    ),
  ).toEqual([
    'REQUEST_BUDGET_EXCEEDED',
    'DAILY_BUDGET_EXCEEDED',
    'MONTHLY_BUDGET_EXCEEDED',
    'ACCOUNT_BALANCE_TOO_LOW',
  ]);
  expect(
    budgetBlocks(
      {
        perRequestCredits: '2',
        dailyCredits: '5',
        monthlyCredits: '13',
        minimumBalanceCredits: '1',
      },
      meter,
      balance,
      2,
    ),
  ).toEqual([]);
  expect(
    budgetBlocks(
      {
        perRequestCredits: '0',
        dailyCredits: '0',
        monthlyCredits: '0',
        minimumBalanceCredits: '9999',
      },
      meter,
      null,
      0,
    ),
  ).toEqual([]);
});

it('returns a non-executable budget block and reloads balance before the actual paid call', async () => {
  const e = engine();
  await e.connect();
  const refresh = await e.inWorkspace(async () => {
    await e.budgets.update({ perRequestCredits: '0' });
    await expect(e.estimated()).resolves.toMatchObject({
      status: 'blocked',
      estimateId: null,
      blockedBy: ['REQUEST_BUDGET_EXCEEDED'],
    });
    await e.budgets.update({
      perRequestCredits: '1',
      minimumBalanceCredits: '2',
    });
    return e.enqueue();
  });
  e.free.mockResolvedValueOnce({
    result: { current_monthly_api_credits: 2, additional_api_credits: 0 },
    charge: { type: 'free', cost: ZERO },
    error: null,
    retryAfterMs: 0,
  });
  await e.work();
  await e.inWorkspace(() =>
    expect(e.service.refresh(refresh.refreshId)).resolves.toMatchObject({
      status: 'cancelled',
      errorCode: 'ACCOUNT_BALANCE_TOO_LOW',
      actualCredits: '0',
      reservedCredits: '0',
    }),
  );
  expect(e.paid).not.toHaveBeenCalled();
});

it('cancels queued work and invalidates estimates immediately when paused', async () => {
  const e = engine();
  await e.connect();
  const refresh = await e.inWorkspace(async () => {
    const queued = await e.enqueue();
    const pending = await e.estimated(beta);
    const changed = await e.budgets.update({ paidCallsPaused: true });
    expect(changed.cancelledIds).toEqual([queued.refreshId]);
    await expect(
      e.service.execute(confirmation(pending.estimateId!), 'owner'),
    ).rejects.toMatchObject({ code: 'PAID_CALLS_PAUSED' });
    return queued;
  });
  await e.work();
  await e.inWorkspace(() =>
    expect(e.service.refresh(refresh.refreshId)).resolves.toMatchObject({
      status: 'cancelled',
      reservedCredits: '0',
    }),
  );
  expect(e.paid).not.toHaveBeenCalled();
});

it('does not send a paid request after pause is switched during the free balance check', async () => {
  const e = engine();
  await e.connect();
  const refresh = await e.inWorkspace(() => e.enqueue());
  const normal = (await e.free.mock.results[0].value) as Awaited<
    ReturnType<AppTweakClient['free']>
  >;
  let checked = () => {};
  const waiting = new Promise<void>((resolve) => {
    checked = resolve;
  });
  let finish = () => {};
  const response = new Promise<typeof normal>((resolve) => {
    finish = () => resolve(normal);
  });
  e.free.mockImplementationOnce(() => {
    checked();
    return response;
  });
  const worker = e.work();
  await waiting;
  await e.inWorkspace(() => e.budgets.update({ paidCallsPaused: true }));
  finish();
  await worker;
  await e.inWorkspace(() =>
    expect(e.service.refresh(refresh.refreshId)).resolves.toMatchObject({
      status: 'cancelled',
      errorCode: 'PAID_CALLS_PAUSED',
    }),
  );
  expect(e.paid).not.toHaveBeenCalled();
});

it('settles actual credit drift and pauses the entire workspace without dispatching its next refresh', async () => {
  const e = engine();
  await e.connect();
  const [first, next] = await e.inWorkspace(async () => [
    await e.enqueue(),
    await e.enqueue(beta),
  ]);
  e.paid.mockResolvedValueOnce(success(3));
  await e.work();
  await e.work(1);
  expect(e.paid).toHaveBeenCalledTimes(1);
  expect(e.queue.remove).toHaveBeenCalledWith([next.refreshId]);
  await e.inWorkspace(async () => {
    await expect(e.service.refresh(first.refreshId)).resolves.toMatchObject({
      status: 'failed',
      actualCredits: '3',
      errorCode: 'CREDIT_COST_CHANGED',
    });
    await expect(e.service.refresh(next.refreshId)).resolves.toMatchObject({
      status: 'cancelled',
      errorCode: 'CREDIT_COST_CHANGED',
    });
    await expect(e.budgets.read()).resolves.toMatchObject({
      settings: { paidCallsPaused: true },
      today: { usedCredits: '3', reservedCredits: '0' },
    });
  });
});

it.each(['APPTWEAK_UPSTREAM_TIMEOUT', 'APPTWEAK_UPSTREAM_FAILED'] as const)(
  'never retries %s and holds its uncertain charge',
  async (error) => {
    const e = engine();
    await e.connect();
    const row = await e.inWorkspace(() => e.enqueue());
    e.paid.mockResolvedValueOnce({
      result: null,
      charge: null,
      retryAfterMs: 0,
      error,
    });
    await e.work();
    await e.inWorkspace(() =>
      expect(e.service.refresh(row.refreshId)).resolves.toMatchObject({
        status: 'reconciliation_required',
        actualCredits: null,
        reservedCredits: '1',
        errorCode: error,
      }),
    );
    expect(e.paid).toHaveBeenCalledTimes(1);
  },
);

it('keeps fresh snapshots when AppTweak returns valid data without a charge', async () => {
  const e = engine();
  await e.connect();
  const refresh = await e.inWorkspace(() => e.enqueue());
  e.paid.mockResolvedValueOnce({ ...success(), charge: null });
  await e.work();
  expect(e.snapshots).toHaveLength(1);
  await e.inWorkspace(() =>
    expect(e.service.refresh(refresh.refreshId)).resolves.toMatchObject({
      status: 'reconciliation_required',
      actualCredits: null,
      reservedCredits: '1',
      snapshotIds: [e.snapshots[0].id],
    }),
  );
});

it('rechecks a persisted charged reply across price versions and saves snapshots once', async () => {
  const e = engine();
  await e.connect();
  const row = await e.inWorkspace(() => e.enqueue());
  jest
    .spyOn(e.prisma.externalDataSnapshot, 'createManyAndReturn')
    .mockRejectedValueOnce(new Error('interrupted snapshot write'));
  await expect(e.work()).rejects.toMatchObject({
    code: 'APPTWEAK_REFRESH_INTERRUPTED',
  });
  expect(e.snapshots).toHaveLength(0);
  const parent = e.usage.find((item) => item.id === row.refreshId)!;
  parent.priceVersion = 'previous-price-version';
  parent.errorCode = 'APPTWEAK_UPSTREAM_TIMEOUT';
  await e.inWorkspace(async () => {
    await expect(e.service.refresh(row.refreshId)).resolves.toMatchObject({
      status: 'reconciliation_required',
      reservedCredits: '1',
      actualCredits: null,
      requests: [{ unknownCostReason: null }],
    });
    const results = await Promise.all([
      e.service.recheck(row.refreshId, 'owner'),
      e.service.recheck(row.refreshId, 'owner'),
    ]);
    for (const result of results)
      expect(result).toMatchObject({
        status: 'completed',
        actualCredits: '1',
        reservedCredits: '0',
        freshSnapshotCount: 1,
        snapshotIds: [e.snapshots[0].id],
        lastSyncedAt: expect.any(String) as unknown,
      });
  });
  expect(e.paid).toHaveBeenCalledTimes(1);
  expect(e.snapshots).toHaveLength(1);
});

it('keeps the original response time when a late receipt restores snapshots', async () => {
  const e = engine();
  await e.connect();
  const row = await e.inWorkspace(() => e.enqueue());
  jest
    .spyOn(e.prisma.externalDataSnapshot, 'createManyAndReturn')
    .mockRejectedValueOnce(new Error('interrupted snapshot write'));
  await expect(e.work()).rejects.toMatchObject({
    code: 'APPTWEAK_REFRESH_INTERRUPTED',
  });
  const observedAt = new Date('2026-12-30T09:00:00.000Z');
  const newerSync = new Date('2026-12-30T10:00:00.000Z');
  await e.inWorkspace(async () => {
    const child = e.usage.find(
      (item) => item.refreshId === row.refreshId && item.kind === 'request',
    )!;
    const receipt = receiptOf(child.parameters);
    child.parameters = asJson({
      ...(child.parameters as Prisma.JsonObject),
      paidReceipt: {
        ...receipt!,
        observedAt: observedAt.toISOString(),
      },
    });
    e.connectionRows[0].lastSyncedAt = newerSync;
    await e.service.recheck(row.refreshId, 'owner');
  });
  expect(e.snapshots).toHaveLength(1);
  expect(e.snapshots[0].fetchedAt).toEqual(observedAt);
  expect(e.connectionRows[0].lastSyncedAt).toEqual(newerSync);
});

it('does not move the parent settlement time on an unchanged recheck', async () => {
  const e = engine();
  await e.connect();
  const row = await e.inWorkspace(() => e.enqueue());
  e.paid.mockResolvedValueOnce({
    result: null,
    charge: null,
    retryAfterMs: 0,
    error: 'APPTWEAK_UPSTREAM_TIMEOUT',
  });
  await e.work();
  const parent = e.usage.find((item) => item.id === row.refreshId)!;
  const settledAt = parent.settledAt;
  const durationMs = parent.durationMs;
  expect(settledAt).not.toBeNull();
  expect(durationMs).not.toBeNull();
  await new Promise<void>((resolve) => setTimeout(resolve, 20));
  await e.inWorkspace(() => e.service.recheck(row.refreshId, 'owner'));
  expect(parent.settledAt).toEqual(settledAt);
  expect(parent.durationMs).toBe(durationMs);
});

it('confirms a recorded uncharged refusal without sending a new paid call', async () => {
  const e = engine();
  await e.connect();
  const row = await e.inWorkspace(() => e.enqueue());
  e.paid.mockResolvedValueOnce({
    charge: { type: 'free', cost: ZERO },
    error: 'APPTWEAK_INVALID_PARAMETERS',
    result: null,
    retryAfterMs: 0,
    upstream: {
      status: 422,
      type: 'ValidationError',
      code: null,
      message: 'Unsupported country',
    },
  });
  const child = e.usage.find((item) => item.refreshId === row.refreshId)!;
  const update = e.prisma.externalDataUsage.updateMany.bind(
    e.prisma.externalDataUsage,
  );
  const updates = jest
    .spyOn(e.prisma.externalDataUsage, 'updateMany')
    .mockImplementation((options) => {
      if (options.data.status === 'failed') {
        updates.mockRestore();
        throw new Error('interrupted settlement');
      }
      return update(options);
    });
  await expect(e.work()).rejects.toMatchObject({
    code: 'APPTWEAK_REFRESH_INTERRUPTED',
  });
  expect(child.reservedCredits.toString()).toBe('1');
  await e.inWorkspace(() =>
    expect(e.service.recheck(row.refreshId, 'owner')).resolves.toMatchObject({
      status: 'failed',
      actualCredits: '0',
      reservedCredits: '0',
      errorCode: 'APPTWEAK_INVALID_PARAMETERS',
      requests: [
        {
          status: 'failed',
          actualCredits: '0',
          upstream: { status: 422, type: 'ValidationError' },
        },
      ],
    }),
  );
  expect(e.paid).toHaveBeenCalledTimes(1);
});

it('expires an unprovable hold without claiming a zero charge or reissuing the request', async () => {
  const e = engine();
  await e.connect();
  const row = await e.inWorkspace(() => e.enqueue());
  e.paid.mockResolvedValueOnce({ ...success(), charge: null });
  await e.work();
  await e.inWorkspace(async () => {
    await expect(
      e.service.recheck(row.refreshId, 'owner'),
    ).resolves.toMatchObject({
      status: 'reconciliation_required',
      reservedCredits: '1',
      actualCredits: null,
      balanceCheck: 'refreshed',
      freshSnapshotCount: 1,
    });
    const parent = e.usage.find((item) => item.id === row.refreshId)!;
    parent.reservedAt = new Date(Date.now() - 25 * 60 * 60_000);
    await expect(e.budgets.read()).resolves.toMatchObject({
      today: { reservedCredits: '0' },
    });
    await expect(
      e.service.recheck(row.refreshId, 'owner'),
    ).resolves.toMatchObject({
      status: 'reconciliation_required',
      actualCredits: null,
      reservedCredits: '0',
      freshSnapshotCount: 1,
    });
    expect(parent.reservedCredits.isZero()).toBe(true);
  });
  await e.inWorkspace(
    () =>
      expect(e.service.recheck(row.refreshId, 'owner')).rejects.toMatchObject({
        code: 'REFRESH_NOT_FOUND',
      }),
    'workspace-b',
  );
  expect(e.paid).toHaveBeenCalledTimes(1);
  expect(e.snapshots).toHaveLength(1);
});

it('retries a free 429 only after a new admission check and preserves both ledger rows', async () => {
  const e = engine();
  await e.connect();
  const row = await e.inWorkspace(() => e.enqueue());
  e.paid.mockResolvedValueOnce({
    result: null,
    charge: { cost: ZERO, type: 'free' },
    retryAfterMs: 0,
    error: 'APPTWEAK_RATE_LIMITED',
  });
  await e.work();
  expect(e.paid).toHaveBeenCalledTimes(2);
  expect(
    e.usage
      .filter(({ refreshId }) => refreshId === row.refreshId)
      .map(({ status, actualCredits }) => [status, actualCredits?.toNumber()]),
  ).toEqual([
    ['failed', 0],
    ['completed', 1],
  ]);
  await e.inWorkspace(() =>
    expect(e.service.refresh(row.refreshId)).resolves.toMatchObject({
      status: 'completed',
      actualCredits: '1',
    }),
  );
});

it('retains workspace usage on replacement, but hides retired snapshots and revokes the old credential', async () => {
  const e = engine();
  const original = await e.connect();
  await e.inWorkspace(() => e.enqueue());
  await e.work();
  await e.inWorkspace(async () => {
    const replacement = await e.connections.connect(
      'fixture-different-token',
      'owner',
    );
    expect(replacement.id).not.toBe(original.id);
    const fresh = await e.estimated();
    expect(fresh).toMatchObject({
      estimatedCredits: '1',
      cacheHitObjectCount: 0,
    });
    await expect(e.budgets.read()).resolves.toMatchObject({
      today: { usedCredits: '1' },
    });
  });
  expect(e.usage).toEqual(
    expect.arrayContaining([
      expect.objectContaining({ connectionId: original.id }),
    ]),
  );
});

it('disconnects, optionally purges stored data, and fences a retained worker job', async () => {
  const e = engine();
  await e.connect();
  await e.inWorkspace(() => e.enqueue());
  await e.work();
  const row = await e.inWorkspace(async () => {
    const queued = await e.enqueue(beta);
    await e.connections.disconnect(true);
    await expect(e.connections.state()).resolves.toMatchObject({
      connection: null,
    });
    return queued;
  });
  const freeBefore = e.free.mock.calls.length;
  await e.work(1);
  expect(e.paid).toHaveBeenCalledTimes(1);
  expect(e.free).toHaveBeenCalledTimes(freeBefore);
  expect(e.snapshots).toHaveLength(0);
  await e.inWorkspace(() =>
    expect(e.service.refresh(row.refreshId)).resolves.toMatchObject({
      status: 'cancelled',
      errorCode: 'CONNECTION_CHANGED',
    }),
  );
});

it('keeps a rejected replacement from changing the existing connection', async () => {
  const e = engine();
  const original = await e.connect();
  e.free.mockResolvedValueOnce({
    result: null,
    charge: { cost: ZERO, type: 'free' },
    retryAfterMs: 0,
    error: 'CREDENTIAL_REJECTED',
  });
  await e.inWorkspace(async () => {
    await expect(
      e.connections.connect('fixture-rejected-token', 'owner'),
    ).rejects.toMatchObject({ code: 'CREDENTIAL_REJECTED' });
    await expect(e.connections.state()).resolves.toMatchObject({
      connection: { id: original.id, status: 'active' },
    });
  });
});

it('uses workspace context for isolated estimates, budget reservations and worker jobs', async () => {
  const e = engine();
  const a = await e.connect();
  const b = await e.connect('workspace-b');
  const both = await e.inWorkspace(async () => ({
    queued: await e.enqueue(),
    pending: await e.estimated(beta),
  }));
  await e.inWorkspace(async () => {
    await expect(
      e.service.refresh(both.queued.refreshId),
    ).rejects.toMatchObject({ code: 'REFRESH_NOT_FOUND' });
    await expect(
      e.service.execute(confirmation(both.pending.estimateId!), 'owner'),
    ).rejects.toMatchObject({ code: 'ESTIMATE_NOT_FOUND' });
    await expect(e.budgets.read()).resolves.toMatchObject({
      today: { reservedCredits: '0' },
    });
    await expect(e.connections.state()).resolves.toMatchObject({
      connection: { id: b.id },
    });
  }, 'workspace-b');
  const queued = (
    e.queue.enqueue.mock.calls[0] as [RefreshJob] | undefined
  )?.[0];
  if (!queued) throw new Error('missing queued job');
  const data = {
    ...queued,
    workspaceId: 'workspace-b',
  };
  await e.worker.process({ data } as Parameters<typeof e.worker.process>[0]);
  expect(e.paid).not.toHaveBeenCalled();
  await e.work();
  expect(e.snapshots).toEqual([
    expect.objectContaining({ workspaceId: 'workspace-a', connectionId: a.id }),
  ]);
});

it('records a final provider throttle as a failed paid attempt and releases its reservation', async () => {
  const e = engine();
  await e.connect();
  const row = await e.inWorkspace(() => e.enqueue());
  e.paid.mockResolvedValueOnce({
    result: null,
    charge: { cost: ZERO, type: 'free' },
    retryAfterMs: 60_000,
    error: 'APPTWEAK_RATE_LIMITED',
  });
  await e.work();
  expect(e.paid).toHaveBeenCalledTimes(1);
  await e.inWorkspace(async () => {
    await expect(e.service.refresh(row.refreshId)).resolves.toMatchObject({
      status: 'failed',
      reservedCredits: '0',
      actualCredits: '0',
      errorCode: 'APPTWEAK_RATE_LIMITED',
    });
    await expect(e.budgets.read()).resolves.toMatchObject({
      today: { usedCredits: '0', reservedCredits: '0' },
    });
  });
});

it('refuses a confirmed job when its actor is no longer a workspace owner', async () => {
  const e = engine();
  await e.connect();
  const row = await e.inWorkspace(() => e.enqueue());
  e.owner.mockResolvedValueOnce(null);
  await e.work();
  expect(e.paid).not.toHaveBeenCalled();
  await e.inWorkspace(() =>
    expect(e.service.refresh(row.refreshId)).resolves.toMatchObject({
      status: 'cancelled',
      reservedCredits: '0',
      errorCode: 'APPTWEAK_ACCESS_DENIED',
    }),
  );
});

it('reconciles a late known reply without losing its snapshot or counting its cost twice', async () => {
  const e = engine();
  await e.connect();
  const row = await e.inWorkspace(() => e.enqueue());
  let signal = () => {};
  let finish = () => {};
  const began = new Promise<void>((resolve) => {
    signal = resolve;
  });
  e.paid.mockImplementationOnce(
    () =>
      new Promise((resolve) => {
        finish = () => resolve(success());
        signal();
      }),
  );
  const running = e.work();
  await began;
  e.usage.find(({ id }) => id === row.refreshId)!.startedAt = new Date(
    Date.now() - 11 * 60_000,
  );
  await e.inWorkspace(async () => {
    await e.estimated(beta);
    await expect(e.service.refresh(row.refreshId)).resolves.toMatchObject({
      status: 'reconciliation_required',
      reservedCredits: '1',
      actualCredits: null,
    });
  });
  finish();
  await running;
  await e.inWorkspace(async () => {
    await expect(e.service.refresh(row.refreshId)).resolves.toMatchObject({
      status: 'completed',
      reservedCredits: '0',
      actualCredits: '1',
      snapshotIds: [e.snapshots[0].id],
    });
    await expect(e.budgets.read()).resolves.toMatchObject({
      today: { usedCredits: '1', reservedCredits: '0' },
    });
  });
});

it('lists only workspace request entries, including zero-cost cache hits, with isolated cursors', async () => {
  const e = engine();
  const usage = new AppTweakUsageService(e.prisma);
  const connection = await e.connect();
  const row = await e.inWorkspace(() => e.enqueue());
  await e.work();
  const cached = await e.inWorkspace(() => e.enqueue());
  const paidEntry = e.usage.find(
    ({ kind, refreshId }) => kind === 'request' && refreshId === row.refreshId,
  )!;
  const cacheEntry = e.usage.find(
    ({ kind, refreshId }) =>
      kind === 'request' && refreshId === cached.refreshId,
  )!;
  cacheEntry.createdAt = new Date(+paidEntry.createdAt + 1);
  await e.connect('workspace-b');
  await e.inWorkspace(async () => {
    const filter = {
      appId: 'app',
      endpoint: 'keyword_metrics',
      limit: 1,
    } as const;
    const first = await usage.list(filter);
    expect(first.items).toMatchObject([
      { connectionId: connection.id, cacheHit: true, actualCredits: '0' },
    ]);
    expect(first.nextCursor).toBe(first.items[0].id);
    const second = await usage.list({ ...filter, cursor: first.nextCursor! });
    expect(second.items).toMatchObject([
      {
        refreshId: row.refreshId,
        cacheHit: false,
        actualCredits: '1',
        reservedCredits: '0',
      },
    ]);
    expect(second.nextCursor).toBeNull();
    await e.inWorkspace(async () => {
      await expect(
        usage.list({ ...filter, cursor: first.nextCursor! }),
      ).resolves.toEqual({ items: [], nextCursor: null });
      await expect(usage.list(filter)).resolves.toEqual({
        items: [],
        nextCursor: null,
      });
    }, 'workspace-b');
  });
});

it('does not send the rest of a batch after its capability is switched off while a call is in flight', async () => {
  const e = engine();
  await e.connect();
  const [target] = defaultInput.targets;
  const input = {
    ...defaultInput,
    targets: [
      {
        ...target,
        keywords: [
          'alpha',
          ...Array.from({ length: 10 }, (_, index) => `word ${index}`),
        ],
      },
    ],
  };
  const row = await e.inWorkspace(() => e.enqueue(input));
  expect(row.reservedCredits).toBe('2');
  let signal = () => {};
  let finish = () => {};
  const began = new Promise<void>((resolve) => {
    signal = resolve;
  });
  e.paid.mockImplementationOnce(
    (_token, { keywords }) =>
      new Promise((resolve) => {
        finish = () =>
          resolve({
            ...success(),
            result: Object.fromEntries(
              keywords.map((keyword) => [
                keyword,
                { volume: { value: 20, date: '2026-12-28' } },
              ]),
            ),
          });
        signal();
      }),
  );
  const running = e.work();
  await began;
  await e.inWorkspace(() => e.budgets.update({ volumeEnabled: false }));
  finish();
  await running;
  expect(e.paid).toHaveBeenCalledTimes(1);
  await e.inWorkspace(async () => {
    await expect(e.service.refresh(row.refreshId)).resolves.toMatchObject({
      status: 'partial',
      reservedCredits: '0',
      actualCredits: '1',
      errorCode: 'CAPABILITY_DISABLED',
    });
    await expect(e.budgets.read()).resolves.toMatchObject({
      today: { usedCredits: '1', reservedCredits: '0' },
    });
  });
});
