"use client";

import { useLocale, useTranslations } from "next-intl";
import { formatNumber } from "@/lib/format";
import Link from "next/link";
import { useQuery } from "@tanstack/react-query";
import { useKeywordScope } from "@/components/app-detail/use-market";
import {
  failedRead,
  InlineQueryError,
} from "@/components/layout/InlineQueryError";
import { InfoTip } from "@/components/ui/info-tip";
import {
  gapHeadline,
  headlineLink,
  type GapHeadline as Headline,
} from "@/lib/gap-headline";
import { competitorAnalysisOptions, competitorsOptions } from "@/lib/queries";
import { FOOTER_LINK } from "@/components/layout/panel-classes";
import { GapHeadlineSkeleton } from "./skeletons";

type OverviewTranslate = ReturnType<
  typeof useTranslations<"appManagement.overview">
>;

function localizedHeadline(
  headline: Headline,
  t: OverviewTranslate,
  locale: string,
) {
  if (headline.kind !== "summary") return t(headline.kind);
  const { biggest, winnable, threats } = headline;
  const sentences = [
    t("gapCount", { count: winnable, value: formatNumber(winnable, locale) }),
  ];
  if (biggest !== null) {
    const key =
      biggest.theirs === null
        ? biggest.yours === null
          ? "gapBiggestNeither"
          : "gapBiggestYours"
        : biggest.yours === null
          ? "gapBiggestTheirs"
          : "gapBiggestBoth";
    sentences.push(
      t(key, {
        keyword: biggest.text,
        competitor: biggest.competitor ?? t("gapUnknownCompetitor"),
        theirs:
          biggest.theirs === null
            ? ""
            : `#${formatNumber(biggest.theirs, locale)}`,
        yours:
          biggest.yours === null
            ? ""
            : `#${formatNumber(biggest.yours, locale)}`,
      }),
    );
  }
  if (threats > 0)
    sentences.push(
      t("threatCount", {
        count: threats,
        value: formatNumber(threats, locale),
      }),
    );
  return sentences.join(" ");
}

function GapHeadlineBody({ id, home }: { id: string; home: string }) {
  const t = useTranslations("appManagement.overview");
  const locale = useLocale();
  const { country } = useKeywordScope(id);
  const read = useQuery(competitorAnalysisOptions(id));
  const { data: competitors } = useQuery(competitorsOptions(id));
  if (failedRead(read)) {
    return <InlineQueryError message={t("gapLoad")} read={read} />;
  }
  if (read.data === undefined) return <GapHeadlineSkeleton />;
  const market = country ?? "";
  const headline = gapHeadline(read.data.gaps, {
    competitors: competitors ?? [],
    country: market,
    home,
  });
  const link = headlineLink(id, headline, market);
  return (
    <div className="flex flex-wrap items-center gap-x-4 gap-y-1">
      <p className="min-w-0 flex-1 wrap-anywhere">
        {localizedHeadline(headline, t, locale)}
      </p>
      {link ? (
        <Link href={link.href} className={FOOTER_LINK}>
          {t(
            headline.kind === "noCompetitors"
              ? "addCompetitor"
              : headline.kind === "summary" && headline.biggest !== null
                ? "seeGaps"
                : "seeThreats",
          )}
        </Link>
      ) : null}
    </div>
  );
}

export function GapHeadline({ id, home }: { id: string; home: string }) {
  const t = useTranslations("appManagement.overview");
  return (
    <section
      aria-label={t("gaps")}
      className="flex min-h-6 w-full items-center gap-2"
    >
      <div className="min-w-0 flex-1">
        <GapHeadlineBody id={id} home={home} />
      </div>
      <InfoTip
        label={t("gapHelp")}
        title={t("gapTitle")}
        summary={t("gapSummary")}
      >
        <a
          href="https://docs.asobeast.com/guides/competitors#gap-analysis"
          target="_blank"
          rel="noreferrer"
          className="font-medium text-foreground link-underline"
        >
          {t("gapDocs")}
        </a>
      </InfoTip>
    </section>
  );
}
