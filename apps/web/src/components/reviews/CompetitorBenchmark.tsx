"use client";

import { useTranslations } from "next-intl";
import { useQueries, useQuery } from "@tanstack/react-query";
import type { RatingsHistory, Store } from "@asobeast/shared";
import {
  failedRead,
  InlineQueryError,
  type RetryableRead,
} from "@/components/layout/InlineQueryError";
import { GradedNumber } from "@/components/ui/graded";
import { InfoTip } from "@/components/ui/info-tip";
import { formatRating } from "@/lib/format";
import { grade } from "@/lib/grade";
import { competitorsOptions, ratingsHistoryOptions } from "@/lib/queries";
import { presetDays, presetToRange, type RatingsRange } from "@/lib/ranges";
import {
  BENCHMARK_MIN_COMPETITORS,
  benchmarkOutcome,
  benchmarkTargets,
  type CompetitorBenchmark,
} from "./competitor-benchmark";
import { newRatingsAverageFor } from "./new-ratings-average";
import {
  benchmarkParts,
  NEW_RATINGS_GUIDE,
  tooFewCompetitors,
} from "./new-ratings-copy";

const figureOf = (
  store: Store,
  history: RatingsHistory | undefined,
): number | null =>
  history
    ? (newRatingsAverageFor(store, history.points)?.average ?? null)
    : null;

function ReservedLine() {
  return <span aria-hidden className="block h-lh text-body" />;
}

function BenchmarkHelp() {
  const translateCopy = useTranslations(
    "storeAnalysis.competitorBenchmarkCopy",
  );
  const translate = useTranslations("storeAnalysis.reviews");
  return (
    <InfoTip
      label={translateCopy("aboutTheCompetitorBenchmark")}
      title={translate("competitorBenchmark")}
      summary={translateCopy("theMiddleValueOfTheNewRatings")}
    >
      <a
        href={NEW_RATINGS_GUIDE}
        target="_blank"
        rel="noreferrer"
        className="font-medium text-foreground link-underline"
      >
        {translateCopy("readHowTheBenchmarkIsWorkedOut")}
      </a>
    </InfoTip>
  );
}

const retryOf = (reads: readonly RetryableRead[]): RetryableRead => ({
  data: undefined,
  isError: true,
  isFetching: reads.some((read) => read.isFetching),
  errorUpdatedAt: Math.max(...reads.map((read) => read.errorUpdatedAt)),
  refetch: () => Promise.all(reads.map((read) => read.refetch())),
});

function MedianText({
  benchmark,
  days,
  own,
}: {
  benchmark: CompetitorBenchmark;
  days: number;
  own: number | null;
}) {
  const translateCopy = useTranslations(
    "storeAnalysis.competitorBenchmarkCopy",
  );
  const [lead, value, middle] = benchmarkParts(
    benchmark.median,
    benchmark.count,
    days,
    own,
  );
  return (
    <span>
      <span>{`${lead} `}</span>
      <GradedNumber
        value={formatRating(value)}
        grade={grade("rating", value)}
        label={translateCopy("competitorsMedianNewRatingsAverage")}
      />
      <span>{` ${middle}. `}</span>
    </span>
  );
}

export function CompetitorBenchmark({
  id,
  store,
  range,
}: {
  id: string;
  store: Store;
  range: RatingsRange;
}) {
  const translateCopy = useTranslations(
    "storeAnalysis.competitorBenchmarkCopy",
  );
  const bounds = presetToRange(range);
  const list = useQuery(competitorsOptions(id));
  const own = useQuery(ratingsHistoryOptions(id, bounds));
  const targets = benchmarkTargets(list.data ?? [], store);
  const enabled = targets.length >= BENCHMARK_MIN_COMPETITORS;
  const reads = useQueries({
    queries: targets.map((competitor) => ({
      ...ratingsHistoryOptions(competitor, bounds),
      enabled,
    })),
  });

  if (failedRead(list)) {
    return (
      <InlineQueryError
        message={translateCopy("competitorsCouldNotLoad")}
        read={list}
      />
    );
  }
  if (list.data === undefined || !enabled) return null;

  const failed = reads.filter(failedRead);
  const outcome = benchmarkOutcome({
    averages: reads.map((read) => figureOf(store, read.data)),
    loading: reads.filter(
      (read) => read.data === undefined && !failedRead(read),
    ).length,
    failed: failed.length,
  });

  if (outcome.kind === "pending") return <ReservedLine />;
  if (outcome.kind === "retry") {
    return (
      <InlineQueryError
        message={translateCopy("competitorRatingsCouldNotLoad")}
        read={retryOf(failed)}
      />
    );
  }
  return (
    <p className="text-body">
      {outcome.kind === "median" ? (
        <MedianText
          key="median"
          benchmark={outcome.benchmark}
          days={presetDays(range)}
          own={figureOf(store, own.data)}
        />
      ) : (
        <span key="too-few">{`${tooFewCompetitors} `}</span>
      )}
      <BenchmarkHelp />
    </p>
  );
}
