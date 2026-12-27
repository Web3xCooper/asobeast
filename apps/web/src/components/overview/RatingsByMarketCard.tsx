"use client";

import { useLocale, useTranslations } from "next-intl";
import { Suspense } from "react";
import Link from "next/link";
import type { ListingMarket } from "@asobeast/shared";
import { useMarket } from "@/components/app-detail/use-market";
import { CollapsedSectionsProvider } from "@/components/layout/CollapsedSections";
import { CollapsibleCard } from "@/components/layout/CollapsibleCard";
import { KNOWN_SECTIONS } from "@/components/layout/known-sections";
import { Button } from "@/components/ui/button";
import { EmptyState } from "@/components/ui/empty-state";
import { GradedNumber } from "@/components/ui/graded";
import {
  Table,
  TableBody,
  TableCaption,
  TableCell,
  TableFooter,
  TableHead,
  TableHeader,
  TableRow,
} from "@/components/ui/table";
import { formatNumber, formatRating } from "@/lib/format";
import { grade } from "@/lib/grade";
import { offersMarkets } from "@/lib/market";
import { marketRatingRows, ratingTotal } from "@/lib/ratings-by-market";
import { MarketRatingRow } from "./MarketRatingRow";
import { OVERVIEW_SECTION } from "./overview-sections";
import { RatingsByMarketHelp } from "./RatingsByMarketHelp";
import { RatingsByMarketSkeleton } from "./skeletons";

function RatingsTable({
  markets,
  selected,
}: {
  markets: readonly ListingMarket[];
  selected: string | undefined;
}) {
  const t = useTranslations("appManagement.overview");
  const locale = useLocale();
  const rows = marketRatingRows(markets);
  const total = ratingTotal(rows);
  return (
    <Table
      density="compact"
      scrollLabel={t("ratingsTable")}
      scrollFocus="overflow"
    >
      <TableCaption>{t("ratingsCaption")}</TableCaption>
      <TableHeader>
        <TableRow>
          <TableHead scope="col">{t("market")}</TableHead>
          <TableHead scope="col" className="text-right">
            {t("ratingsAverage")}
          </TableHead>
          <TableHead scope="col" className="text-right">
            {t("ratingsCount")}
          </TableHead>
          <TableHead scope="col" className="text-right max-sm:hidden">
            {t("ratingCaptured")}
          </TableHead>
        </TableRow>
      </TableHeader>
      <TableBody>
        {rows.map((row) => (
          <MarketRatingRow
            key={row.country}
            row={row}
            selected={row.country === selected}
          />
        ))}
      </TableBody>
      {total ? (
        <TableFooter>
          <TableRow>
            <TableCell>{t("listedMarkets")}</TableCell>
            <TableCell className="text-right">
              <GradedNumber
                value={formatRating(total.average)}
                grade={grade("rating", total.average)}
                label={t("listedMarketRating")}
              />
            </TableCell>
            <TableCell className="numeric text-right">
              {formatNumber(total.count, locale)}
            </TableCell>
            <TableCell className="text-right text-muted-foreground max-sm:hidden">
              {t("marketCount", {
                count: total.markets,
                value: formatNumber(total.markets, locale),
              })}
            </TableCell>
          </TableRow>
        </TableFooter>
      ) : null}
    </Table>
  );
}

function SingleMarket({ id, canTrack }: { id: string; canTrack: boolean }) {
  const t = useTranslations("appManagement.overview");
  return (
    <EmptyState
      className="py-8"
      title={t("singleMarketTitle")}
      body={t("singleMarketBody")}
      action={
        canTrack ? (
          <Button asChild variant="outline">
            <Link href={`/apps/${id}/keywords`}>{t("trackOtherMarket")}</Link>
          </Button>
        ) : undefined
      }
    />
  );
}

function RatingsByMarketBody({
  id,
  canTrack,
}: {
  id: string;
  canTrack: boolean;
}) {
  const { markets, scope } = useMarket(id);
  return offersMarkets(markets) ? (
    <RatingsTable markets={markets} selected={scope} />
  ) : (
    <SingleMarket id={id} canTrack={canTrack} />
  );
}

export function RatingsByMarketCard({
  id,
  canTrack,
  collapsed,
}: {
  id: string;
  canTrack: boolean;
  collapsed: readonly string[];
}) {
  const t = useTranslations("appManagement.overview");
  return (
    <CollapsedSectionsProvider initial={collapsed} known={KNOWN_SECTIONS}>
      <CollapsibleCard
        section={OVERVIEW_SECTION.ratingsByMarket}
        title={t("ratingsTitle")}
        actions={<RatingsByMarketHelp />}
      >
        <Suspense fallback={<RatingsByMarketSkeleton />}>
          <RatingsByMarketBody id={id} canTrack={canTrack} />
        </Suspense>
      </CollapsibleCard>
    </CollapsedSectionsProvider>
  );
}
