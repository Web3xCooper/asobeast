"use client";

import { useLocale, useTranslations } from "next-intl";
import Link from "next/link";
import { useSuspenseQuery } from "@tanstack/react-query";
import { useKeywordScope } from "@/components/app-detail/use-market";
import {
  FOOTER_LINK,
  LIST_HEAD,
  LIST_ROW,
  PANEL_HEADER,
} from "@/components/layout/panel-classes";
import {
  Card,
  CardContent,
  CardFooter,
  CardHeader,
  CardTitle,
} from "@/components/ui/card";
import { formatNumber } from "@/lib/format";
import { discoveriesHref } from "@/lib/keyword-discoveries";
import { appDetailOptions, appSummaryOptions } from "@/lib/queries";
import { cn } from "@/lib/utils";
import { EmptyState } from "@/components/ui/empty-state";

const COLUMNS = "grid grid-cols-[minmax(0,1fr)_auto] gap-3 px-2";

const PERCENT = 100;

function CoverageField({
  label,
  found,
  tracked,
}: {
  label: string;
  found: number;
  tracked: number;
}) {
  const t = useTranslations("appManagement.overview");
  const locale = useLocale();
  const share = tracked === 0 ? 0 : Math.min(found / tracked, 1);
  return (
    <div className="grid grid-cols-[5.5rem_minmax(0,1fr)_auto] items-center gap-3">
      <dt className="text-label text-muted-foreground">{label}</dt>
      <dd className="contents">
        <span
          aria-hidden
          className="h-2 overflow-hidden rounded-full border border-border print:hidden"
        >
          <span
            data-slot="coverage-bar"
            className="block h-full bg-chart-tint"
            style={{ width: `${Math.round(share * PERCENT)}%` }}
          />
        </span>
        <span className="numeric text-right text-dense">
          {t.rich("coverageCount", {
            found: formatNumber(found, locale),
            tracked: formatNumber(tracked, locale),
            strong: (text) => <span className="font-semibold">{text}</span>,
            rest: (text) => (
              <span className="text-muted-foreground">{text}</span>
            ),
          })}
        </span>
      </dd>
    </div>
  );
}

export function CoverageCard({ id }: { id: string }) {
  const t = useTranslations("appManagement.overview");
  const { country, switchable } = useKeywordScope(id);
  const { data: market } = useSuspenseQuery(appSummaryOptions(id, country));
  const { data: everyMarket } = useSuspenseQuery(appSummaryOptions(id));
  const { data: detail } = useSuspenseQuery(appDetailOptions(id));
  const coverage = everyMarket.coverage;
  const locale = useLocale();
  const count = market.discoveries;
  const discoveries =
    !count || count.open === 0
      ? null
      : t(count.ranked > 0 ? "discoveryRankedCount" : "discoveryCount", {
          count: count.open,
          value: formatNumber(count.open, locale),
          ranked: formatNumber(count.ranked, locale),
        });

  const fields = [
    { label: t("title"), found: coverage.inTitle },
    ...(detail.store === "APP_STORE"
      ? [{ label: t("subtitle"), found: coverage.inSubtitle }]
      : []),
    { label: t("description"), found: coverage.inDescription },
  ];

  return (
    <Card>
      <CardHeader className={PANEL_HEADER}>
        <CardTitle asChild>
          <h2>{t("coverage")}</h2>
        </CardTitle>
      </CardHeader>
      <CardContent className="flex flex-col gap-3 px-2">
        <dl
          aria-label={t("trackedFields")}
          className="flex flex-col gap-2 px-2"
        >
          {fields.map((field) => (
            <CoverageField
              key={field.label}
              {...field}
              tracked={everyMarket.trackedKeywords}
            />
          ))}
        </dl>
        {coverage.uncoveredHighOpportunity.length === 0 ? (
          <EmptyState title={t("covered")} />
        ) : (
          <div className="flex flex-col gap-1">
            <div aria-hidden className={cn(COLUMNS, LIST_HEAD)}>
              <span>{t("uncovered")}</span>
              <span className="text-right">{t("opportunity")}</span>
            </div>
            <ul aria-label={t("uncoveredList")} className="flex flex-col">
              {coverage.uncoveredHighOpportunity.map((keyword) => (
                <li key={keyword.keywordId}>
                  <Link
                    href={`/apps/${id}/keywords`}
                    className={cn(COLUMNS, LIST_ROW)}
                  >
                    <span translate="no" className="truncate font-medium">
                      {keyword.text}
                    </span>
                    <span className="numeric text-right">
                      <span className="sr-only">{t("opportunityPrefix")}</span>
                      <span>{Math.round(keyword.opportunity)}</span>
                    </span>
                  </Link>
                </li>
              ))}
            </ul>
          </div>
        )}
      </CardContent>
      {switchable || discoveries ? (
        <CardFooter className="flex-wrap justify-between gap-y-1">
          {switchable ? <span>{t("allMarketsHome")}</span> : null}
          {discoveries ? (
            <Link href={discoveriesHref(id, country)} className={FOOTER_LINK}>
              {discoveries}
            </Link>
          ) : null}
        </CardFooter>
      ) : null}
    </Card>
  );
}
