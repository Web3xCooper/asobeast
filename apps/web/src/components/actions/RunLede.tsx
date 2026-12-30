"use client";

import { useTranslations } from "next-intl";
import { Fragment } from "react";
import { useSuspenseQuery } from "@tanstack/react-query";
import { LocalTime } from "@/components/layout/LocalTime";
import { actionActivityScope } from "@/lib/action-filters";
import { formatNumber } from "@/lib/format";
import { actionActivityOptions, actionSummaryFor } from "@/lib/queries";
import { NOT_GENERATED_LEDE, QUIET_RUN_LEDE, runChanges } from "./run-lede";

const joiner = (index: number, count: number): string => {
  if (index === 0) return " ";
  return index === count - 1 ? " and " : ", ";
};

export function RunLede({ appId }: { appId?: string }) {
  const translate = useTranslations("actions");
  const { data: summary } = useSuspenseQuery(actionSummaryFor(appId));
  const { data: activity } = useSuspenseQuery(
    actionActivityOptions(actionActivityScope(appId)),
  );
  const run = runChanges(summary, activity);

  if (run.kind === "unknown") return <span>{NOT_GENERATED_LEDE}</span>;
  if (run.kind === "stale") {
    return (
      <span>
        {translate("queueAgeTheQueueWasLastGeneratedMore", {
          days: run.days,
          formattedDays: formatNumber(run.days),
        })}
      </span>
    );
  }
  if (run.changes.length === 0) return <span>{QUIET_RUN_LEDE}</span>;
  return (
    <>
      <span>{translate("onTheDayOfTheLastRun")}</span>
      {run.changes.map((change, index) => (
        <Fragment key={change}>
          <span>{joiner(index, run.changes.length)}</span>
          <span className="font-medium text-foreground">{change}</span>
        </Fragment>
      ))}
      <span>.</span>
    </>
  );
}

export function RunFacts({ appId }: { appId?: string }) {
  const translate = useTranslations("actions");
  const { data: summary } = useSuspenseQuery(actionSummaryFor(appId));
  const withheld =
    appId === undefined && summary.generatedAt !== null
      ? summary.suppressedByCap
      : 0;

  return (
    <span data-slot="action-status">
      {summary.generatedAt ? (
        <span>
          {translate.rich("generated", {
            when: () => <LocalTime value={summary.generatedAt} />,
          })}
        </span>
      ) : (
        <span>{translate("notGeneratedYet")}</span>
      )}
      {withheld > 0 ? (
        <>
          <span aria-hidden> · </span>
          <span>
            {translate("runLedeCountWithheldByThePerApp", {
              count: formatNumber(withheld),
            })}
          </span>
        </>
      ) : null}
    </span>
  );
}
