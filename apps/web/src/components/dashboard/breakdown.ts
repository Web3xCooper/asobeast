import {
  STORES,
  type PortfolioApp,
  type PortfolioAppInsight,
  type PortfolioHistory,
  type PortfolioHistoryScope,
  type PortfolioPartChange,
  type Store,
} from "@asobeast/shared";
import { pluralize, storeLabel, storeShortLabel } from "@/lib/format";
import type { DashboardBreakdown, DashboardMetric } from "@/lib/search-params";

export const BREAKDOWN_LIMIT = 6;

export const BREAKDOWN_MORE_ID = "breakdown-more";

export const breakdownRowId = (id: string): string => `breakdown-${id}`;

export interface BreakdownRow {
  id: string;
  name: string;
  mark: string;
  shortMark: string;
  iconUrl?: string | null;
  change: PortfolioPartChange;
  open: number;
  critical: number;
}

const isStore = (value: string): value is Store =>
  STORES.some((store) => store === value);

const checkedApps = (apps: readonly PortfolioApp[]): PortfolioApp[] =>
  apps.filter((app) => app.lastCapturedAt !== null);

const storesOf = (apps: readonly PortfolioApp[]): Set<Store> =>
  new Set(checkedApps(apps).map((app) => app.store));

export const hasSeveralStores = (apps: readonly PortfolioApp[]): boolean =>
  storesOf(apps).size > 1;

export const breakdownBy = (
  by: DashboardBreakdown,
  apps: readonly PortfolioApp[],
): DashboardBreakdown => (hasSeveralStores(apps) ? by : "app");

export function historyScope(
  by: DashboardBreakdown,
  scope: string | null,
  apps: readonly PortfolioApp[],
): PortfolioHistoryScope {
  if (scope === null) return {};
  if (breakdownBy(by, apps) === "store") {
    return isStore(scope) && storesOf(apps).has(scope) ? { store: scope } : {};
  }
  return apps.some((app) => app.id === scope) ? { appId: scope } : {};
}

export const scopeId = (scope: PortfolioHistoryScope): string | null =>
  scope.appId ?? scope.store ?? null;

export function appLabel(
  app: PortfolioApp,
  apps: readonly PortfolioApp[],
  untitled = "Untitled app",
): string {
  const name = app.name ?? untitled;
  const shared = apps.some(
    (other) => other.id !== app.id && other.name === app.name,
  );
  return shared ? `${name} (${app.country.toUpperCase()})` : name;
}

function actionsOf(
  apps: readonly PortfolioApp[],
  insights: ReadonlyMap<string, PortfolioAppInsight>,
): Pick<BreakdownRow, "open" | "critical"> {
  const counts = apps.flatMap((app) => insights.get(app.id)?.actions ?? []);
  return {
    open: counts.reduce((total, each) => total + each.open, 0),
    critical: counts.reduce((total, each) => total + each.critical, 0),
  };
}

export interface BreakdownRowsWording {
  untitledApp?: string;
  appCount?: (count: number) => string;
}

export function breakdownRows(
  history: PortfolioHistory,
  apps: readonly PortfolioApp[],
  insights: ReadonlyMap<string, PortfolioAppInsight>,
  by: DashboardBreakdown,
  wording: BreakdownRowsWording = {},
): BreakdownRow[] {
  const appCount =
    wording.appCount ?? ((count: number) => pluralize(count, "app"));
  if (by === "store") {
    return (history.stores ?? []).map((part) => ({
      id: part.store,
      name: storeLabel(part.store),
      mark: appCount(part.apps),
      shortMark: appCount(part.apps),
      change: part.change,
      ...actionsOf(
        apps.filter((app) => app.store === part.store),
        insights,
      ),
    }));
  }
  return (history.apps ?? []).flatMap((part) => {
    const app = apps.find((each) => each.id === part.appId);
    if (!app) return [];
    return [
      {
        id: app.id,
        name: app.name ?? wording.untitledApp ?? "Untitled app",
        mark: `${storeLabel(app.store)} · ${app.country.toUpperCase()}`,
        shortMark: `${storeShortLabel(app.store)} · ${app.country.toUpperCase()}`,
        iconUrl: app.iconUrl,
        change: part.change,
        ...actionsOf([app], insights),
      },
    ];
  });
}

