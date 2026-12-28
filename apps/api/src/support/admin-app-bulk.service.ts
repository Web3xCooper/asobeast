import { Injectable, NotFoundException } from '@nestjs/common';
import type { User } from '@prisma/client';
import {
  ALL_WORKSPACES,
  type AdminAppBulkDeleteRequest,
  type AdminAppBulkDeleteResult,
  type AdminAppBulkEditRequest,
  type AdminAppBulkEditResult,
  type AdminAppChanges,
  type AdminAppFailure,
} from '@asobeast/shared';
import { AppsService } from '../apps/apps.service';
import { CrossTenantAccess } from '../common/tenancy/cross-tenant-access';
import { WorkspaceContext } from '../common/tenancy/workspace-context';
import { PrismaService } from '../prisma/prisma.service';
import { ReviewRepliesService } from '../reviews/review-replies.service';
import { SupportAudit } from './support-audit.service';

@Injectable()
export class AdminAppBulkService {
  constructor(
    private readonly prisma: PrismaService,
    private readonly crossTenant: CrossTenantAccess,
    private readonly workspace: WorkspaceContext,
    private readonly audit: SupportAudit,
    private readonly apps: AppsService,
    private readonly replies: ReviewRepliesService,
  ) {}

  async edit(
    actor: User,
    request: AdminAppBulkEditRequest,
  ): Promise<AdminAppBulkEditResult> {
    const { succeeded, failed } = await this.apply(actor, request, {
      action: 'bulk-edit-app',
      work: (id) => this.update(id, request.changes),
      describe: (id) => {
        const fields = Object.entries(request.changes)
          .filter(([, value]) => value !== undefined)
          .map(([field]) => field);
        return `${id}: ${fields.join(', ')}`;
      },
    });
    return { updatedCount: succeeded.length, succeeded, failed };
  }

  async remove(
    actor: User,
    request: AdminAppBulkDeleteRequest,
  ): Promise<AdminAppBulkDeleteResult> {
    const { succeeded, failed } = await this.apply(actor, request, {
      action: 'bulk-delete-app',
      work: (id) => this.apps.remove(id),
      describe: (id) => id,
    });
    return { deletedCount: succeeded.length, succeeded, failed };
  }

  private async apply(
    actor: User,
    request: AdminAppBulkDeleteRequest,
    operation: {
      action: 'bulk-edit-app' | 'bulk-delete-app';
      work: (id: string) => Promise<void>;
      describe: (id: string) => string;
    },
  ) {
    const ids = [...new Set(request.appIds)];
    const apps = await this.crossTenant.becauseThisWorkIsNotOwnedByOneWorkspace(
      'resolve the owning workspaces of primary apps selected by the platform operator',
      () =>
        this.prisma.app.findMany({
          where: { id: { in: ids }, isCompetitor: false },
          select: { id: true, workspaceId: true },
        }),
    );
    const owners = new Map(apps.map((app) => [app.id, app.workspaceId]));
    const succeeded: string[] = [];
    const failed: AdminAppFailure[] = [];
    for (const id of ids) {
      const workspaceId = owners.get(id);
      try {
        await this.audit.attempt({
          actor,
          workspaceId: workspaceId ?? ALL_WORKSPACES,
          action: operation.action,
          reason: request.reason,
          work: async () => {
            if (!workspaceId)
              throw new NotFoundException(`App ${id} not found`);
            try {
              await this.workspace.run(workspaceId, () => operation.work(id));
            } catch (error) {
              if (error instanceof NotFoundException) throw error;
              throw new Error(`App ${id} operation failed`, { cause: error });
            }
          },
          describe: () => operation.describe(id),
        });
        succeeded.push(id);
      } catch (error) {
        failed.push({
          id,
          reason:
            error instanceof NotFoundException
              ? 'not_found'
              : 'operation_failed',
        });
      }
    }
    return { succeeded, failed };
  }

  private update(id: string, { name, replyGuidelines }: AdminAppChanges) {
    return this.prisma.withTransaction(async (tx) => {
      if (name !== undefined) {
        const { count } = await tx.app.updateMany({
          where: { id, isCompetitor: false },
          data: { name },
        });
        if (!count) throw new NotFoundException(`App ${id} not found`);
      }
      if (replyGuidelines !== undefined) {
        await this.replies.setGuidelines(id, replyGuidelines, tx);
      }
    });
  }
}
