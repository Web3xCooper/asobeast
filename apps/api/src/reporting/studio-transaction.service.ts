import { Injectable } from '@nestjs/common';
import type { Prisma } from '@prisma/client';
import { WorkspaceContext } from '../common/tenancy/workspace-context';
import { PrismaService } from '../prisma/prisma.service';

const STUDIO_LOCK = 197342151;

@Injectable()
export class StudioTransaction {
  constructor(
    private readonly db: PrismaService,
    private readonly workspace: WorkspaceContext,
  ) {}

  run<T>(
    operation: (
      tx: Prisma.TransactionClient,
      workspaceId: string,
    ) => Promise<T>,
  ) {
    const workspaceId = this.workspace.require('reporting studio');
    return this.db.withTransaction(async (tx) => {
      await tx.$executeRaw`SELECT pg_advisory_xact_lock(${STUDIO_LOCK}::int, hashtext(${workspaceId}))`;
      return operation(tx, workspaceId);
    });
  }
}
