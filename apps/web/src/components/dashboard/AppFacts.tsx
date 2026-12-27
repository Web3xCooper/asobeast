import { useLocale, useTranslations } from "next-intl";
import Link from "next/link";
import type { PortfolioApp, PortfolioAppInsight } from "@asobeast/shared";
import { GradedNumber } from "@/components/ui/graded";
import { formatCompact, formatNumber, formatRating } from "@/lib/format";
import { grade } from "@/lib/grade";
import { discoveriesHref, discoveriesLine } from "@/lib/keyword-discoveries";

const FACT_LINK =
  "relative z-20 inline-flex min-h-6 items-center underline-offset-4 hover:underline focus-visible:ring-2 focus-visible:ring-ring focus-visible:outline-none";

function RatingFact({ rating }: { rating: PortfolioAppInsight["rating"] }) {
  const translate = useTranslations("dashboard.portfolio");
  if (rating.average === null) return null;
  return (
    <span className="inline-flex items-center gap-1">
      <span aria-hidden>{translate("rating")}</span>
      <GradedNumber
        value={formatRating(rating.average)}
        grade={grade("rating", rating.average)}
        label={translate("rating")}
      />
      {rating.count === null ? null : (
        <span>({formatCompact(rating.count)})</span>
      )}
    </span>
  );
}

function AuditFact({ audit }: { audit: PortfolioAppInsight["audit"] }) {
  const translate = useTranslations("dashboard.portfolio");
  if (audit?.current == null) return null;
  return (
    <span className="inline-flex items-center gap-1">
      <span aria-hidden>{translate("audit")}</span>
      <GradedNumber
        value={String(audit.current)}
        grade={grade("audit", audit.current)}
        label={translate("audit")}
      />
    </span>
  );
}

function ForApp({ app }: { app: PortfolioApp }) {
  const translate = useTranslations("dashboard.portfolio");
  return (
    <span className="sr-only">
      {translate("forApp", {
        app: app.name ?? translate("thisApp"),
      })}
    </span>
  );
}

function ActionsFact({
  app,
  actions,
}: {
  app: PortfolioApp;
  actions: PortfolioAppInsight["actions"];
}) {
  const translate = useTranslations("dashboard.portfolio");
  const locale = useLocale();
  if (!actions || actions.open === 0) return null;
  return (
    <Link href={`/apps/${app.id}/actions`} className={FACT_LINK}>
      {translate(actions.open === 1 ? "openActionOne" : "openActionOther", {
        count: formatNumber(actions.open, locale),
      })}
      <ForApp app={app} />
      {actions.critical > 0 ? (
        <span className="text-priority-critical">
          {" · "}
          {translate("criticalCount", {
            count: formatNumber(actions.critical, locale),
          })}
        </span>
      ) : null}
    </Link>
  );
}

function DiscoveriesFact({ app }: { app: PortfolioApp }) {
  const line = discoveriesLine(app.discoveries);
  if (line === null) return null;
  return (
    <Link href={discoveriesHref(app.id)} className={FACT_LINK}>
      {line}
      <ForApp app={app} />
    </Link>
  );
}

function ReviewsFact({ app, count }: { app: PortfolioApp; count: number }) {
  const translate = useTranslations("dashboard.portfolio");
  const locale = useLocale();
  if (count === 0) return null;
  return (
    <Link href={`/apps/${app.id}/reviews`} className={FACT_LINK}>
      {translate(count === 1 ? "newLowRatingOne" : "newLowRatingOther", {
        count: formatNumber(count, locale),
      })}
      <ForApp app={app} />
    </Link>
  );
}

export function AppFacts({
  app,
  insight,
  compact = false,
}: {
  app: PortfolioApp;
  insight: PortfolioAppInsight;
  compact?: boolean;
}) {
  return (
    <div
      data-slot="app-facts"
      className="flex flex-wrap items-center gap-x-3 gap-y-1 text-caption text-muted-foreground empty:hidden"
    >
      <RatingFact rating={insight.rating} />
      {compact ? null : <AuditFact audit={insight.audit} />}
      <ActionsFact app={app} actions={insight.actions} />
      <DiscoveriesFact app={app} />
      {compact ? null : (
        <ReviewsFact app={app} count={insight.negativeReviews7d} />
      )}
    </div>
  );
}