export interface BreakdownRowWording {
  format: (value: number) => string;
  climbing: (up: string, down: string) => string;
  open: (open: string) => string;
  openCritical: (open: string, critical: string) => string;
  noData: (now: string, unit: string) => string;
  delta: (now: string, delta: string, unit: string) => string;
  row: (name: string, mark: string, figures: string) => string;
}

const ENGLISH_ROW_WORDING: BreakdownRowWording = {
  format: String,
  climbing: (up, down) => `${up} climbing, ${down} falling`,
  open: (open) => `${open} open`,
  openCritical: (open, critical) => `${open} open, ${critical} critical`,
  noData: (now, unit) => `${now} now, no ${unit} data`,
  delta: (now, delta, unit) => `${now} now, ${delta} ${unit}`,
  row: (name, mark, figures) => `${name} ${mark}, ${figures}`,
};

const signed = (value: number, format: (value: number) => string): string =>
  value > 0 ? `+${format(value)}` : format(value);

function figuresOf(
  row: BreakdownRow,
  metric: DashboardMetric,
  unit: string,
  wording: BreakdownRowWording,
): string {
  const { format } = wording;
  if (metric === "moved") {
    const { up, down } = row.change.movement;
    return wording.climbing(format(up), format(down));
  }
  if (metric === "actions") {
    return row.critical > 0
      ? wording.openCritical(format(row.open), format(row.critical))
      : wording.open(format(row.open));
  }
  const [now, delta] =
    metric === "visibility"
      ? [Math.round(row.change.visibility), row.change.visibilityDelta]
      : [row.change.top10, row.change.top10Delta];
  return delta === null
    ? wording.noData(format(now), unit)
    : wording.delta(format(now), signed(Math.round(delta), format), unit);
}

const spokenMark = (row: BreakdownRow): string =>
  row.shortMark === row.mark ? row.mark : `${row.shortMark}, ${row.mark}`;

export const rowLabel = (
  row: BreakdownRow,
  metric: DashboardMetric,
  unit: string,
  wording: BreakdownRowWording = ENGLISH_ROW_WORDING,
): string =>
  wording.row(row.name, spokenMark(row), figuresOf(row, metric, unit, wording));

export const BREAKDOWN_MIN_APPS = 2;

export function breakdownSize(apps: readonly PortfolioApp[]): number {
  const checked = checkedApps(apps).length;
  if (checked < BREAKDOWN_MIN_APPS) return 0;
  return checked <= BREAKDOWN_LIMIT + 1 ? checked : BREAKDOWN_LIMIT;
}

export const isBrokenDown = (history: PortfolioHistory): boolean =>
  (history.apps ?? []).length >= BREAKDOWN_MIN_APPS;

export function rowSize(row: BreakdownRow, metric: DashboardMetric): number {
  if (metric === "visibility") return Math.abs(row.change.visibilityDelta ?? 0);
  if (metric === "top10") return Math.abs(row.change.top10Delta ?? 0);
  if (metric === "moved") {
    return row.change.movement.up + row.change.movement.down;
  }
  return row.open;
}

export function sortRows(
  rows: readonly BreakdownRow[],
  metric: DashboardMetric,
): BreakdownRow[] {
  const urgency = (row: BreakdownRow) =>
    metric === "actions" ? row.critical : 0;
  return [...rows].sort(
    (a, b) =>
      urgency(b) - urgency(a) ||
      rowSize(b, metric) - rowSize(a, metric) ||
      a.name.localeCompare(b.name) ||
      a.mark.localeCompare(b.mark),
  );
}

const isCut = (sorted: readonly BreakdownRow[]): boolean =>
  sorted.length > BREAKDOWN_LIMIT + 1;

export function shownRows(
  sorted: readonly BreakdownRow[],
  pinned: string | null,
): BreakdownRow[] {
  if (!isCut(sorted)) return [...sorted];
  return sorted.filter(
    (row, index) => index < BREAKDOWN_LIMIT || row.id === pinned,
  );
}

export const leavesWithScope = (
  sorted: readonly BreakdownRow[],
  id: string,
): boolean =>
  isCut(sorted) && sorted.findIndex((row) => row.id === id) >= BREAKDOWN_LIMIT;
