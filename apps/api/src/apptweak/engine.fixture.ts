import {
  Prisma,
  type ExternalDataBudget,
  type ExternalDataConnection,
  type ExternalDataUsage,
} from '@prisma/client';
import type { AppTweakFetchEstimateRequest } from '@asobeast/shared';
import { SecretBox } from '../common/crypto/secret-box';
import { WorkspaceContext } from '../common/tenancy/workspace-context';
import type { PrismaService } from '../prisma/prisma.service';
import { AppTweakClient, type ProviderReply } from './apptweak.client';
import { AppTweakWorker } from './apptweak.worker';
import { BudgetStore } from './budget.store';
import { AppTweakConnectionService } from './connection.service';
import { ZERO } from './credits';
import type { FetchPlanner } from './fetch-planner.service';
import { planOf, type Candidate } from './fetch-plan';
import { AppTweakFetchService } from './fetch.service';
import { PaidCallExecutor } from './paid-call.service';
import type { AppTweakQueue, RefreshJob } from './queue';

const market = {
  store: 'APP_STORE',
  country: 'us',
  language: 'en-US',
  device: 'iphone',
} as const;
export const defaultInput = {
  targets: [{ appId: 'app', market, keywords: ['alpha'] }],
  metrics: ['volume'],
} satisfies AppTweakFetchEstimateRequest;
export const token = 'fixture-apptweak-test-value';
export const success = (cost = 1): ProviderReply => ({
  result: { alpha: { volume: { value: 20, date: '2026-12-28' } } },
  charge: { type: 'credits', cost: new Prisma.Decimal(cost) },
  retryAfterMs: 0,
  error: null,
});

function budgetOf(workspaceId: string): ExternalDataBudget {
  return {
    workspaceId,
    activeConnectionId: null,
    csvConnectionId: null,
    paidCallsPaused: false,
    volumeEnabled: false,
    difficultyEnabled: false,
    keywordRankingsEnabled: false,
    keywordSuggestionsEnabled: false,
    downloadEstimatesEnabled: false,
    revenueEstimatesEnabled: false,
    perRequestCredits: new Prisma.Decimal(20),
    dailyCredits: new Prisma.Decimal(50),
    monthlyCredits: new Prisma.Decimal(500),
    minimumBalanceCredits: null,
    dailyWarningPercent: 80,
    keywordMetricsTtlSeconds: 604800,
    keywordRankingsTtlSeconds: 86400,
    keywordSuggestionsTtlSeconds: 604800,
    emptyResultTtlSeconds: 86400,
    updatedAt: new Date(),
  };
}

function connectionOf(workspaceId: string): ExternalDataConnection {
  return {
    id: '',
    workspaceId,
    status: 'active',
    credentialCiphertext: null,
    credentialFingerprint: '',
    credentialVersion: 1,
    accountRef: null,
    balanceMonthlyCredits: null,
    balanceExtraCredits: null,
    balanceCheckedAt: null,
    nextRenewalAt: null,
    lastSyncedAt: null,
    lastErrorCode: null,
    verifiedAt: new Date(),
    disconnectedAt: null,
    createdAt: new Date(),
  };
}

function usageOf(workspaceId: string): ExternalDataUsage {
  return {
    id: '',
    workspaceId,
    connectionId: '',
    credentialVersion: 1,
    actorUserId: '',
    appIds: [],
    snapshotIds: [],
    refreshId: null,
    kind: 'refresh',
    status: 'estimated',
    endpoint: null,
    chargeType: null,
    cacheHit: null,
    parameters: null,
    priceVersion: null,
    estimatedCredits: ZERO,
    reservedCredits: ZERO,
    actualCredits: null,
    confirmedAt: null,
    estimateExpiresAt: null,
    reservedAt: null,
    startedAt: null,
    settledAt: null,
    durationMs: null,
    errorCode: null,
    createdAt: new Date(),
  };
}

type Where = Record<string, unknown>;

