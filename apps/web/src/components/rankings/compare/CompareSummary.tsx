import { useLocale, useTranslations } from "next-intl";
import type {
  RankingsComparison,
  RankingsComparisonSide,
} from "@asobeast/shared";
import { RankBandBar } from "@/components/charts/RankBandBar";
import { RANK_BANDS, UNRANKED_BAND } from "@/components/charts/rank-bands";
import { DeltaChip } from "@/components/ui/delta-chip";
import { GradedNumber } from "@/components/ui/graded";
import { InfoTip } from "@/components/ui/info-tip";
import {
  formatDay,
  formatDayMonth,
  formatMeasureFixed,
  formatNumber,
} from "@/lib/format";
import { grade } from "@/lib/grade";
import { compareFigures, type CompareFigure } from "./compare-figures";

const COMPARE_GUIDE =
  "https://docs.asobeast.com/guides/read-rankings#compare-two-dates";

const KEY_BANDS = [...RANK_BANDS, UNRANKED_BAND];

const figureKeys = {
  ranked: "figureRanked",
  top10: "figureTop10",
  visibility: "figureVisibility",
  averagePosition: "figureAveragePosition",
} as const;

const figureText = (value: number, digits: number): string =>
  digits === 0 ? formatNumber(value) : formatMeasureFixed(value);

function DayLine({ comparison }: { comparison: RankingsComparison }) {
  const t = useTranslations("storeAnalysis.rankings");
  const locale = useLocale();
  const { from, to } = comparison;
  const notes = [from, to].flatMap((side, index) => {
    if (side.day === null) return [];
    const day = formatDay(side.day, locale);
    return [
      ...(side.day !== side.requested
        ? [
            t("compareSubstitution", {
              requested: formatDay(side.requested, locale),
              day,
            }),
          ]
        : []),
      ...(side.nearbyChecks
        ? [
            t(index === 0 ? "compareNearbyFrom" : "compareNearbyTo", {
              day,
              count: side.nearbyChecks,
              value: formatNumber(side.nearbyChecks, locale),
            }),
          ]
        : []),
    ];
  });
  return (
    <div className="flex flex-col gap-1">
      <div className="flex items-center gap-1.5">
        <p className="text-body font-medium">
          {from.day === null
            ? t("compareOnlyTo", { to: formatDay(to.day, locale) })
            : t("compareFromTo", {
                from: formatDay(from.day, locale),
                to: formatDay(to.day, locale),
              })}
        </p>
        <InfoTip
          label={t("compareDayHelp")}
          title={t("compareDayTitle")}
          summary={t("compareDaySummary")}
        >
          <p className="text-body text-muted-foreground">
            {t("compareDayDetails")}
          </p>
          <a
            href={COMPARE_GUIDE}
            target="_blank"
            rel="noreferrer"
            className="font-medium text-foreground link-underline"
          >
            {t("compareGuide")}
          </a>
        </InfoTip>
      </div>
      {notes.map((note) => (
        <p key={note} className="text-label text-faint-foreground">
          {note}
        </p>
      ))}
    </div>
  );
}

function SideBar({
  side,
  newKeywords,
}: {
  side: RankingsComparisonSide;
  newKeywords: number;
}) {
  const t = useTranslations("storeAnalysis.rankings");
  const locale = useLocale();
  const counts = [
    t("compareKeywordCount", {
      count: side.keywords,
      value: formatNumber(side.keywords, locale),
    }),
    ...(side.unchecked > 0
      ? [
          t("compareUncheckedCount", {
            value: formatNumber(side.unchecked, locale),
          }),
        ]
      : []),
    ...(newKeywords > 0
      ? [t("compareNewCount", { value: formatNumber(newKeywords, locale) })]
      : []),
  ];
  return (
    <>
      <span className="text-label text-muted-foreground">
        {formatDayMonth(side.day ?? side.requested, locale)}
      </span>
      {side.day === null ? (
        <span className="text-caption text-faint-foreground">
          {t("compareNoCheckBefore", {
            day: formatDay(side.requested, locale),
          })}
        </span>
      ) : (
        <div className="flex min-w-0 flex-col">
          <RankBandBar distribution={side.distribution} />
          <span className="numeric text-caption text-faint-foreground">
            {counts.join(" · ")}
          </span>
        </div>
      )}
    </>
  );
}

function BandKey() {
  const t = useTranslations("storeAnalysis.rankings");
  return (
    <ul
      aria-label={t("compareRankBands")}
      className="col-start-2 flex flex-wrap items-center gap-x-4 gap-y-1 text-tick text-muted-foreground"
    >
      {KEY_BANDS.map((band) => (
        <li key={band.key} className="flex items-center gap-1.5">
          <span aria-hidden className={`size-2 rounded-[2px] ${band.fill}`} />
          <span>
            {band.key === "unranked" ? t("compareUnranked") : band.label}
          </span>
        </li>
      ))}
    </ul>
  );
}

function FigureValue({ figure }: { figure: CompareFigure }) {
  const t = useTranslations("storeAnalysis.rankings");
  if (figure.to === null) {
    return (
      <span
        title={t(
          figure.key === "averagePosition"
            ? "compareNoKeywordRanked"
            : "compareNoKeywordChecked",
        )}
        className="text-metric text-faint-foreground"
      >
        {t("compareUnavailable")}
      </span>
    );
  }
  const text = figureText(figure.to, figure.digits);
  return figure.key === "averagePosition" ? (
    <GradedNumber
      value={text}
      grade={grade("position", figure.to)}
      label={t(figureKeys[figure.key])}
      className="text-metric"
    />
  ) : (
    <span className="numeric text-metric">{text}</span>
  );
}

function Figure({
  figure,
  since,
}: {
  figure: CompareFigure;
  since: string | null;
}) {
  const t = useTranslations("storeAnalysis.rankings");
  return (
    <div className="flex flex-col gap-1 border-border-subtle sm:border-l sm:px-4 sm:first:border-l-0 sm:first:pl-0">
      <dt className="text-label text-muted-foreground">
        {t(figureKeys[figure.key])}
      </dt>
      <dd>
        <FigureValue figure={figure} />
      </dd>
      {since === null ? null : (
        <dd className="flex items-center gap-2 text-caption text-faint-foreground">
          <span className="numeric">
            {figure.from === null
              ? t("compareFromUnavailable")
              : t("compareFromValue", {
                  value: figureText(figure.from, figure.digits),
                })}
          </span>
          <DeltaChip
            value={figure.change}
            polarity={figure.polarity}
            digits={figure.digits}
            period={t("compareSince", { day: since })}
            form="pill"
          />
        </dd>
      )}
    </div>
  );
}

export function CompareSummary({
  comparison,
}: {
  comparison: RankingsComparison;
}) {
  const since = comparison.from.day
    ? formatDayMonth(comparison.from.day)
    : null;
  return (
    <div className="flex flex-col gap-6">
      <DayLine comparison={comparison} />
      <div className="grid grid-cols-[auto_minmax(0,1fr)] items-start gap-x-4 gap-y-3">
        <SideBar side={comparison.from} newKeywords={0} />
        <SideBar side={comparison.to} newKeywords={comparison.newKeywords} />
        <BandKey />
      </div>
      <dl className="grid grid-cols-2 gap-4 border-t border-border-subtle pt-4 sm:grid-cols-4 sm:gap-0">
        {compareFigures(comparison).map((figure) => (
          <Figure key={figure.key} figure={figure} since={since} />
        ))}
      </dl>
    </div>
  );
}
