"use client";

import { useLocale, useTranslations } from "next-intl";

import { useId } from "react";
import type {
  CoveragePreviewOverflow,
  CoveragePreviewResult,
} from "@asobeast/shared";
import { InlineQueryError } from "@/components/layout/InlineQueryError";
import { LIST_HEAD, PANEL_HEADER } from "@/components/layout/panel-classes";
import {
  Card,
  CardAction,
  CardContent,
  CardFooter,
  CardHeader,
  CardTitle,
} from "@/components/ui/card";
import { InfoTip } from "@/components/ui/info-tip";
import { formatCountryForLocale, formatList, formatNumber } from "@/lib/format";
import { marketNote, previewGroups, wasteReason } from "@/lib/listing-draft";
import { METADATA_FIELD_LABELS } from "@/lib/metadata-display";
import { coverageVerdict } from "./coverage-verdict";
import { DraftActionList } from "./DraftActionList";
import { DraftKeywordList } from "./DraftKeywordList";
import { DraftTargetList } from "./DraftTargetList";
import { DRAFT_COVERAGE_ID, VerdictFigures } from "./DraftVerdict";
import { notReadLabel } from "./verdict-words";
import type { CoveragePreview } from "./use-coverage-preview";

const MISSING_SHOWN = 8;

function CoverageTip() {
  const t = useTranslations("metadata");
  return (
    <InfoTip
      label={t("draftPanelHelp")}
      title={t("draftPanelJudged")}
      summary="Each tracked keyword is judged against the draft with the same rules as Keyword coverage, so a draft that ships reads the same in the table on the next capture."
    >
      <a
        href="https://docs.asobeast.com/guides/metadata-workbench#check-keyword-coverage"
        target="_blank"
        rel="noreferrer"
        className="font-medium text-foreground link-underline"
      >
        Read how coverage is judged
      </a>
    </InfoTip>
  );
}

function WastedWords({ result }: { result: CoveragePreviewResult }) {
  const t = useTranslations("metadata");
  const headingId = useId();
  if (result.wastedWords.length === 0) return null;
  return (
    <div className="flex flex-col gap-1 border-t border-border-subtle px-2 pt-3">
      <h3 id={headingId} className={LIST_HEAD}>
        <span className="text-foreground">{t("draftPanelWasted")}</span>
      </h3>
      <ul aria-labelledby={headingId} className="flex list-none flex-col p-0">
        {result.wastedWords.map((wasted) => (
          <li
            key={wasted.word}
            className="flex min-h-9 items-center justify-between gap-3 text-dense"
          >
            <span translate="no" dir="auto" className="truncate font-medium">
              {wasted.word}
            </span>
            <span className="shrink-0 text-caption text-faint-foreground">
              {wasteReason(wasted)}
            </span>
          </li>
        ))}
      </ul>
    </div>
  );
}

function VerdictLine({ result }: { result: CoveragePreviewResult }) {
  const verdict = coverageVerdict(result);
  if (!verdict) return null;
  return (
    <p
      role="status"
      className="flex flex-wrap items-baseline gap-x-2 px-2 text-body"
    >
      <VerdictFigures verdict={verdict} />
    </p>
  );
}

function PreviewBody({ result }: { result: CoveragePreviewResult }) {
  const t = useTranslations("metadata");
  const { groups, showCountry } = previewGroups(result);
  const note = marketNote(result);
  return (
    <>
      {result.markets.length > 0 ? <VerdictLine result={result} /> : null}
      {result.markets.length > 0 && result.actions ? (
        <DraftActionList
          appId={result.appId}
          actions={result.actions}
          showCountry={showCountry}
        />
      ) : null}
      {result.targets ? <DraftTargetList targets={result.targets} /> : null}
      {note ? (
        <p className="px-2 text-dense text-muted-foreground">{note}</p>
      ) : null}
      <DraftKeywordList
        title={t("draftPanelLost")}
        rows={groups.lost}
        shown={Infinity}
        showCountry={showCountry}
        tone="down"
      />
      <DraftKeywordList
        title={t("draftPanelGained")}
        rows={groups.gained}
        shown={Infinity}
        showCountry={showCountry}
        tone="up"
      />
      <DraftKeywordList
        title={t("draftPanelUncovered")}
        rows={groups.missing}
        shown={MISSING_SHOWN}
        showCountry={showCountry}
      />
      <DraftKeywordList
        title={notReadLabel(groups.unknown.map((row) => row.draft))}
        rows={groups.unknown}
        shown={MISSING_SHOWN}
        showCountry={showCountry}
      />
      <DraftKeywordList
        title={t("draftPanelRetained")}
        rows={groups.kept}
        shown={0}
        showCountry={showCountry}
      />
      <WastedWords result={result} />
    </>
  );
}

function Note({ children }: { children: string }) {
  return <p className="px-2 text-dense text-muted-foreground">{children}</p>;
}

function overflowNote({ field, limit, over }: CoveragePreviewOverflow): string {
  const characters = over === 1 ? "character" : "characters";
  return `The ${METADATA_FIELD_LABELS[field].toLowerCase()} is ${formatNumber(over)} ${characters} over what a draft can be checked at (${formatNumber(limit)}). Shorten it to see what it covers.`;
}

function PanelState({
  preview,
  result,
}: {
  preview: CoveragePreview;
  result: CoveragePreviewResult | undefined;
}) {
  const t = useTranslations("metadata");
  if (!preview.requested) {
    return <Note>{t("draftPanelChange")}</Note>;
  }
  if (preview.overflow) return <Note>{overflowNote(preview.overflow)}</Note>;
  if (result) return <PreviewBody result={result} />;
  if (preview.query.isError) {
    return (
      <div className="px-2">
        <InlineQueryError message={t("draftPanelError")} read={preview.query} />
      </div>
    );
  }
  return <Note>{t("draftPanelReading")}</Note>;
}

export function DraftCoveragePanel({ preview }: { preview: CoveragePreview }) {
  const t = useTranslations("metadata");
  const headingId = useId();
  const { query, requested, settling } = preview;
  const result =
    requested && !preview.overflow && !query.isError ? query.data : undefined;
  const busy = requested && (settling || query.isFetching);
  const locale = useLocale();
  const footer =
    result && result.markets.length > 0
      ? t("draftPanelMarkets", {
          markets: formatList(
            result.markets.map((market) =>
              formatCountryForLocale(market, locale),
            ),
            locale,
          ),
        })
      : null;

  return (
    <section
      id={DRAFT_COVERAGE_ID}
      tabIndex={-1}
      aria-labelledby={headingId}
      className="min-w-0 scroll-mt-28 outline-none"
    >
      <Card>
        <CardHeader className={PANEL_HEADER}>
          <CardTitle asChild>
            <h2 id={headingId}>{t("draftPanelTitle")}</h2>
          </CardTitle>
          <CardAction>
            <CoverageTip />
          </CardAction>
        </CardHeader>
        <CardContent
          aria-busy={busy || undefined}
          className="flex flex-col gap-3 px-2"
        >
          <PanelState preview={preview} result={result} />
        </CardContent>
        {footer ? (
          <CardFooter>
            <span>{footer}</span>
          </CardFooter>
        ) : null}
      </Card>
    </section>
  );
}
