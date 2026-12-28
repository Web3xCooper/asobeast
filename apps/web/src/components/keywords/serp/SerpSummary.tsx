"use client";

import { useTranslations } from "next-intl";
import type { ReactNode } from "react";
import { NO_APPS_SENTENCE, type Store } from "@asobeast/shared";
import { MovementCell } from "@/components/movement/MovementCell";
import { Button } from "@/components/ui/button";
import { InfoTip } from "@/components/ui/info-tip";
import { Skeleton } from "@/components/ui/skeleton";
import { cn } from "@/lib/utils";
import { formatCompact, formatDayMonth, formatRating } from "@/lib/format";
import {
  KEYWORD_IN_TIPS,
  type PlacementSummary,
  type PositionSummary,
  type RatingSummary,
  type SerpSummaryFacts,
} from "./serp-summary";
import { SECOND_FIELD_NAMES } from "./listing-line";
import { serpRowId } from "./SerpRow";

const SEARCH_RESULTS_GUIDE =
  "https://docs.asobeast.com/guides/read-rankings#search-results";

const OUTLIERS_GUIDE =
  "https://docs.asobeast.com/guides/read-rankings#outliers";

function jumpToRow(position: number) {
  const row = document.getElementById(serpRowId(position));
  if (!row) return;
  const reduced = window.matchMedia("(prefers-reduced-motion: reduce)").matches;
  row.scrollIntoView({
    block: "center",
    behavior: reduced ? "auto" : "smooth",
  });
  row.focus({ preventScroll: true });
}

function GuideLink({ href, text }: { href: string; text: string }) {
  return (
    <a href={href} target="_blank" rel="noreferrer" className="link-underline">
      {text}
    </a>
  );
}

const SEARCH_RESULTS_LINK = {
  href: SEARCH_RESULTS_GUIDE,
  text: "Read about search results",
};

const OUTLIERS_LINK = { href: OUTLIERS_GUIDE, text: "Read about outliers" };

function Item({
  label,
  tip,
  children,
}: {
  label: string;
  tip?: ReactNode;
  children: ReactNode;
}) {
  return (
    <div className="flex min-w-0 flex-col gap-1 bg-card p-3">
      <dt className="flex items-center gap-1 text-caption text-muted-foreground">
        <span>{label}</span>
        {tip}
      </dt>
      <dd className="flex min-w-0 flex-wrap items-baseline gap-x-1.5 gap-y-0.5">
        {children}
      </dd>
    </div>
  );
}

const Value = ({ children }: { children: ReactNode }) => (
  <span className="numeric text-body font-medium">{children}</span>
);

const Note = ({ children }: { children: ReactNode }) => (
  <span className="text-caption text-muted-foreground">{children}</span>
);

function PositionValue({
  position,
  comparedTo,
}: {
  position: PositionSummary;
  comparedTo: string | null;
}) {
  const translateKeywords = useTranslations("keywords");
  const translate = useTranslations("keywords.research");
  switch (position.kind) {
    case "listed":
      return (
        <>
          <Button
            variant="link"
            className="h-auto p-0 numeric text-body font-medium"
            aria-label={translateKeywords("jumpToYourRowAt", {
              position: `#${position.position}`,
            })}
            onClick={() => jumpToRow(position.position)}
          >
            #{position.position}
          </Button>
          <span className="text-caption">
            <MovementCell
              entry={position.moved}
              period={comparedTo ? `since ${formatDayMonth(comparedTo)}` : ""}
              noneText={translateKeywords("noEarlierPosition")}
              compact
            />
          </span>
        </>
      );
    case "deeper":
      return (
        <>
          <Value>{`#${position.position}`}</Value>
          <Note>
            {translateKeywords("belowTheTop", {
              count: String(position.listed),
            })}
          </Note>
        </>
      );
    case "notFound":
      return (
        <Note>
          {translateKeywords("notInTheTop", { count: String(position.depth) })}
        </Note>
      );
    case "noApps":
      return <Note>{NO_APPS_SENTENCE}</Note>;
    default:
      return <Note>{translate("notInThisList")}</Note>;
  }
}

const Line = ({ children }: { children: ReactNode }) => (
  <span className="basis-full text-caption text-muted-foreground">
    {children}
  </span>
);

const LineSpace = ({ children }: { children: string }) => (
  <span aria-hidden className="invisible basis-full text-caption">
    {children}
  </span>
);

const secondLineSpace = (store: Store) =>
  `0 of 0 in the ${SECOND_FIELD_NAMES[store]}`;

