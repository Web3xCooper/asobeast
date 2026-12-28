import { useLocale, useTranslations } from "next-intl";
import type { AppTweakFetchEstimateResponse } from "@asobeast/shared";
import { formatCountryForLocale } from "@/lib/format";

export function EstimateDetails({
  estimate,
}: {
  estimate: AppTweakFetchEstimateResponse;
}) {
  const t = useTranslations("apptweak");
  const locale = useLocale();
  const figures = [
    ["selectedCount", estimate.selectedObjectCount],
    ["skippedCount", estimate.skippedNativeObjectCount],
    ["cacheCount", estimate.cacheHitObjectCount],
    ["upstreamCount", estimate.upstreamObjectCount],
    ["requestCount", estimate.upstreamRequestCount],
    ["estimateCost", estimate.estimatedCredits],
    ["balance", estimate.balance?.remainingCredits ?? t("unknown")],
    ["remainingToday", estimate.todayRemainingAfterCredits],
    ["remainingMonth", estimate.monthRemainingAfterCredits],
  ] as const;
  return (
    <div className="space-y-3" aria-live="polite">
      <dl className="grid grid-cols-[1fr_auto] gap-x-3 gap-y-1 rounded-md border p-3 text-dense">
        {figures.map(([key, value]) => (
          <div key={key} className="contents">
            <dt>
              <span>{t(key)}</span>
            </dt>
            <dd className="text-right tabular-nums">
              <span>{value}</span>
            </dd>
          </div>
        ))}
      </dl>
      {estimate.lines.length > 0 ? (
        <ul className="divide-y text-dense">
          {estimate.lines.map((line, index) => (
            <li key={index} className="space-y-1 py-2">
              <p>
                <span>
                  {formatCountryForLocale(line.market.country, locale)}
                </span>
                {" · "}
                <span>{t(line.market.device)}</span>
                {" · "}
                <span>{line.market.language}</span>
              </p>
              <p className="text-muted-foreground">
                <span>
                  {line.metrics.map((metric) => t(metric)).join(" / ")}
                </span>
              </p>
              <p className="text-muted-foreground">
                <span>
                  {t("lineCounts", {
                    selected: String(line.selectedObjectCount),
                    skipped: String(line.skippedNativeObjectCount),
                    cached: String(line.cacheHitObjectCount),
                    upstream: String(line.upstreamObjectCount),
                  })}
                </span>
              </p>
            </li>
          ))}
        </ul>
      ) : null}
      {estimate.lines.length > 1 ? (
        <p className="text-dense text-muted-foreground">
          <span>{t("countNote")}</span>
        </p>
      ) : null}
      {estimate.dailyWarning ? (
        <p role="status">
          <span>{t("warning")}</span>
        </p>
      ) : null}
      {estimate.blockedBy.map((code) => (
        <p className="text-destructive" role="alert" key={code}>
          <span>{t(code)}</span>
        </p>
      ))}
    </div>
  );
}
