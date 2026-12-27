"use client";

import { useLocale, useTranslations } from "next-intl";
import { useSuspenseQuery } from "@tanstack/react-query";
import { useQueryState } from "nuqs";
import type { PortfolioApp, PortfolioKeywordMover } from "@asobeast/shared";
import { AppIcon } from "@/components/AppIcon";
import { daysPeriod, LAST_RUN } from "@/components/rankings/mover-change";
import { ALL_MOVERS, MoversPanel } from "@/components/rankings/MoversPanel";
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from "@/components/ui/select";
import { formatNumber } from "@/lib/format";
import { portfolioOptions } from "@/lib/queries";
import { moverSpanParser, type MoverSpan } from "@/lib/search-params";
import { useRangeHistory } from "./use-range-history";

const rankingsHref = (mover: PortfolioKeywordMover) =>
  `/apps/${mover.appId}/rankings?keywords=${mover.keywordId}`;

function MoverLead({
  mover,
  app,
}: {
  mover: PortfolioKeywordMover;
  app: PortfolioApp | undefined;
}) {
  const t = useTranslations("dashboard.portfolio");
  const mark = `${mover.country.toUpperCase()} · ${app?.name ?? t("unknownApp")}`;
  return (
    <>
      <AppIcon src={app?.iconUrl ?? null} size={16} />
      <span
        translate="no"
        className="max-w-[65%] shrink-0 truncate font-medium"
      >
        {mover.text}
      </span>
      <span
        title={mark}
        className="min-w-0 truncate text-label text-muted-foreground"
      >
        {mark}
      </span>
    </>
  );
}

function SpanSelect({
  span,
  days,
  onChange,
}: {
  span: MoverSpan;
  days: number;
  onChange: (next: MoverSpan) => void;
}) {
  const t = useTranslations("dashboard.portfolio");
  const locale = useLocale();
  const labels: Record<MoverSpan, string> = {
    run: t("moversLastRun"),
    range: t("lastDays", { days: formatNumber(days, locale) }),
  };
  return (
    <Select
      value={span}
      onValueChange={(next) => onChange(moverSpanParser.parse(next) ?? "run")}
    >
      <SelectTrigger
        size="sm"
        aria-label={t("moversPeriod", { period: labels[span] })}
      >
        <SelectValue>{labels[span]}</SelectValue>
      </SelectTrigger>
      <SelectContent align="end">
        <SelectItem value="run">{labels.run}</SelectItem>
        <SelectItem value="range">{labels.range}</SelectItem>
      </SelectContent>
    </Select>
  );
}

export function PortfolioMoversCard() {
  const t = useTranslations("dashboard.portfolio");
  const locale = useLocale();
  const { days, history } = useRangeHistory();
  const { data: portfolio } = useSuspenseQuery(portfolioOptions);
  const [span, setSpan] = useQueryState("span", moverSpanParser);
  const apps = new Map(portfolio.apps.map((app) => [app.id, app]));

  const { lastRun } = history;
  const daily = span === "run" && lastRun?.compared === true;
  const change = daily ? lastRun : history.change;
  const period = daily ? LAST_RUN : daysPeriod(days);
  const { up, down } = change.movement;
  const dayCount = formatNumber(days, locale);
  const quiet =
    up + down > 0
      ? null
      : daily
        ? t("moversQuietRun")
        : t(change.compared ? "moversQuietCompared" : "moversQuietWaiting", {
            days: dayCount,
          });
  const count = formatNumber(up + down, locale);
  const footer =
    up + down > ALL_MOVERS
      ? daily
        ? t("moversLargestRun", { count })
        : t("moversLargestRange", { count, days: dayCount })
      : daily
        ? t("moversSortedRun")
        : t("moversSortedRange", { days: dayCount });

  return (
    <MoversPanel
      movers={change.movers}
      period={{ ...period, dashboardDays: daily ? null : days }}
      quiet={quiet}
      counts={{ all: up + down, up, down }}
      control={
        lastRun?.compared ? (
          <SpanSelect
            span={span}
            days={days}
            onChange={(next) => void setSpan(next)}
          />
        ) : null
      }
      hrefOf={rankingsHref}
      lead={(mover) => <MoverLead mover={mover} app={apps.get(mover.appId)} />}
      footer={quiet === null ? footer : null}
    />
  );
}
