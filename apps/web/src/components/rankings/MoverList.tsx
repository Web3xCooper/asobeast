import { useLocale, useTranslations } from "next-intl";
import type { ReactNode } from "react";
import Link from "next/link";
import { formatRankPosition } from "@asobeast/shared";
import { LIST_HEAD, LIST_ROW } from "@/components/layout/panel-classes";
import { DirectionArrow } from "@/components/ui/delta-chip";
import { formatDay, formatNumber } from "@/lib/format";
import { cn } from "@/lib/utils";
import {
  moverChange,
  type MoverChange,
  type MoverPeriod,
  type MoverRow,
} from "./mover-change";
import { EmptyState } from "@/components/ui/empty-state";

export const MOVER_COLUMNS =
  "grid grid-cols-[minmax(0,1fr)_auto_4.5rem] gap-3 px-2";

const BAR_REACH_PERCENT = 60;

const CHANGE_TONE: Record<MoverChange["kind"], string> = {
  up: "text-signal-up",
  added: "text-muted-foreground",
  new: "text-signal-up",
  down: "text-signal-down",
  lost: "text-signal-down",
};

function changeText(change: MoverChange): string {
  if (change.kind === "new" || change.kind === "added") return "new";
  if (change.kind === "lost") return "lost";
  return formatNumber(change.size);
}

const changeWay = (change: MoverChange): "up" | "down" =>
  change.kind === "up" || change.kind === "new" ? "up" : "down";

const fromText = (mover: MoverRow): string =>
  mover.fromDepth === null
    ? "New"
    : formatRankPosition(mover.from, mover.fromDepth, mover.fromResultCount);

function changeLabel(change: MoverChange, period: MoverPeriod): string {
  if (change.kind === "added") return "new keyword";
  if (change.kind === "new") return "started ranking";
  if (change.kind === "lost") return "dropped out of the results";
  return `${change.kind === "up" ? "up" : "down"} ${formatNumber(change.size)} ${period.within}`;
}

function useDashboardMoverCopy(
  change: MoverChange,
  days: number | null | undefined,
) {
  const t = useTranslations("dashboard.portfolio");
  const locale = useLocale();
  if (days === undefined) return null;
  switch (change.kind) {
    case "added":
      return {
        text: t("moverNew"),
        label: t("moverAdded"),
        from: t("moverNewPosition"),
      };
    case "new":
      return {
        text: t("moverNew"),
        label: t("moverStarted"),
        from: t("moverNewPosition"),
      };
    case "lost":
      return {
        text: t("moverLost"),
        label: t("moverDropped"),
        from: t("moverNewPosition"),
      };
    default: {
      const count = formatNumber(change.size, locale);
      const up = change.kind === "up";
      const label =
        days === null
          ? t(up ? "moverUpRun" : "moverDownRun", { count })
          : t(up ? "moverUpRange" : "moverDownRange", {
              count,
              days: formatNumber(days, locale),
            });
      return { text: count, label, from: t("moverNewPosition") };
    }
  }
}

function useComparedMoverCopy(
  change: MoverChange,
  days: MoverPeriod["comparedDays"],
) {
  const t = useTranslations("storeAnalysis.rankings");
  const locale = useLocale();
  if (!days) return null;
  const from = t("moverFromNew");
  if (change.kind === "added")
    return { from, text: t("moverNew"), label: t("moverNewKeyword") };
  if (change.kind === "new")
    return { from, text: t("moverNew"), label: t("moverStarted") };
  if (change.kind === "lost")
    return { from, text: t("moverLost"), label: t("moverStopped") };
  const value = formatNumber(change.size, locale);
  return {
    from,
    text: value,
    label: t(change.kind === "up" ? "moverComparedUp" : "moverComparedDown", {
      value,
      from: formatDay(days.from, locale),
      to: formatDay(days.to, locale),
    }),
  };
}

function MoverLine({
  mover,
  href,
  period,
  children,
}: {
  mover: MoverRow;
  href: string;
  period: MoverPeriod;
  children: ReactNode;
}) {
  const change = moverChange(mover);
  const dashboardCopy = useDashboardMoverCopy(change, period.dashboardDays);
  const comparedCopy = useComparedMoverCopy(change, period.comparedDays);
  const copy = dashboardCopy ?? comparedCopy;
  const t = useTranslations("storeAnalysis.rankings");
  const earlier =
    period.comparedDays &&
    mover.fromDepth !== null &&
    mover.from === null &&
    mover.fromResultCount === 0
      ? t("moverNoApps")
      : fromText(mover);
  const later =
    period.comparedDays && mover.to === null && mover.toResultCount === 0
      ? t("moverNoApps")
      : formatRankPosition(mover.to, mover.toDepth, mover.toResultCount);
  return (
    <Link href={href} className={cn(MOVER_COLUMNS, LIST_ROW)}>
      <span
        aria-hidden
        data-slot="mover-bar"
        className="absolute inset-y-1 left-0 rounded-md bg-chart-tint print:hidden"
        style={{ width: `${Math.round(change.share * BAR_REACH_PERCENT)}%` }}
      />
      <span className="relative flex min-w-0 items-center gap-2">
        {children}
      </span>
      <span className="numeric relative text-right whitespace-nowrap text-muted-foreground">
        <span>{`${mover.fromDepth === null && copy ? copy.from : earlier} → `}</span>
        <span className="font-medium text-foreground">{later}</span>
      </span>
      <span
        className={cn(
          "numeric relative text-right font-medium whitespace-nowrap",
          CHANGE_TONE[change.kind],
        )}
      >
        <span aria-hidden className="inline-flex items-center gap-0.5">
          {change.kind === "added" ? null : (
            <DirectionArrow way={changeWay(change)} />
          )}
          <span>{copy?.text ?? changeText(change)}</span>
        </span>
        <span className="sr-only">
          {copy?.label ?? changeLabel(change, period)}
        </span>
      </span>
    </Link>
  );
}

export function MoverList<Mover extends MoverRow>({
  movers,
  period,
  empty,
  changeHeading,
  hrefOf,
  lead,
}: {
  movers: Mover[];
  period: MoverPeriod;
  empty: string;
  changeHeading?: string;
  hrefOf: (mover: Mover) => string;
  lead: (mover: Mover) => ReactNode;
}) {
  const translate = useTranslations("storeAnalysis.rankings");
  if (movers.length === 0) {
    return <EmptyState title={empty} />;
  }
  return (
    <div className="flex flex-col gap-1">
      <div aria-hidden className={cn(MOVER_COLUMNS, LIST_HEAD)}>
        <span>{translate("keyword")}</span>
        <span className="text-right">{translate("position")}</span>
        <span className="text-right">
          {changeHeading ?? translate("moverChange")}
        </span>
      </div>
      <ul className="flex flex-col">
        {movers.map((mover) => {
          const href = hrefOf(mover);
          return (
            <li key={href}>
              <MoverLine mover={mover} href={href} period={period}>
                {lead(mover)}
              </MoverLine>
            </li>
          );
        })}
      </ul>
    </div>
  );
}