function matches(row: Record<string, unknown>, where: Where = {}): boolean {
  return Object.entries(where).every(([key, expected]) => {
    const actual = row[key];
    if (expected === undefined) return true;
    if (key === 'OR')
      return (expected as Where[]).some((part) => matches(row, part));
    if (expected === null || typeof expected !== 'object')
      return actual === expected;
    const rule = expected as Where;
    if ('in' in rule) return (rule.in as unknown[]).includes(actual);
    if ('not' in rule) return actual !== rule.not;
    if ('has' in rule)
      return Array.isArray(actual) && actual.includes(rule.has);
    if ('path' in rule) {
      const value = (actual as Where | null)?.[(rule.path as string[])[0]];
      return 'equals' in rule
        ? value === rule.equals
        : Array.isArray(value) &&
            (rule.array_contains as unknown[]).every((entry) =>
              value.includes(entry),
            );
    }
    if (actual instanceof Date || actual instanceof Prisma.Decimal) {
      const now = Number(actual);
      return (
        (rule.lt === undefined || now < Number(rule.lt)) &&
        (rule.lte === undefined || now <= Number(rule.lte)) &&
        (rule.gt === undefined || now > Number(rule.gt)) &&
        (rule.gte === undefined || now >= Number(rule.gte))
      );
    }
    return (
      typeof actual === 'string' &&
      typeof rule.lt === 'string' &&
      actual < rule.lt
    );
  });
}

