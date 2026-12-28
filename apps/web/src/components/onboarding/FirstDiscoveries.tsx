"use client";

import { useSetupTranslations } from "@/components/onboarding/setup-translate";

import { useId } from "react";
import { useQuery } from "@tanstack/react-query";
import Link from "next/link";
import {
  failedRead,
  InlineQueryError,
} from "@/components/layout/InlineQueryError";
import { FOOTER_LINK } from "@/components/layout/panel-classes";
import { Skeleton } from "@/components/ui/skeleton";
import { discoveriesHref } from "@/lib/keyword-discoveries";
import { keywordDiscoveriesOptions } from "@/lib/queries";
import { cn } from "@/lib/utils";
import { firstDiscoveries } from "./first-discoveries";
import { QuotedKeywordRow } from "./QuotedKeywordRow";

export function FirstDiscoveries({
  id,
  country,
}: {
  id: string;
  country: string;
}) {
  const translate = useSetupTranslations();
  const headingId = useId();
  const read = useQuery({
    ...keywordDiscoveriesOptions(id, country),
    refetchOnMount: "always",
  });

  if (failedRead(read)) {
    return (
      <InlineQueryError message={translate("firstResultsFailed")} read={read} />
    );
  }
  if (!read.data) return <Skeleton className="h-16 w-full" />;

  const summary = firstDiscoveries(read.data, translate);
  if (summary === null) return null;
  return (
    <section aria-labelledby={headingId} className="flex flex-col gap-2">
      <h4 id={headingId} className="text-dense font-medium">
        {summary.status === "ready"
          ? translate("firstResultsReady")
          : translate("firstResultsLooking")}
      </h4>
      {summary.status === "ready" ? (
        <>
          <p className="text-dense">{summary.headline}</p>
          <ul aria-labelledby={headingId} className="flex flex-col gap-1">
            {summary.rows.map((row) => (
              <QuotedKeywordRow
                key={row.keywordId}
                text={row.text}
                tail={row.rank}
                className="wrap-anywhere"
              />
            ))}
          </ul>
          <Link
            href={discoveriesHref(id, country)}
            className={cn(FOOTER_LINK, "w-fit text-dense")}
          >
            {translate("seeAllDiscoveries")}
          </Link>
        </>
      ) : (
        <p className="text-dense text-muted-foreground">
          {translate("firstResultsCollecting")}
        </p>
      )}
    </section>
  );
}
