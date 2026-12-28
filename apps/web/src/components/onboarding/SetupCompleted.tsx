"use client";

import { useLocale, useTranslations } from "next-intl";
import Link from "next/link";
import type { AppDetail, AppSetupState } from "@asobeast/shared";
import {
  failedRead,
  InlineQueryError,
  type RetryableRead,
} from "@/components/layout/InlineQueryError";
import { LocalTime } from "@/components/layout/LocalTime";
import { META_LINE } from "@/components/layout/panel-classes";
import { Button } from "@/components/ui/button";
import { Separated } from "@/components/ui/separated";
import { Skeleton } from "@/components/ui/skeleton";
import { useFocusClaim } from "@/lib/focus-handoff";
import { formatCountryForLocale, formatNumber } from "@/lib/format";
import { SetupStatusPanel } from "./SetupStatusPanel";
import { useSetupTranslations } from "./setup-translate";
import { useSetupCounts } from "./use-setup-counts";

const SETUP_VIEW_FOCUS_KEY = "setup.view";

function retryAll(reads: RetryableRead[]): RetryableRead {
  return {
    data: undefined,
    isError: true,
    isFetching: reads.some((read) => read.isFetching),
    errorUpdatedAt: Math.max(...reads.map((read) => read.errorUpdatedAt)),
    refetch: () => Promise.all(reads.map((read) => read.refetch())),
  };
}

export function CompletedStatus({
  app,
  setup,
  onRestart,
}: {
  app: AppDetail;
  setup: AppSetupState;
  onRestart: () => void;
}) {
  const t = useSetupTranslations();
  const tRich = useTranslations("setup").rich;
  const locale = useLocale();
  const claimFocus = useFocusClaim(SETUP_VIEW_FOCUS_KEY);
  const { competitors, homeKeywords, counts } = useSetupCounts(app);
  const countReads = [competitors, homeKeywords];
  const failed = countReads.filter(failedRead);
  const loading = countReads.some(
    (read) => read.data === undefined && !failedRead(read),
  );
  return (
    <SetupStatusPanel
      title={t("setupComplete")}
      sentence={t("completedDescription")}
      actions={
        <>
          <Button ref={claimFocus} asChild>
            <Link href={`/apps/${app.id}`}>{t("openTheOverview")}</Link>
          </Button>
          <Button variant="outline" onClick={onRestart}>
            {t("restartSetup")}
          </Button>
        </>
      }
    >
      {loading ? (
        <Skeleton className="h-5 w-72 max-w-full" />
      ) : (
        <p className={META_LINE}>
          <Separated
            parts={[
              counts.competitors === null ? null : (
                <span key="competitors">
                  {t("factCompetitors", {
                    count: counts.competitors,
                    value: formatNumber(counts.competitors, locale),
                  })}
                </span>
              ),
              counts.keywords === null ? null : (
                <span key="keywords">
                  {t("factKeywords", {
                    count: counts.keywords,
                    value: formatNumber(counts.keywords, locale),
                    market: formatCountryForLocale(app.country, locale),
                  })}
                </span>
              ),
              <span key="markets">
                {t("factMarkets", {
                  count: setup.selectedMarkets.length,
                  value: formatNumber(setup.selectedMarkets.length, locale),
                })}
              </span>,
              setup.completedAt === null ? null : (
                <span key="completed">
                  {tRich("factCompleted", {
                    date: () => (
                      <LocalTime value={setup.completedAt} form="dayMonth" />
                    ),
                  })}
                </span>
              ),
            ].filter((part) => part !== null)}
          />
        </p>
      )}
      {failed.length > 0 ? (
        <InlineQueryError
          message={t("completedCountsFailed")}
          read={retryAll(failed)}
        />
      ) : null}
    </SetupStatusPanel>
  );
}
