import { Prisma } from '@prisma/client';
import { APPTWEAK_BUDGET_DEFAULTS } from '@asobeast/shared';
import type { OnDemandLimiter } from '../auth/on-demand.limiter';
import type { KeywordPairTracker } from '../keywords/keyword-pair-tracker';
import type { PrismaService } from '../prisma/prisma.service';
import { stateOf } from './budget.store';
import { CsvImportService } from './csv-import.service';
import { snapshotSources } from './snapshot-sources';

const files = [
  {
    originalname: 'stats.csv',
    buffer: Buffer.from(
      'App ID,Store,Device,Country Code,Language Code,Keyword,Volume,Difficulty\n123,iOS,iphone,us,us,habit,30,54',
    ),
  },
];

function services() {
  let workspaceId = 'workspace-a';
  const budgets = new Map<
    string,
    { csvConnectionId: string; activeConnection: null }
  >();
  const app = jest.fn(({ where }: { where: { id: string } }) =>
    where.id === `app-${workspaceId.at(-1)}`
      ? {
          id: where.id,
          workspaceId,
          store: 'APP_STORE',
          storeAppId: '123',
          country: 'us',
        }
      : null,
  );
  const createConnection = jest.fn(() => ({ id: `csv-${workspaceId}` }));
  const createBudget = jest.fn(
    ({ data }: { data: { csvConnectionId: string } }) => {
      budgets.set(workspaceId, { ...data, activeConnection: null });
    },
  );
  const snapshots = jest
    .fn<Promise<unknown>, [Prisma.ExternalDataSnapshotCreateManyArgs]>()
    .mockResolvedValue({ count: 2 });
  const useCredits = jest.fn();
  const updateBudget = jest.fn();
  const tx = {
    app: { findFirst: app },
    $executeRaw: jest.fn(),
    externalDataBudget: {
      findFirst: () => {
        const budget = budgets.get(workspaceId);
        return budget ? { ...APPTWEAK_BUDGET_DEFAULTS, ...budget } : null;
      },
      create: createBudget,
      updateMany: updateBudget,
    },
    externalDataConnection: { create: createConnection },
    externalDataSnapshot: { createMany: snapshots },
    externalDataUsage: { create: useCredits },
  } as unknown as Prisma.TransactionClient;
  const prisma = {
    app: tx.app,
    withTransaction: <T>(
      run: (client: Prisma.TransactionClient) => Promise<T>,
    ) => run(tx),
  } as unknown as PrismaService;
  const plan = jest.fn().mockResolvedValue({
    plan: { results: [{ status: 'overQuota' }], additions: [] },
  });
  const track = jest.fn();
  const pairs = { plan, write: track } as unknown as KeywordPairTracker;
  const consume = jest.fn();
  const limiter = { consume } as unknown as OnDemandLimiter;
  return {
    service: new CsvImportService(prisma, pairs, limiter),
    tx,
    snapshots,
    app,
    plan,
    track,
    consume,
    useCredits,
    createBudget,
    createConnection,
    updateBudget,
    inWorkspace: (id: string) => {
      workspaceId = id;
    },
    withCsvSource: (id: string) => {
      budgets.set(workspaceId, { csvConnectionId: id, activeConnection: null });
    },
  };
}

it('previews without writing and stores CSV data with no API key, paid connection or ledger entries', async () => {
  const {
    service,
    tx,
    snapshots,
    createConnection,
    createBudget,
    track,
    consume,
    useCredits,
  } = services();
  const preview = await service.preview('app-a', files);
  expect(preview).toMatchObject({
    metrics: 2,
    estimatedCredits: '0',
    newKeywords: 0,
    overQuota: 1,
  });
  expect(createConnection).not.toHaveBeenCalled();
  expect(snapshots).not.toHaveBeenCalled();
  expect(
    await service.import(
      { appId: 'app-a', previewId: preview.previewId, trackKeywords: true },
      files,
    ),
  ).toMatchObject({ metrics: 2, tracked: 0, creditCost: '0' });
  expect(createConnection.mock.calls).toHaveLength(1);
  expect(createConnection).toHaveBeenCalledWith({
    data: {
      workspaceId: 'workspace-a',
      status: 'disconnected',
      credentialFingerprint: 'csv',
      verifiedAt: expect.any(Date) as Date,
      disconnectedAt: expect.any(Date) as Date,
    },
    select: { id: true },
  });
  expect(createBudget).toHaveBeenCalledWith({
    data: { workspaceId: 'workspace-a', csvConnectionId: 'csv-workspace-a' },
  });
  expect(await stateOf(tx)).toMatchObject({ connection: null });
  expect(await snapshotSources(tx, false)).toEqual(['csv-workspace-a']);
  expect(snapshots.mock.calls[0][0].data).toContainEqual(
    expect.objectContaining({
      workspaceId: 'workspace-a',
      connectionId: 'csv-workspace-a',
      metric: 'volume',
      value: 30,
    }),
  );
  expect(track).not.toHaveBeenCalled();
  expect(consume).not.toHaveBeenCalled();
  expect(useCredits).not.toHaveBeenCalled();
});

it('uses the existing CSV source and writes tracking and snapshots through the same quota admission', async () => {
  const {
    service,
    tx,
    plan,
    track,
    consume,
    snapshots,
    createConnection,
    withCsvSource,
  } = services();
  withCsvSource('existing-csv');
  const additions = [
    {
      candidate: { index: 0, text: 'habit', country: 'us' },
      status: 'new',
      opensMarket: false,
    },
  ];
  plan.mockResolvedValue({ plan: { results: [{ status: 'new' }], additions } });
  track.mockImplementation(
    async (
      _app: unknown,
      _additions: unknown,
      within: (client: Prisma.TransactionClient) => Promise<void>,
      spend: () => Promise<void>,
    ) => {
      await within(tx);
      await spend();
      return 1;
    },
  );
  const preview = await service.preview('app-a', files);
  expect(preview.newKeywords).toBe(1);
  expect(preview.files[0].newKeywords).toBe(1);
  await expect(
    service.import(
      { appId: 'app-a', previewId: preview.previewId, trackKeywords: true },
      files,
    ),
  ).resolves.toMatchObject({ tracked: 1, creditCost: '0' });
  expect(consume).toHaveBeenCalledWith('refresh');
  expect(track).toHaveBeenCalledWith(
    expect.objectContaining({ id: 'app-a' }),
    additions,
    expect.any(Function),
    expect.any(Function),
  );
  expect(createConnection).not.toHaveBeenCalled();
  expect(snapshots.mock.calls[0][0].data).toContainEqual(
    expect.objectContaining({ connectionId: 'existing-csv' }),
  );
});

it('refuses a foreign app and will not reuse a preview for the same store app in another workspace', async () => {
  const { service, app, inWorkspace, snapshots, createBudget } = services();
  const preview = await service.preview('app-a', files);
  inWorkspace('workspace-b');
  await expect(service.preview('app-a', files)).rejects.toMatchObject({
    code: 'TARGET_NOT_FOUND',
  });
  await expect(
    service.import(
      { appId: 'app-b', previewId: preview.previewId, trackKeywords: false },
      files,
    ),
  ).rejects.toMatchObject({ code: 'CSV_PREVIEW_CHANGED' });
  expect(app).toHaveBeenLastCalledWith(
    expect.objectContaining({ where: { id: 'app-b', primaryAppId: null } }),
  );
  expect(createBudget).not.toHaveBeenCalled();
  expect(snapshots).not.toHaveBeenCalled();
});