function fixtureStore(workspace: WorkspaceContext) {
  const budgets: ExternalDataBudget[] = [];
  const connections: ExternalDataConnection[] = [];
  const usage: ExternalDataUsage[] = [];
  const snapshots: {
    id: string;
    workspaceId: string;
    connectionId: string;
    fetchedAt: Date;
    expiresAt: Date;
  }[] = [];
  const cached = new Map<string, Map<string, string>>();
  const locks = new Map<string, Promise<void>>();
  let seq = 0;
  const scope = () => workspace.require('fixture');
  const visible = <T extends { workspaceId: string }>(
    rows: T[],
    where?: Where,
  ): T[] =>
    rows.filter((row) => row.workspaceId === scope() && matches(row, where));
  function update<T extends object>(row: T, data: Record<string, unknown>): T {
    for (const [key, value] of Object.entries(data)) {
      if (value === undefined) continue;
      const current = Reflect.get(row, key) as unknown;
      const next =
        value && typeof value === 'object' && 'increment' in value
          ? Number(current) + Number(value.increment)
          : value;
      Reflect.set(row, key, next);
    }
    return { ...row };
  }
  function updates<T extends { workspaceId: string }>(
    rows: T[],
    options: { where?: Where; data: Record<string, unknown> },
  ) {
    const selected = visible(rows, options.where);
    selected.forEach((row) => update(row, options.data));
    return { count: selected.length };
  }
  function insert(data: Partial<ExternalDataUsage>) {
    const row = { ...usageOf(scope()), ...data, id: String(++seq) };
    for (const name of [
      'estimatedCredits',
      'reservedCredits',
      'actualCredits',
    ] as const)
      if (row[name] != null) row[name] = new Prisma.Decimal(row[name]);
    usage.push(row);
    return { ...row };
  }
  const owner = jest.fn<Promise<{ id: string } | null>, []>(() =>
    Promise.resolve({
      id: 'owner',
    }),
  );
  const prisma = {
    $executeRaw: jest.fn(),
    async withTransaction<T>(
      work: (tx: Prisma.TransactionClient) => Promise<T>,
    ): Promise<T> {
      const id = scope();
      const prev = locks.get(id) ?? Promise.resolve();
      let release = () => {};
      const pending = new Promise<void>((done) => {
        release = done;
      });
      locks.set(id, pending);
      await prev;
      try {
        return await work(prisma as unknown as Prisma.TransactionClient);
      } finally {
        release();
        if (locks.get(id) === pending) locks.delete(id);
      }
    },
    externalDataBudget: {
      findFirst: async () => {
        await Promise.resolve();
        const budget = visible(budgets)[0];
        return budget
          ? {
              ...budget,
              activeConnection:
                visible(connections, { id: budget.activeConnectionId })[0] ??
                null,
            }
          : null;
      },
      create: async ({ data }: { data: Partial<ExternalDataBudget> }) => {
        await Promise.resolve();
        const row = { ...budgetOf(scope()), ...data };
        budgets.push(row);
        return row;
      },
      updateMany: async (options: { data: Record<string, unknown> }) =>
        Promise.resolve(
          updates(budgets, {
            data: { ...options.data, updatedAt: new Date() },
          }),
        ),
    },
    externalDataConnection: {
      findFirst: async ({ where }: { where: Where }) =>
        Promise.resolve(visible(connections, where)[0] ?? null),
      create: async ({ data }: { data: Partial<ExternalDataConnection> }) => {
        await Promise.resolve();
        const row = {
          ...connectionOf(scope()),
          ...data,
          id: `connection-${++seq}`,
        };
        connections.push(row);
        return { ...row };
      },
      update: async ({
        where,
        data,
      }: {
        where: Where;
        data: Record<string, unknown>;
      }) => Promise.resolve(update(visible(connections, where)[0], data)),
      updateMany: async (options: {
        where: Where;
        data: Record<string, unknown>;
      }) => Promise.resolve(updates(connections, options)),
    },
    externalDataUsage: {
      create: async ({ data }: { data: Partial<ExternalDataUsage> }) =>
        Promise.resolve(insert(data)),
      createMany: async ({ data }: { data: Partial<ExternalDataUsage>[] }) =>
        Promise.resolve(data.map(insert)),
      findFirst: async ({ where }: { where: Where }) => {
        await Promise.resolve();
        const row = visible(usage, where)[0];
        return row ? { ...row } : null;
      },
      findFirstOrThrow: async ({ where }: { where: Where }) =>
        Promise.resolve({
          ...visible(usage, where)[0],
        }),
      findMany: async ({
        where,
        take,
        orderBy,
      }: {
        where: Where;
        take?: number;
        orderBy?: unknown;
      }) => {
        const rows = visible(usage, where);
        if (orderBy)
          rows.sort(
            (a, b) => +b.createdAt - +a.createdAt || b.id.localeCompare(a.id),
          );
        return Promise.resolve(rows.slice(0, take).map((row) => ({ ...row })));
      },
      updateMany: async (options: {
        where: Where;
        data: Record<string, unknown>;
      }) => {
        const data = { ...options.data };
        for (const name of [
          'estimatedCredits',
          'reservedCredits',
          'actualCredits',
        ] as const)
          if (typeof data[name] === 'number' || typeof data[name] === 'string')
            data[name] = new Prisma.Decimal(data[name]);
        return Promise.resolve(updates(usage, { ...options, data }));
      },
      aggregate: async ({
        where,
        _sum,
      }: {
        where: Where;
        _sum: Record<'actualCredits' | 'reservedCredits', boolean>;
      }) =>
        Promise.resolve({
          _sum: Object.fromEntries(
            Object.keys(_sum).map((key) => {
              const field = key as keyof typeof _sum;
              return [
                field,
                visible(usage, where).reduce(
                  (sum, row) => sum.plus(row[field] ?? ZERO),
                  ZERO,
                ),
              ];
            }),
          ),
        }),
    },
    externalDataSnapshot: {
      createManyAndReturn: async ({
        data,
      }: {
        data: {
          workspaceId: string;
          connectionId: string;
          cacheKey: string;
          fetchedAt: Date;
          expiresAt: Date;
        }[];
      }) =>
        Promise.resolve(
          data.map(({ cacheKey, ...row }) => {
            const id = `snapshot-${++seq}`;
            snapshots.push({ ...row, id });
            const index =
              cached.get(row.connectionId) ?? new Map<string, string>();
            index.set(cacheKey, id);
            cached.set(row.connectionId, index);
            return { id };
          }),
        ),
      deleteMany: async () => {
        await Promise.resolve();
        for (const row of visible(snapshots))
          snapshots.splice(snapshots.indexOf(row), 1);
      },
    },
    user: { findFirst: owner },
    app: {
      findMany: async ({ where }: { where: { id: { in: string[] } } }) =>
        Promise.resolve(where.id.in.map((id) => ({ id }))),
    },
  };
  return {
    prisma: prisma as unknown as PrismaService,
    budgets,
    connections,
    usage,
    snapshots,
    cached,
    owner,
  };
}

