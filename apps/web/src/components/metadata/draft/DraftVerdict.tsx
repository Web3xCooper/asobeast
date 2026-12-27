import { useLocale, useTranslations } from "next-intl";
import { DeltaChip } from "@/components/ui/delta-chip";
import { GradeMarker, GradedNumber } from "@/components/ui/graded";
import { formatNumber } from "@/lib/format";
import { grade } from "@/lib/grade";
import { coverageShare, type CoverageVerdictFigures } from "./coverage-verdict";

export const DRAFT_COVERAGE_ID = "draft-coverage";

export const changedFieldsLine = (count: number) =>
  `${formatNumber(count)} ${count === 1 ? "field" : "fields"} changed`;

export function VerdictFigures({
  verdict,
}: {
  verdict: CoverageVerdictFigures;
}) {
  const t = useTranslations("metadata");
  const change = verdict.draft - verdict.live;
  const graded = grade("coverage", coverageShare(verdict));
  return (
    <>
      <span>{t("draftCovers")}</span>
      <GradedNumber
        value={t("draftCoverRatio", {
          draft: formatNumber(verdict.draft),
          total: formatNumber(verdict.total),
        })}
        grade={graded}
        label={t("draftCoversName")}
        marker={false}
        className="font-medium"
      />
      <span className="inline-flex items-center gap-1.5">
        <span>{t("draftTrackedKeywords")}</span>
        <GradeMarker grade={graded} />
      </span>
      {change === 0 ? null : (
        <DeltaChip
          value={change}
          polarity="higher-is-better"
          period={t("draftVsLive", { live: formatNumber(verdict.live) })}
          className="self-center text-label"
        />
      )}
    </>
  );
}

export function DraftVerdictStrip({
  verdict,
}: {
  verdict: CoverageVerdictFigures | null;
}) {
  const t = useTranslations("metadata");
  const locale = useLocale();
  if (!verdict) return null;
  const change = verdict.draft - verdict.live;
  const values = {
    draft: formatNumber(verdict.draft, locale),
    total: formatNumber(verdict.total, locale),
  };
  const label =
    change === 0
      ? t("draftVerdictSame", values)
      : t(change > 0 ? "draftVerdictMore" : "draftVerdictFewer", {
          ...values,
          change: formatNumber(Math.abs(change), locale),
        });
  return (
    <a
      href={`#${DRAFT_COVERAGE_ID}`}
      aria-label={label}
      className="sticky top-[60px] z-20 col-span-12 flex min-w-0 flex-wrap items-baseline gap-x-2 rounded-lg border border-border bg-popover px-3 py-2 text-dense shadow-overlay outline-none focus-visible:ring-2 focus-visible:ring-ring @4xl/metadata:hidden print:hidden"
    >
      <VerdictFigures verdict={verdict} />
    </a>
  );
}
