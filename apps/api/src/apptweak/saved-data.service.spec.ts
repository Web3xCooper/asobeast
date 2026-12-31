import type { ExternalDataSnapshot, Prisma } from '@prisma/client';
import type { PrismaService } from '../prisma/prisma.service';
import type { BudgetStore } from './budget.store';
import type { AppTweakConnectionService } from './connection.service';
import { AppTweakSavedDataService, snapshotView } from './saved-data.service';

const now = new Date('2026-12-28T12:00:00Z');
const snapshot = {
  id: 'snapshot-a',
  workspaceId: 'workspace-a',
  connectionId: 'connection-a',
  appId: 'app-a',
  keyword: 'alpha',
  store: 'APP_STORE',
  country: 'us',
  language: 'en-US',
  device: 'iphone',
  metric: 'rank',
  endpoint: 'keyword_rankings',
  source: 'apptweak',
  fetchedAt: new Date('2026-12-28T10:00:00Z'),
  expiresAt: now,
  dataDate: new Date('2026-12-28'),
  value: { state: 'unranked', position: null },
  raw: { private: 'raw upstream input' },
  cacheKey: 'cache-key',
  scopeKey: 'scope-key',
} satisfies ExternalDataSnapshot;

function fixture() {
  const app = jest.fn(() =>
    Promise.resolve({
      id: 'app-a',
      store: 'APP_STORE',
      country: 'us',
      primaryAppId: null,
    }),
  );
  const result = jest.fn(() =>
    Promise.resolve([snapshot, { ...snapshot, id: 'snapshot-b' }]),
  );
  const budget = jest.fn(
    (): Promise<{
      activeConnectionId?: string | null;
      csvConnectionId?: string | null;
    }> => Promise.resolve({ activeConnectionId: 'connection-a' }),
  );
  const connection = jest.fn(() =>
    Promise.resolve({ id: 'connection-a', status: 'active' }),
  );
  const findSnapshot = jest.fn((): Promise<ExternalDataSnapshot | null> =>
    Promise.resolve(snapshot),
  );
  const findOverride = jest.fn((): Promise<{ id: string } | null> =>
    Promise.resolve(null),
  );
  const writeOverride = jest.fn(() =>
    Promise.resolve({
      id: 'override-a',
      snapshotId: 'snapshot-a',
      adoptedAt: now,
    }),
  );
  const remove = jest.fn(() => Promise.resolve({ count: 1 }));
  const tx = {
    app: { findFirst: app },
    $queryRaw: result,
    externalDataBudget: { findFirst: budget },
    externalDataConnection: { findFirst: connection },
    externalDataSnapshot: { findFirst: findSnapshot },
    externalDataOverride: {
      findFirst: findOverride,
      create: writeOverride,
      update: writeOverride,
      deleteMany: remove,
    },
  } as unknown as Prisma.TransactionClient;
  const prisma = {
    withTransaction: <T>(
      read: (client: Prisma.TransactionClient) => Promise<T>,
    ) => read(tx),
  } as unknown as PrismaService;
  const budgets = {
    locked: <T>(
      write: (client: Prisma.TransactionClient, id: string) => Promise<T>,
    ) => write(tx, 'workspace-a'),
  } as unknown as BudgetStore;
  const service = new AppTweakSavedDataService(prisma, budgets, {
    available: true,
  } as AppTweakConnectionService);
  return {
    service,
    result,
    budget,
    findSnapshot,
    findOverride,
    writeOverride,
    remove,
  };
}

it('reports a known unranked value as stale without disclosing upstream raw data', () => {
  const view = snapshotView(snapshot, now);
  expect(view).toMatchObject({
    id: 'snapshot-a',
    dataDate: '2026-12-28',
    stale: true,
    value: { state: 'unranked', position: null },
  });
  expect(view).not.toHaveProperty('raw');
  expect(view).not.toHaveProperty('workspaceId');
});

it('pages scoped results and does not query snapshots after detach or with an invisible cursor', async () => {
  const f = fixture();
  await expect(
    f.service.read({ appId: 'app-a', limit: 1 }),
  ).resolves.toMatchObject({
    items: [{ id: 'snapshot-a' }],
    nextCursor: 'snapshot-a',
  });
  f.findSnapshot.mockResolvedValueOnce(null);
  await expect(
    f.service.read({ appId: 'app-a', cursor: 'foreign' }),
  ).resolves.toEqual({ items: [], nextCursor: null });
  expect(f.findSnapshot).toHaveBeenCalledWith(
    expect.objectContaining({
      where: { id: 'foreign', connectionId: 'connection-a' },
    }),
  );
  f.budget.mockResolvedValueOnce({ activeConnectionId: null });
  await expect(f.service.read({ appId: 'app-a' })).resolves.toEqual({
    items: [],
    nextCursor: null,
  });
  expect(f.result).toHaveBeenCalledTimes(1);
});

it('rejects absent snapshots, no-data ranks and null scores before writing an override', async () => {
  const f = fixture();
  f.findSnapshot
    .mockResolvedValueOnce(null)
    .mockResolvedValueOnce({
      ...snapshot,
      value: { state: 'no_data', position: null },
    })
    .mockResolvedValueOnce({
      ...snapshot,
      metric: 'volume',
      appId: null,
      value: null,
    });
  await expect(f.service.adopt('foreign', 'owner')).rejects.toMatchObject({
    code: 'SNAPSHOT_NOT_FOUND',
  });
  for (let index = 0; index < 2; index++)
    await expect(f.service.adopt('snapshot-a', 'owner')).rejects.toMatchObject({
      code: 'NON_CALIBRATABLE_SNAPSHOT',
    });
  expect(f.writeOverride).not.toHaveBeenCalled();
});

it('pins the exact adopted snapshot and restores only overrides on the active connection', async () => {
  const f = fixture();
  await expect(f.service.adopt('snapshot-a', 'owner')).resolves.toEqual({
    id: 'override-a',
    snapshotId: 'snapshot-a',
    adoptedAt: now.toISOString(),
  });
  expect(f.writeOverride).toHaveBeenCalledWith({
    data: {
      snapshotId: 'snapshot-a',
      adoptedByUserId: 'owner',
      adoptedAt: expect.any(Date) as unknown,
      workspaceId: 'workspace-a',
      connectionId: 'connection-a',
      scopeKey: 'scope-key',
    },
  });
  f.findOverride.mockResolvedValueOnce({ id: 'override-a' });
  await f.service.adopt('snapshot-a', 'owner');
  expect(f.writeOverride).toHaveBeenLastCalledWith({
    where: { id: 'override-a' },
    data: {
      snapshotId: 'snapshot-a',
      adoptedByUserId: 'owner',
      adoptedAt: expect.any(Date) as unknown,
    },
  });
  await expect(f.service.restore('override-a')).resolves.toBeUndefined();
  expect(f.remove).toHaveBeenCalledWith({
    where: { id: 'override-a', connectionId: 'connection-a' },
  });
  f.remove.mockResolvedValueOnce({ count: 0 });
  await expect(f.service.restore('foreign')).rejects.toMatchObject({
    code: 'OVERRIDE_NOT_FOUND',
  });
});
