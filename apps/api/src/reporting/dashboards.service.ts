import {
  ConflictException,
  Injectable,
  NotFoundException,
} from '@nestjs/common';
import {
  REPORT_TEMPLATES,
  type DashboardInput,
  type DashboardTemplate,
} from '@asobeast/shared';
import type { Prisma } from '@prisma/client';
import { PrismaService } from '../prisma/prisma.service';
import { studioName, verifyFilters } from './reporting-config';
import { DASHBOARD_NAMES, templateWidgets } from './reporting-templates';
import { DASHBOARD_WIDGETS, studioDashboard } from './studio-records';
import { StudioTransaction } from './studio-transaction.service';

type DashboardsDb = Pick<Prisma.TransactionClient, 'dashboard'>;

export async function requireDashboard(db: DashboardsDb, id: string) {
  const row = await db.dashboard.findUnique({
    where: { id },
    include: DASHBOARD_WIDGETS,
  });
  if (!row) throw new NotFoundException('Dashboard not found.');
  return row;
}

const listDashboards = (db: DashboardsDb) =>
  db.dashboard.findMany({
    include: DASHBOARD_WIDGETS,
    orderBy: [{ createdAt: 'asc' }, { id: 'asc' }],
  });

async function resetDefault(tx: DashboardsDb) {
  await tx.dashboard.updateMany({
    where: { isDefault: true },
    data: { isDefault: false },
  });
}

@Injectable()
export class DashboardsService {
  constructor(
    private readonly db: PrismaService,
    private readonly transaction: StudioTransaction,
  ) {}

  async list() {
    const rows = await this.db.withTransaction(listDashboards);
    if (rows.length) return rows.map(studioDashboard);
    return this.transaction.run(async (tx, workspaceId) => {
      const existing = await listDashboards(tx);
      if (existing.length) return existing.map(studioDashboard);
      const seeded = [];
      for (const templateKey of REPORT_TEMPLATES) {
        seeded.push(
          await tx.dashboard.create({
            data: {
              workspaceId,
              templateKey,
              name: DASHBOARD_NAMES[templateKey],
              isDefault: templateKey === 'executive',
              widgets: {
                createMany: {
                  data: (
                    await templateWidgets(tx, templateKey, workspaceId)
                  ).map(({ reportId, layoutJson }) => ({
                    reportId,
                    layoutJson,
                  })),
                },
              },
            },
            include: DASHBOARD_WIDGETS,
          }),
        );
      }
      return seeded.map(studioDashboard);
    });
  }

  async get(id: string) {
    return studioDashboard(
      await this.db.withTransaction((tx) => requireDashboard(tx, id)),
    );
  }

  create(
    input: DashboardInput & { template?: DashboardTemplate },
    createdById: string,
  ) {
    return this.transaction.run(async (tx, workspaceId) => {
      await verifyFilters(tx, input.globalFilters ?? {});
      const isDefault =
        input.isDefault === true || (await tx.dashboard.count()) === 0;
      if (isDefault) await resetDefault(tx);
      const dashboard = await tx.dashboard.create({
        data: {
          workspaceId,
          createdById,
          name: input.name,
          description: input.description,
          isDefault,
          globalFiltersJson: { ...input.globalFilters },
        },
      });
      if (input.template) {
        const widgets = await templateWidgets(tx, input.template, workspaceId);
        await tx.dashboardWidget.createMany({
          data: widgets.map((widget) => ({
            ...widget,
            dashboardId: dashboard.id,
          })),
        });
      }
      return studioDashboard(await requireDashboard(tx, dashboard.id));
    });
  }

  update(id: string, input: Partial<DashboardInput>) {
    return this.transaction.run(async (tx) => {
      const row = await requireDashboard(tx, id);
      if (input.globalFilters) await verifyFilters(tx, input.globalFilters);
      if (row.isDefault && input.isDefault === false)
        throw new ConflictException('Set another dashboard as default first.');
      if (input.isDefault === true && !row.isDefault) await resetDefault(tx);
      return studioDashboard(
        await tx.dashboard.update({
          where: { id },
          data: {
            name: input.name,
            description: input.description,
            isDefault: input.isDefault,
            templateKey:
              input.name && input.name !== row.name ? null : undefined,
            globalFiltersJson: input.globalFilters
              ? { ...input.globalFilters }
              : undefined,
          },
          include: DASHBOARD_WIDGETS,
        }),
      );
    });
  }

  duplicate(id: string, name: string | undefined, createdById: string) {
    return this.transaction.run(async (tx, workspaceId) => {
      const row = await requireDashboard(tx, id);
      const dashboard = await tx.dashboard.create({
        data: {
          workspaceId,
          createdById,
          name: name ?? studioName(row.name + ' (copy)'),
          description: row.description,
          globalFiltersJson: row.globalFiltersJson as Prisma.InputJsonObject,
        },
      });
      await tx.dashboardWidget.createMany({
        data: row.widgets.map(
          ({ reportId, titleOverride, noteContent, layoutJson }) => ({
            workspaceId,
            dashboardId: dashboard.id,
            reportId,
            titleOverride,
            noteContent,
            layoutJson: layoutJson as Prisma.InputJsonObject,
          }),
        ),
      });
      return studioDashboard(await requireDashboard(tx, dashboard.id));
    });
  }

  remove(id: string) {
    return this.transaction.run(async (tx) => {
      const row = await requireDashboard(tx, id);
      if ((await tx.dashboard.count()) === 1)
        throw new ConflictException('Keep at least one dashboard.');
      await tx.dashboard.delete({ where: { id } });
      if (row.isDefault) {
        const next = await tx.dashboard.findFirst({
          orderBy: [{ createdAt: 'asc' }, { id: 'asc' }],
        });
        if (next)
          await tx.dashboard.update({
            where: { id: next.id },
            data: { isDefault: true },
          });
      }
    });
  }
}
