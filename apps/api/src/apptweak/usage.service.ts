import { Injectable } from '@nestjs/common';
import type { Prisma } from '@prisma/client';
import type {
  AppTweakUsageEntry,
  AppTweakUsageQuery,
  AppTweakUsageResponse,
} from '@asobeast/shared';
import { PrismaService } from '../prisma/prisma.service';
import { credit } from './credits';
import { errorCode } from './errors';

const STATUSES = [
  'reserved',
  'running',
  'completed',
  'failed',
  'cancelled',
  'reconciliation_required',
] as const;

@Injectable()
export class AppTweakUsageService {
  constructor(private readonly prisma: PrismaService) {}

  async list(query: AppTweakUsageQuery): Promise<AppTweakUsageResponse> {
    const {
      from,
      to,
      appId,
      actorUserId,
      endpoint,
      cacheHit,
      estimatedMinCredits,
      estimatedMaxCredits,
      actualMinCredits,
      actualMaxCredits,
      cursor,
      limit = 50,
    } = query;
    const anchor = cursor
      ? await this.prisma.externalDataUsage.findFirst({
          where: { id: cursor, kind: 'request' },
          select: { id: true, createdAt: true },
        })
      : null;
    if (cursor && !anchor) return { items: [], nextCursor: null };
    const where: Prisma.ExternalDataUsageWhereInput = {
      kind: 'request',
      endpoint: endpoint ?? { not: null },
      status: { in: [...STATUSES] },
      actorUserId,
      cacheHit,
      appIds: appId ? { has: appId } : undefined,
      createdAt: {
        gte: from ? new Date(from) : undefined,
        lt: to ? new Date(+new Date(to) + 86_400_000) : undefined,
      },
      estimatedCredits: { gte: estimatedMinCredits, lte: estimatedMaxCredits },
      actualCredits: { gte: actualMinCredits, lte: actualMaxCredits },
      OR: anchor
        ? [
            { createdAt: { lt: anchor.createdAt } },
            { createdAt: anchor.createdAt, id: { lt: anchor.id } },
          ]
        : undefined,
    };
    const rows = await this.prisma.externalDataUsage.findMany({
      where,
      orderBy: [{ createdAt: 'desc' }, { id: 'desc' }],
      take: limit + 1,
    });
    const items = rows.slice(0, limit).map((row): AppTweakUsageEntry => ({
      id: row.id,
      refreshId: row.refreshId,
      connectionId: row.connectionId,
      actorUserId: row.actorUserId,
      appIds: row.appIds,
      endpoint: row.endpoint!,
      cacheHit: row.cacheHit === true,
      chargeType: row.chargeType,
      status: row.status as AppTweakUsageEntry['status'],
      estimatedCredits: credit(row.estimatedCredits),
      reservedCredits: credit(row.reservedCredits),
      actualCredits:
        row.actualCredits === null ? null : credit(row.actualCredits),
      durationMs: row.durationMs,
      errorCode: errorCode(row.errorCode),
      createdAt: row.createdAt.toISOString(),
    }));
    return { items, nextCursor: rows.length > limit ? items.at(-1)!.id : null };
  }
}
