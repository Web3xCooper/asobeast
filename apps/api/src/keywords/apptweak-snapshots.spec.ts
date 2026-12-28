import { Prisma } from '@prisma/client';
import { WorkspaceContext } from '../common/tenancy/workspace-context';
import { PrismaService } from '../prisma/prisma.service';
import {
  keywordMarketFilters,
  readAppTweakSnapshots,
} from './apptweak-snapshots';

const filters = keywordMarketFilters('APP_STORE', [
  { country: 'us', text: 'Habit Tracker' },
]);

function reader() {
  const context = new WorkspaceContext();
  const accounts = new Map([
    ['first', { connection: 'active-first', status: 'rejected' }],
    ['second', { connection: 'active-second', status: 'connected' }],
    ['disconnected', { connection: 'old', status: 'disconnected' }],
  ]);
  const findBudget = jest.fn(
    ({ where }: { where: Prisma.ExternalDataBudgetWhereInput }) => {
      const account = accounts.get(context.require('budget'));
      if (
        !account ||
        where.activeConnection === undefined ||
        account.status === 'disconnected'
      )
        return null;
      return { activeConnectionId: account.connection };
    },
  );
  const findSnapshots = jest.fn(
    ({ where }: { where: Prisma.ExternalDataSnapshotWhereInput }) => {
      const workspace = context.require('snapshots');
      const snapshots = [`obsolete-${workspace}`, `active-${workspace}`];
      return where.overrides
        ? []
        : snapshots
            .filter((id) => id === where.connectionId)
            .map((id) => ({ id, scopeKey: `${id}-cell` }));
    },
  );
  const tx = {
    externalDataBudget: { findFirst: findBudget },
    externalDataSnapshot: { findMany: findSnapshots },
  };
  const withTransaction = jest.fn((run: (client: typeof tx) => unknown) =>
    run(tx),
  );
  const prisma = { withTransaction } as unknown as PrismaService;
  const read = (workspace: string) =>
    context.run(workspace, () => readAppTweakSnapshots(prisma, filters));
  return { read, findBudget, findSnapshots, withTransaction };
}

it('reads through the workspace transaction and only gets snapshots from the current connection', async () => {
  const { read, findBudget, findSnapshots, withTransaction } = reader();
  await expect(
    Promise.all([read('first'), read('second')]),
  ).resolves.toMatchObject([
    [{ id: 'active-first' }],
    [{ id: 'active-second' }],
  ]);
  expect(findBudget.mock.calls.map(([query]) => query.where)).toEqual(
    Array(2).fill({
      activeConnection: { status: { not: 'disconnected' } },
    }),
  );
  for (const id of ['active-first', 'active-second']) {
    expect(findSnapshots).toHaveBeenCalledWith(
      expect.objectContaining({
        where: { connectionId: id, source: 'apptweak', OR: filters },
      }),
    );
    expect(findSnapshots).toHaveBeenCalledWith(
      expect.objectContaining({
        where: {
          connectionId: id,
          source: 'apptweak',
          OR: filters,
          scopeKey: { in: [`${id}-cell`] },
          overrides: { some: {} },
        },
      }),
    );
  }
  expect(withTransaction).toHaveBeenCalledWith(expect.any(Function), {
    isolationLevel: 'RepeatableRead',
  });
});

it.each(['unconnected', 'disconnected'])(
  'does not read snapshots for a %s workspace',
  async (workspace) => {
    const { read, findSnapshots } = reader();
    await expect(read(workspace)).resolves.toBeNull();
    expect(findSnapshots).not.toHaveBeenCalled();
  },
);
