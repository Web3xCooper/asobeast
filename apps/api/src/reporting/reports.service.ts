import { Injectable, NotFoundException } from '@nestjs/common';
import type { ReportInput } from '@asobeast/shared';
import type { Prisma } from '@prisma/client';
import { PrismaService } from '../prisma/prisma.service';
import { studioName, verifyReport } from './reporting-config';
import { REPORT_USAGE, studioReport } from './studio-records';
import { StudioTransaction } from './studio-transaction.service';

type ReportsDb = Pick<Prisma.TransactionClient, 'report'>;

export async function requireReport(db: ReportsDb, id: string) {
  const row = await db.report.findUnique({
    where: { id },
    include: REPORT_USAGE,
  });
  if (!row) throw new NotFoundException('Report not found.');
  return row;
}

@Injectable()
export class ReportsService {
  constructor(
    private readonly db: PrismaService,
    private readonly transaction: StudioTransaction,
  ) {}

  async list() {
    const rows = await this.db.report.findMany({
      include: REPORT_USAGE,
      orderBy: [{ updatedAt: 'desc' }, { id: 'asc' }],
    });
    return rows.map(studioReport);
  }

  async get(id: string) {
    return studioReport(
      await this.db.withTransaction((tx) => requireReport(tx, id)),
    );
  }

  create(input: ReportInput, createdById: string) {
    return this.transaction.run(async (tx, workspaceId) => {
      await verifyReport(tx, input.config);
      const { name, description, chartType, config } = input;
      return studioReport(
        await tx.report.create({
          data: {
            name,
            description,
            chartType,
            configJson: { ...config, filters: { ...config.filters } },
            workspaceId,
            createdById,
          },
          include: REPORT_USAGE,
        }),
      );
    });
  }

  update(id: string, input: ReportInput) {
    return this.transaction.run(async (tx) => {
      const row = await requireReport(tx, id);
      await verifyReport(tx, input.config);
      const { name, description, chartType, config } = input;
      return studioReport(
        await tx.report.update({
          where: { id },
          data: {
            name,
            description: description || null,
            chartType,
            configJson: { ...config, filters: { ...config.filters } },
            templateKey: row.name !== name ? null : undefined,
          },
          include: REPORT_USAGE,
        }),
      );
    });
  }

  duplicate(id: string, name: string | undefined, createdById: string) {
    return this.transaction.run(async (tx, workspaceId) => {
      const row = await requireReport(tx, id);
      return studioReport(
        await tx.report.create({
          data: {
            workspaceId,
            createdById,
            name: name ?? studioName(row.name + ' (copy)'),
            description: row.description,
            chartType: row.chartType,
            configJson: row.configJson as Prisma.InputJsonObject,
          },
          include: REPORT_USAGE,
        }),
      );
    });
  }

  remove(id: string) {
    return this.transaction.run(async (tx) => {
      const row = await requireReport(tx, id);
      await tx.dashboard.updateMany({
        where: { id: { in: row.widgets.map((widget) => widget.dashboardId) } },
        data: { layoutVersion: { increment: 1 } },
      });
      await tx.report.delete({ where: { id } });
    });
  }
}
