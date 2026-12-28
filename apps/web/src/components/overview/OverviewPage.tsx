import { BusinessRefresh } from "@/components/apptweak/BusinessRefresh";
import { useTranslations } from "next-intl";
import { Suspense } from "react";
import type { AppDetail } from "@asobeast/shared";
import { ActionsSummaryCard } from "@/components/actions/ActionsSummaryCard";
import { MarketSwitcher } from "@/components/app-detail/MarketSwitcher";
import { PrintReportButton } from "@/components/app-detail/PrintReportButton";
import { AlertsNudge } from "@/components/onboarding/AlertsNudge";
import { FirstRunTimeline } from "@/components/onboarding/FirstRunTimeline";
import { CategoryRankCard } from "./CategoryRankCard";
import { CompetitorMovesCard } from "./CompetitorMovesCard";
import { CoverageCard } from "./CoverageCard";
import { FunnelCard } from "./FunnelCard";
import { MoversCard } from "./MoversCard";
import { RatingsByMarketCard } from "./RatingsByMarketCard";
import { StorePreviewCard } from "./StorePreviewCard";
import { OverviewReportHeader } from "./OverviewReportHeader";
import { OverviewSection } from "./OverviewSection";
import { OverviewPulse } from "./OverviewPulse";
import {
  CoverageCardSkeleton,
  FunnelCardSkeleton,
  OverviewMarketSkeleton,
  OverviewPulseSkeleton,
  SnapshotFactsSkeleton,
} from "./skeletons";
import { SPLIT_NARROW, SPLIT_ROW, SPLIT_WIDE } from "./layout-classes";
import {
  DoNextCardSkeleton,
  PortfolioMoversCardSkeleton,
} from "@/components/dashboard/skeletons";
import { SnapshotFacts } from "./SnapshotFacts";
import { ratesByMarket } from "@/lib/ratings-by-market";

export function OverviewPage({
  app,
  collapsed,
}: {
  app: AppDetail;
  collapsed: ReadonlySet<string>;
}) {
  const translateCopy = useTranslations("dashboard.overviewPageCopy");
  const { id } = app;
  const byMarket = ratesByMarket(app.store);

  return (
    <div className="page-wide @container/overview flex flex-col gap-6">
      <OverviewSection skeleton={null}>
        <OverviewReportHeader id={id} />
      </OverviewSection>

      <BusinessRefresh id={id} surface="overview" />

      <FirstRunTimeline id={id} />

      <AlertsNudge id={id} />

      <div className="flex flex-wrap items-center justify-between gap-3">
        <OverviewSection skeleton={<SnapshotFactsSkeleton />}>
          <SnapshotFacts id={id} />
        </OverviewSection>
        <div className="flex flex-wrap items-center gap-3">
          <Suspense fallback={<OverviewMarketSkeleton />}>
            <MarketSwitcher id={id} allowAll />
          </Suspense>
          <PrintReportButton />
        </div>
      </div>

      <OverviewSection
        title={translateCopy("theKeyFiguresCouldNotBeLoaded")}
        skeleton={<OverviewPulseSkeleton />}
      >
        <OverviewPulse id={id} />
      </OverviewSection>

      <div className={SPLIT_ROW}>
        <div className={SPLIT_WIDE}>
          <OverviewSection
            title={translateCopy("keywordMoversCouldNotBeLoaded")}
            skeleton={<PortfolioMoversCardSkeleton />}
          >
            <MoversCard id={id} />
          </OverviewSection>
        </div>
        <div className={SPLIT_NARROW}>
          <OverviewSection
            title={translateCopy("yourNextActionsCouldNotBeLoaded")}
            skeleton={<DoNextCardSkeleton />}
          >
            <ActionsSummaryCard appId={id} />
          </OverviewSection>
          <OverviewSection
            title={translateCopy("metadataCoverageCouldNotBeLoaded")}
            skeleton={<CoverageCardSkeleton />}
          >
            <CoverageCard id={id} />
          </OverviewSection>
          {app.isCompetitor ? null : (
            <StorePreviewCard id={id} collapsed={[...collapsed]} />
          )}
        </div>
      </div>

      {app.isCompetitor ? null : (
        <>
          <Suspense fallback={null}>
            <CompetitorMovesCard id={id} />
          </Suspense>
          <OverviewSection
            title={translateCopy("theStoreFunnelCouldNotBeLoaded")}
            skeleton={<FunnelCardSkeleton store={app.store} />}
          >
            <FunnelCard id={id} store={app.store} />
          </OverviewSection>
        </>
      )}

      {byMarket ? (
        <div className={SPLIT_ROW}>
          <div className={SPLIT_WIDE}>
            <CategoryRankCard id={id} />
          </div>
          <div className={SPLIT_NARROW}>
            <RatingsByMarketCard
              id={id}
              canTrack={!app.isCompetitor}
              collapsed={[...collapsed]}
            />
          </div>
        </div>
      ) : (
        <CategoryRankCard id={id} />
      )}
    </div>
  );
}
