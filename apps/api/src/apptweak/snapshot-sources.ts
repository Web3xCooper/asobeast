import type { Prisma } from '@prisma/client';

export async function snapshotSources(
  tx: Prisma.TransactionClient,
  available = true,
) {
  const budget = await tx.externalDataBudget.findFirst({
    select: { activeConnectionId: true, csvConnectionId: true },
  });
  const ids: string[] = [];
  if (available && budget?.activeConnectionId) {
    const active = await tx.externalDataConnection.findFirst({
      where: { id: budget.activeConnectionId },
      select: { status: true },
    });
    if (active && active.status !== 'disconnected')
      ids.push(budget.activeConnectionId);
  }
  if (budget?.csvConnectionId) ids.push(budget.csvConnectionId);
  return ids;
}

export function sourceFilter(ids: string[]) {
  return ids.length === 1 ? ids[0] : { in: ids };
}
