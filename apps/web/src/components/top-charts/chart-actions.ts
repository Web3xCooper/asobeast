import type {
  AppListItem,
  ChartAppLink,
  ChartAppRole,
  ChartKey,
  ChartPage,
  PlanLimits,
  Store,
} from "@asobeast/shared";
import { ApiError } from "@/lib/api";
import { formatDay, storeLabel } from "@/lib/format";

import { chartCopy, type ChartCopy } from "./chart-copy";

export interface RowLink {
  href: string;
  label: string;
  role: ChartAppRole;
}

export function rowLink(
  link: ChartAppLink | undefined,
  t = chartCopy.t,
): RowLink | null {
  if (!link) return null;
  if (link.role === "own") {
    return { href: `/apps/${link.appId}`, label: t("yours"), role: "own" };
  }
  return {
    href: `/apps/${link.primaryAppId ?? link.appId}/competitors`,
    label: t("competitorOf", { app: link.name ?? t("yourApp") }),
    role: "competitor",
  };
}

export interface ChartRowContext {
  chart: ChartKey;
  links: ReadonlyMap<string, ChartAppLink>;
  apps: readonly AppListItem[];
}

export function rowContextOf(
  page: Pick<ChartPage, "chart" | "apps">,
  apps: readonly AppListItem[],
): ChartRowContext {
  return {
    chart: page.chart,
    links: new Map(page.apps.map((link) => [link.storeAppId, link])),
    apps,
  };
}

export function candidateApps(
  apps: readonly AppListItem[],
  store: Store,
): AppListItem[] {
  return apps.filter((app) => app.store === store);
}

export function captureErrorText(error: unknown, t = chartCopy.t): string {
  if (!(error instanceof ApiError)) return t("captureFailed");
  const { statusCode, message } = error.envelope;
  if (statusCode === 429) return message;
  if (statusCode === 502) return t("storeDidNotAnswer");
  return t("captureFailed");
}

export function followErrorText(error: unknown, t = chartCopy.t): string {
  return error instanceof ApiError && error.envelope.statusCode === 403
    ? error.envelope.message
    : t("followFailed");
}

export function captureCostText(
  limits: Pick<PlanLimits, "onDemand"> | undefined,
  copy: ChartCopy = chartCopy,
): string {
  const { t, number } = copy;
  if (!limits) return t("captureCostUnknown");
  const limit = limits.onDemand?.chartCapture.limit;
  if (limit === undefined) {
    return t("captureCostUnlimited");
  }
  if (limit === 0) return t("captureCostNone");
  return t("captureCostLimited", { limit: number(limit) });
}

function emptyHint(
  captured: boolean,
  capturable: boolean,
  t: ChartCopy["t"],
): string {
  if (captured) {
    return capturable ? t("emptyChooseOrCapture") : t("emptyChoose");
  }
  return capturable ? t("emptyCaptureOrFollow") : t("emptyFollow");
}

export function emptyChartBody(
  captured: boolean,
  limits: Pick<PlanLimits, "onDemand"> | undefined,
  copy: ChartCopy = chartCopy,
): string {
  const capturable = limits?.onDemand?.chartCapture.limit !== 0;
  return `${emptyHint(captured, capturable, copy.t)} ${captureCostText(limits, copy)}`;
}

export function noAppsBody(
  chart: Pick<ChartPage["chart"], "store" | "genreName">,
  day: string,
  { t, locale }: ChartCopy = chartCopy,
): string {
  return t("noAppsBody", {
    store: storeLabel(chart.store),
    category: chart.genreName,
    day: formatDay(day, locale),
  });
}

export function noAppsToast(store: Store, t = chartCopy.t): string {
  return t("noAppsToday", { store: storeLabel(store) });
}

export const competitorFocusKey = (storeAppId: string) =>
  `competitor:${storeAppId}`;

export const captureFocusKey = (chart: ChartKey) =>
  `chart-capture:${chart.collection}`;