function SecondLine({
  placements,
  store,
}: {
  placements: PlacementSummary;
  store: Store;
}) {
  const translateKeywords = useTranslations("keywords");
  return placements.secondKnown >= 2 ? (
    <Line>
      {translateKeywords("ofInThe", {
        count: String(placements.inSecond),
        total: String(placements.secondKnown),
        field: translateKeywords(
          store === "APP_STORE" ? "serpSubtitle" : "serpShortDescription",
        ),
      })}
    </Line>
  ) : (
    <LineSpace>{secondLineSpace(store)}</LineSpace>
  );
}

function PlacementsValue({
  placements,
  store,
}: {
  placements: PlacementSummary | null;
  store: Store;
}) {
  const translateKeywords = useTranslations("keywords");
  const translate = useTranslations("keywords.research");
  if (!placements) return <Note>{translate("notReported")}</Note>;
  return (
    <>
      {translateKeywords.rich("serpTitlePlacements", {
        matches: String(placements.inTitle),
        total: String(placements.of),
        value: (text) => <Value>{text}</Value>,
        note: (text) => <Note>{text}</Note>,
      })}
      <SecondLine placements={placements} store={store} />
    </>
  );
}

function RatingsValue({ ratings }: { ratings: RatingSummary }) {
  const translateKeywords = useTranslations("keywords");
  const translate = useTranslations("keywords.research");
  if (ratings.kind === "median") {
    return (
      <>
        <Value>{formatCompact(ratings.value)}</Value>
        <Note>{translateKeywords("serpMedian")}</Note>
      </>
    );
  }
  if (ratings.kind === "average") {
    return (
      <>
        <Value>{formatRating(ratings.value)}</Value>
        <Note>{translateKeywords("serpAverage")}</Note>
      </>
    );
  }
  return <Note>{translate("noRatings")}</Note>;
}

function SummaryGrid({
  position,
  placements,
  ratings,
  tips,
  store,
}: {
  position: ReactNode;
  placements: ReactNode;
  ratings: ReactNode;
  tips: boolean;
  store: Store;
}) {
  const translate = useTranslations("keywords.research");
  const tip = (
    tipLabel: string,
    title: string,
    summary: string,
    link = SEARCH_RESULTS_LINK,
  ) =>
    tips ? (
      <InfoTip label={tipLabel} title={title} summary={summary}>
        <GuideLink {...link} />
      </InfoTip>
    ) : (
      <span className="-my-1 size-6" />
    );
  return (
    <dl
      data-slot="serp-summary"
      className="mx-4 mt-4 grid grid-cols-3 gap-px overflow-hidden rounded-lg border bg-border"
    >
      <Item label={translate("yourPosition")}>{position}</Item>
      <Item
        label={translate("keywordIn")}
        tip={tip(
          "About where the keyword sits",
          "Where the keyword sits",
          KEYWORD_IN_TIPS[store],
          OUTLIERS_LINK,
        )}
      >
        {placements}
      </Item>
      <Item
        label={translate("top10Ratings")}
        tip={tip(
          "About top 10 ratings",
          translate("top10Ratings"),
          "The median rating count of the top 10 apps, a rough measure of how established the top-ranked apps are. Google Play reports no counts, so its average rating shows instead.",
        )}
      >
        {ratings}
      </Item>
    </dl>
  );
}

export function SerpSummary({
  facts,
  comparedTo,
  store,
}: {
  facts: SerpSummaryFacts;
  comparedTo: string | null;
  store: Store;
}) {
  return (
    <SummaryGrid
      tips
      store={store}
      position={
        <PositionValue position={facts.position} comparedTo={comparedTo} />
      }
      placements={
        <PlacementsValue placements={facts.placements} store={store} />
      }
      ratings={<RatingsValue ratings={facts.ratings} />}
    />
  );
}

function ValueSkeleton({ className }: { className?: string }) {
  const translateKeywords = useTranslations("keywords");
  return (
    <Skeleton
      className={cn("w-16 text-transparent *:text-transparent", className)}
    >
      <Value>0</Value> <Note>{translateKeywords("serpMedian")}</Note>
    </Skeleton>
  );
}

export function SerpSummarySkeleton({ store }: { store: Store }) {
  const value = <ValueSkeleton className="border border-transparent" />;
  return (
    <SummaryGrid
      tips={false}
      store={store}
      position={value}
      placements={
        <>
          <ValueSkeleton />
          <LineSpace>{secondLineSpace(store)}</LineSpace>
        </>
      }
      ratings={value}
    />
  );
}
