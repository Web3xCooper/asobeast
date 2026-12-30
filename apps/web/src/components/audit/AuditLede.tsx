"use client";

import { useTranslations } from "next-intl";
import { Suspense } from "react";
import { useSuspenseQuery } from "@tanstack/react-query";
import type { AppAuditResult, AuditRecommendation } from "@asobeast/shared";
import { LEDE } from "@/components/layout/panel-classes";
import { auditHistoryOptions } from "@/lib/queries";
import { presetToRange } from "@/lib/ranges";
import { fixesWorth } from "./audit-copy";
import { FIGURE } from "./layout-classes";
import { weekChange } from "./score-history";
import { topFixes } from "./top-fixes";
import { useAuditRange } from "./use-audit-range";

function WeekMove({ audit }: { audit: AppAuditResult }) {
  const translate = useTranslations("audit");
  const { shownRange } = useAuditRange();
  const { data } = useSuspenseQuery(
    auditHistoryOptions(audit.appId, presetToRange(shownRange)),
  );
  const change = weekChange(data.points, audit);
  if (change === null) return null;
  if (change === 0) return <span>{translate("weekUnchanged")}</span>;
  return (
    <span>
      {translate.rich(change > 0 ? "weekUp" : "weekDown", {
        change: String(Math.abs(change)),
        figure: (text) => <span className={FIGURE}>{text}</span>,
      })}
    </span>
  );
}

function TopFixesClause({ fixes }: { fixes: AuditRecommendation[] }) {
  const translate = useTranslations("audit");
  if (fixes.length === 0) {
    return <span>{translate("noChangeIsWaitingOnYouRightNow")}</span>;
  }
  const count = fixes.length;
  const worth = fixesWorth(fixes);
  const figure = (text: React.ReactNode) => (
    <span className={FIGURE}>{text}</span>
  );
  return (
    <span>
      {worth === null
        ? translate.rich("topFixesListed", {
            count: String(count),
            countForm: count === 1 ? "one" : "other",
            figure,
          })
        : translate.rich("topFixesWorth", {
            count: String(count),
            countForm: count === 1 ? "one" : "other",
            figure,
            worth,
          })}
    </span>
  );
}

export function AuditLede({ audit }: { audit: AppAuditResult }) {
  const translate = useTranslations("audit");
  if (audit.overall === null) {
    return <p className={LEDE}>{translate("theScoreIsNotAvailableYet")}</p>;
  }

  return (
    <p className={LEDE}>
      <span>
        {translate.rich("score", {
          score: String(Math.round(audit.overall)),
          figure: (text) => <span className={FIGURE}>{text}</span>,
        })}
      </span>
      <Suspense fallback={null}>
        <WeekMove audit={audit} />
      </Suspense>
      <span>. </span>
      <TopFixesClause fixes={topFixes(audit.recommendations)} />
    </p>
  );
}
