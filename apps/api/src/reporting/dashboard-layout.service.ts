import {
  BadRequestException,
  ConflictException,
  Injectable,
  NotFoundException,
} from '@nestjs/common';
import type { DashboardLayoutInput, WidgetInput } from '@asobeast/shared';
import type { Prisma } from '@prisma/client';
import { requireDashboard } from './dashboards.service';
import { studioDashboard } from './studio-records';
import { StudioTransaction } from './studio-transaction.service';

function checkWidget(widget: WidgetInput) {
  const { x, w, h, minW, minH } = widget.layout;
  if (
    x + w > 12 ||
    w < minW ||
    h < minH ||
    (widget.reportId
      ? widget.noteContent !== undefined
      : widget.noteContent === undefined)
  ) {
    throw new BadRequestException('Invalid widget layout or content.');
  }
}

async function checkReferences(
  tx: Prisma.TransactionClient,
  widgets: WidgetInput[],
  existing: Set<string>,
) {
  const ids = new Set<string>();
  const reports = new Set<string>();
  for (const widget of widgets) {
    checkWidget(widget);
    if (widget.id) {
      if (!existing.has(widget.id))
        throw new NotFoundException('Widget not found.');
      if (ids.has(widget.id))
        throw new BadRequestException(
          'A widget can only appear once in a layout.',
        );
      ids.add(widget.id);
    }
    if (widget.reportId) reports.add(widget.reportId);
  }
  if (
    reports.size !==
    (await tx.report.count({ where: { id: { in: [...reports] } } }))
  ) {
    throw new NotFoundException('Report not found.');
  }
  return ids;
}

@Injectable()
export class DashboardLayoutService {
  constructor(private readonly transaction: StudioTransaction) {}

  save(id: string, input: DashboardLayoutInput) {
    return this.transaction.run(async (tx, workspaceId) => {
      const dashboard = await requireDashboard(tx, id);
      if (dashboard.layoutVersion !== input.version)
        throw new ConflictException(
          'The layout changed. Reload it before saving.',
        );
      const keeping = await checkReferences(
        tx,
        input.widgets,
        new Set(dashboard.widgets.map((widget) => widget.id)),
      );
      await tx.dashboardWidget.deleteMany({
        where: { dashboardId: id, id: { notIn: [...keeping] } },
      });
      for (const widget of input.widgets) {
        const data = {
          reportId: widget.reportId ?? null,
          titleOverride: widget.titleOverride || null,
          noteContent: widget.noteContent ?? null,
          layoutJson: { ...widget.layout },
        };
        if (widget.id) {
          await tx.dashboardWidget.update({ where: { id: widget.id }, data });
        } else {
          await tx.dashboardWidget.create({
            data: { ...data, dashboardId: id, workspaceId },
          });
        }
      }
      await tx.dashboard.update({
        where: { id },
        data: { layoutVersion: { increment: 1 } },
      });
      return studioDashboard(await requireDashboard(tx, id));
    });
  }
}