export function engine() {
  const ws = new WorkspaceContext();
  const store = fixtureStore(ws);
  const queue = {
    enqueue: jest.fn(() => Promise.resolve()) as unknown as jest.Mock<
      (job: RefreshJob) => Promise<void>
    >,
    remove: jest.fn(() => Promise.resolve()) as unknown as jest.Mock<
      (ids: string[]) => Promise<void>
    >,
  };
  const client = new AppTweakClient();
  const free = jest.spyOn(client, 'free').mockResolvedValue({
    result: {
      current_monthly_api_credits: 100,
      additional_api_credits: 0,
      next_renewal_date: null,
    },
    charge: { cost: ZERO, type: 'free' },
    error: null,
    retryAfterMs: 0,
  });
  const paid = jest.spyOn(client, 'paid').mockResolvedValue(success());
  const budgets = new BudgetStore(store.prisma, ws);
  const jobs = queue as unknown as AppTweakQueue;
  const connections = new AppTweakConnectionService(
    new SecretBox(Buffer.alloc(32, 1)),
    ws,
    store.prisma,
    budgets,
    client,
    jobs,
  );
  const candidates = (request: AppTweakFetchEstimateRequest): Candidate[] =>
    request.targets.flatMap((target) =>
      (target.keywords ?? []).map((keyword) => ({
        market: target.market,
        metric: 'volume',
        appId: null,
        storeAppId: null,
        keyword,
        appIds: [target.appId],
        native: false,
      })),
    );
  const planner = {
    build: jest.fn(
      (_tx: unknown, id: string, request: AppTweakFetchEstimateRequest) =>
        planOf(
          candidates(request),
          store.cached.get(id) ?? new Map(),
          request.mode,
          request.forceRefresh,
        ),
    ),
  } as unknown as FetchPlanner;
  const executor = new PaidCallExecutor(budgets, connections, client, jobs);
  const service = new AppTweakFetchService(
    store.prisma,
    budgets,
    connections,
    planner,
    jobs,
    executor,
  );
  const worker = new AppTweakWorker(ws, budgets, planner, executor);
  const inWorkspace = <T>(work: () => Promise<T>, id = 'workspace-a') =>
    ws.run(id, work);
  const connect = async (id = 'workspace-a') =>
    inWorkspace(async () => {
      const connection = await connections.connect(token, 'owner');
      await budgets.update({ volumeEnabled: true });
      return connection;
    }, id);
  const estimate = (input: AppTweakFetchEstimateRequest = defaultInput) =>
    service.estimate(input, 'owner');
  const enqueue = async (input?: AppTweakFetchEstimateRequest) => {
    const response = await estimate(input);
    if (response.status !== 'ready')
      throw new Error(response.blockedBy.join(','));
    return service.execute(
      {
        estimateId: response.estimateId,
        confirmCredits: true,
        confirmedCredits: response.estimatedCredits,
        ...(input?.forceRefresh ? { confirmForceRefresh: true } : {}),
      },
      'owner',
    );
  };
  const work = (index = 0) =>
    worker.process({
      data: (queue.enqueue.mock.calls[index] as [RefreshJob] | undefined)?.[0],
    } as Parameters<AppTweakWorker['process']>[0]);
  return {
    ...store,
    connectionRows: store.connections,
    budgets,
    connections,
    service,
    worker,
    work,
    inWorkspace,
    connect,
    estimated: estimate,
    enqueue,
    queue,
    paid,
    free,
  };
}
