import { BadRequestException, NotFoundException } from '@nestjs/common';
import {
  REPORT_METRICS,
  type ReportConfig,
  type ReportingFilters,
  type ReportingRange,
} from '@asobeast/shared';
import type { Prisma } from '@prisma/client';
import {
  addDays,
  startOfUtcDay,
  toDateKey,
} from '../analytics/analytics.support';

export function reportingPeriod(range?: ReportingRange, now = new Date()) {
  const days = range && 'days' in range ? range.days : undefined;
  const fromDay = range && 'from' in range ? range.from : undefined;
  const toDay = range && 'to' in range ? range.to : undefined;
  if (
    !range ||
    (days !== undefined && fromDay === undefined && toDay === undefined)
  ) {
    const to = startOfUtcDay(now);
    return { from: addDays(to, 1 - (days ?? 30)), to };
  }
  if (days !== undefined || fromDay === undefined || toDay === undefined) {
    throw new BadRequestException(
      'Choose a relative range or two fixed dates.',
    );
  }
  const from = reportingDay(fromDay);
  const to = reportingDay(toDay);
  if (from > to || addDays(from, 365) <= to) {
    throw new BadRequestException('Choose a range of up to 365 days.');
  }
  return { from, to };
}

function reportingDay(value: string) {
  const date = new Date(`${value}T00:00:00.000Z`);
  if (
    value < '1900-01-01' ||
    !Number.isFinite(date.getTime()) ||
    toDateKey(date) !== value
  ) {
    throw new BadRequestException('Choose a valid calendar date.');
  }
  return date;
}

export async function verifyFilters(
  db: Pick<Prisma.TransactionClient, 'app'>,
  filters: ReportingFilters,
) {
  reportingPeriod(filters.dateRange);
  if (
    filters.appId &&
    !(await db.app.findUnique({
      where: { id: filters.appId },
      select: { id: true },
    }))
  ) {
    throw new NotFoundException('App not found.');
  }
}

export async function verifyReport(
  db: Pick<Prisma.TransactionClient, 'app'>,
  config: ReportConfig,
) {
  if (
    config.metrics.some((metric) =>
      config.dimensions.some(
        (dimension) =>
          !(REPORT_METRICS[metric][2] as readonly string[]).includes(dimension),
      ),
    )
  ) {
    throw new BadRequestException(
      'The selected metrics do not share those dimensions.',
    );
  }
  await verifyFilters(db, config.filters);
}

export function studioName(name: string) {
  return name
    .slice(0, 120)
    .replace(/[\uD800-\uDBFF]$/, '')
    .trimEnd();
}
