"use client";

import { useQuery } from "@tanstack/react-query";
import { useLocale, useTranslations } from "next-intl";
import type { Store, TrackedKeywordItem } from "@asobeast/shared";
import { formatDay } from "@/lib/format";
import { appTweakConnectionOptions, rankingsOptions } from "@/lib/queries";
import { CalibrationValue } from "./FusedValue";
import { RefreshButton } from "./RefreshButton";

const CALIBRATION_METRICS = ["volume", "difficulty", "rank"] as const;

export function KeywordCalibration({
  appId,
  store,
  keyword,
}: {
  appId: string;
  store: Store;
  keyword: TrackedKeywordItem;
}) {
  const t = useTranslations("apptweak");
  const locale = useLocale();
  const status = useQuery(appTweakConnectionOptions);
  const current = status.data?.connection;
  const visible =
    status.data?.hasCsvData || (current && current.status !== "disconnected");
  const ranks = useQuery({
    ...rankingsOptions(appId, {
      country: keyword.country,
      keywordIds: [keyword.keywordId],
      includePaused: true,
    }),
    enabled: Boolean(visible),
  });
  const points = ranks.data?.series[0]?.appTweakPoints ?? [];
  if (!visible) return null;
  return (
    <section className="space-y-3 p-4">
      <div className="flex flex-wrap items-center justify-between gap-2">
        <h3 className="font-medium">
          <span>{t("compare")}</span>
        </h3>
        <RefreshButton
          scopes={[{ appId, keywords: [keyword.text], name: keyword.text }]}
          store={store}
          country={keyword.country}
          calibration
          allowed={CALIBRATION_METRICS}
        />
      </div>
      {keyword.appTweak ? (
        <div className="grid gap-2 sm:grid-cols-2">
          <CalibrationValue
            appId={appId}
            value={keyword.appTweak.volume}
            label={t("volume")}
          />
          <CalibrationValue
            appId={appId}
            value={keyword.appTweak.difficulty}
            label={t("difficulty")}
          />
        </div>
      ) : null}
      {points.length ? (
        <details className="space-y-2">
          <summary>
            <span>{t("rank")}</span>
          </summary>
          {points
            .slice()
            .sort((a, b) => b.date.localeCompare(a.date))
            .map((point) => (
              <CalibrationValue
                key={point.date}
                appId={appId}
                value={point}
                label={t("utcDay", { day: formatDay(point.date, locale) })}
              />
            ))}
        </details>
      ) : null}
    </section>
  );
}
