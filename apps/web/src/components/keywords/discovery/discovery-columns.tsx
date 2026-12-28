"use client";

import { useTranslations } from "next-intl";
import { createColumnHelper } from "@tanstack/react-table";
import {
  listsNoApps,
  type KeywordDiscoveryItem,
  type Store,
} from "@asobeast/shared";
import { SortableHeader } from "@/components/data-table/SortableHeader";
import { Checkbox } from "@/components/ui/checkbox";
import { GradedNumber } from "@/components/ui/graded";
import { InfoTip } from "@/components/ui/info-tip";
import { grade, type GradeMetric } from "@/lib/grade";
import { discoverySourceLabel } from "@/lib/keyword-discoveries";
import { nullsLast } from "@/lib/table/sorting";
import { SORTABLE } from "../keyword-column-helper";
import type { KeywordTableFeatures } from "../keyword-table-features";
import { positionChipClass } from "../PositionReadout";
import { ScoreReadout } from "../score-cells";
import { DiscoveryRowActions } from "./discovery-row-actions";
import { rankText, shownDifficulty, shownScore } from "./discovery-rows";

const DISCOVERY_GUIDE =
  "https://docs.asobeast.com/guides/keyword-discovery#how-the-rank-is-found";

export const SELECT_ALL_DISCOVERIES = "Select all discovered keywords";

const columnHelper = createColumnHelper<
  KeywordTableFeatures,
  KeywordDiscoveryItem
>();

function selectAllState(table: {
  getIsAllRowsSelected: () => boolean;
  getIsSomeRowsSelected: () => boolean;
}): boolean | "indeterminate" {
  if (table.getIsAllRowsSelected()) return true;
  return table.getIsSomeRowsSelected() ? "indeterminate" : false;
}

function Missing({ label }: { label: string }) {
  return (
    <span className="text-muted-foreground">
      <span aria-hidden>—</span>
      <span className="sr-only">{label}</span>
    </span>
  );
}

function ScoreValue({
  value,
  label,
  metric,
  emphasize,
}: {
  value: number | null;
  label: string;
  metric: GradeMetric;
  emphasize?: boolean;
}) {
  const translateCopy = useTranslations("storeAnalysis.discoveryColumnsCopy");
  return value === null ? (
    <Missing
      label={translateCopy("unavailableScore", { metric: label.toLowerCase() })}
    />
  ) : (
    <ScoreReadout
      value={value}
      label={label}
      metric={metric}
      emphasize={emphasize}
    />
  );
}

function NarrowOpportunity({ value }: { value: number | null }) {
  const translateCopy = useTranslations("storeAnalysis.discoveryColumnsCopy");
  if (value === null) return null;
  return (
    <span className="flex basis-full items-center gap-1.5 text-caption sm:hidden">
      <span aria-hidden className="text-muted-foreground">
        {translateCopy("opportunity")}
      </span>
      <GradedNumber
        value={`${value}`}
        grade={grade("opportunity", value)}
        label={translateCopy("opportunity")}
      />
    </span>
  );
}

function PositionValue({ item }: { item: KeywordDiscoveryItem }) {
  const translateCopy = useTranslations("storeAnalysis.discoveryColumnsCopy");
  const t = useTranslations("keywords");
  const text = rankText(item);
  if (text === null) {
    return (
      <span title={t("discoveryUncheckedHint")}>
        <Missing label={t("discoveryUnchecked")} />
      </span>
    );
  }
  if (item.position === null) {
    const noApps = listsNoApps(item.resultCount);
    return (
      <span
        className="numeric text-muted-foreground"
        title={noApps ? t("discoveryNoAppsHint") : undefined}
      >
        <span aria-hidden>{noApps ? t("discoveryNoApps") : text}</span>
        <span className="sr-only">
          {noApps
            ? t("discoveryNoAppsLabel")
            : t("discoveryRankBound", { depth: String(item.depth) })}
        </span>
      </span>
    );
  }
  const tier = grade("position", item.position);
  return (
    <GradedNumber
      value={text}
      grade={tier}
      label={translateCopy("position")}
      marker={false}
      className={positionChipClass(tier)}
    />
  );
}

function MetricTip({ label, summary }: { label: string; summary: string }) {
  const translateCopy = useTranslations("storeAnalysis.discoveryColumnsCopy");
  return (
    <InfoTip
      label={translateCopy("aboutMetric", { metric: label.toLowerCase() })}
      title={label}
      summary={summary}
    >
      <a
        href={DISCOVERY_GUIDE}
        target="_blank"
        rel="noreferrer"
        className="font-medium text-foreground link-underline"
      >
        {translateCopy("readAboutKeywordDiscovery")}
      </a>
    </InfoTip>
  );
}

function DiscoveryHeader({
  column,
  label,
}: Omit<React.ComponentProps<typeof SortableHeader>, "label"> & {
  label: "keyword" | "source";
}) {
  const translate = useTranslations("storeAnalysis.discoveryColumnsCopy");
  return <SortableHeader column={column} label={translate(label)} />;
}

function DiscoveryLabel({ label }: { label: "recommended" | "actions" }) {
  const translate = useTranslations("storeAnalysis.discoveryColumnsCopy");
  return <span>{translate(label)}</span>;
}

function DiscoveryPositionHeader({
  column,
}: Pick<React.ComponentProps<typeof SortableHeader>, "column">) {
  const translate = useTranslations("storeAnalysis.discoveryColumnsCopy");
  return (
    <span className="inline-flex items-center gap-1">
      <SortableHeader column={column} label={translate("position")} />
      <MetricTip
        label={translate("position")}
        summary={translate("positionHelp")}
      />
    </span>
  );
}

function DiscoveryCheckbox({
  row,
}: {
  row: {
    original: KeywordDiscoveryItem;
    getIsSelected: () => boolean;
    toggleSelected: (selected: boolean) => void;
  };
}) {
  const translate = useTranslations("storeAnalysis.discoveryColumnsCopy");
  return (
    <Checkbox
      data-discovery-select
      checked={row.getIsSelected()}
      onCheckedChange={(value) => row.toggleSelected(!!value)}
      aria-label={translate("selectKeyword", { keyword: row.original.text })}
    />
  );
}

const selectColumn = columnHelper.display({
  id: "select",
  enableHiding: false,
  header: ({ table }) => (
    <Checkbox
      checked={selectAllState(table)}
      onCheckedChange={(value) => table.toggleAllRowsSelected(!!value)}
      aria-label={SELECT_ALL_DISCOVERIES}
    />
  ),
  cell: ({ row }) => <DiscoveryCheckbox row={row} />,
});

const keywordColumn = columnHelper.accessor("text", {
  id: "keyword",
  sortFn: "text",
  sortDescFirst: false,
  header: ({ column }) => <DiscoveryHeader column={column} label="keyword" />,
  cell: ({ row }) => (
    <span className="flex min-w-28 flex-wrap items-center gap-x-2 leading-tight">
      <span className="font-medium wrap-anywhere">{row.original.text}</span>
      {row.original.recommended ? (
        <span className="text-label text-muted-foreground max-sm:hidden">
          <DiscoveryLabel label="recommended" />
        </span>
      ) : null}
      <NarrowOpportunity value={shownScore(row.original.opportunity)} />
    </span>
  ),
});

const sourceColumn = (store: Store) =>
  columnHelper.accessor((row) => discoverySourceLabel(row.source, store), {
    id: "source",
    meta: { wideOnly: true },
    sortFn: "text",
    sortDescFirst: false,
    header: ({ column }) => <DiscoveryHeader column={column} label="source" />,
    cell: ({ getValue }) => (
      <span className="text-muted-foreground">{getValue()}</span>
    ),
  });

const positionColumn = columnHelper.accessor((row) => nullsLast(row.position), {
  id: "position",
  ...SORTABLE,
  sortDescFirst: false,
  header: ({ column }) => <DiscoveryPositionHeader column={column} />,
  cell: ({ row }) => <PositionValue item={row.original} />,
});

const scoreColumn = ({
  id,
  label,
  metric,
  value,
  summary,
  emphasize,
}: {
  id: string;
  label: string;
  metric: GradeMetric;
  value: (item: KeywordDiscoveryItem) => number | null;
  summary?: string;
  emphasize?: boolean;
}) =>
  columnHelper.accessor((row) => nullsLast(value(row)), {
    id,
    meta: { numeric: true, wideOnly: true },
    ...SORTABLE,
    sortDescFirst: true,
    header: ({ column }) => (
      <span className="inline-flex items-center gap-1">
        <SortableHeader column={column} label={label} />
        {summary ? <MetricTip label={label} summary={summary} /> : null}
      </span>
    ),
    cell: ({ row }) => (
      <ScoreValue
        value={value(row.original)}
        label={label}
        metric={metric}
        emphasize={emphasize}
      />
    ),
  });

const scoreColumns = [
  scoreColumn({
    id: "opportunity",
    label: "Opportunity",
    metric: "opportunity",
    value: (item) => shownScore(item.opportunity),
    summary:
      "Popularity weighed against difficulty. It needs both scores, which a keyword gets once it is tracked.",
    emphasize: true,
  }),
  scoreColumn({
    id: "popularity",
    label: "Popularity",
    metric: "popularity",
    value: (item) => shownScore(item.volume),
  }),
  scoreColumn({
    id: "difficulty",
    label: "Difficulty",
    metric: "difficulty",
    value: shownDifficulty,
  }),
  scoreColumn({
    id: "relevance",
    label: "Relevance",
    metric: "relevance",
    value: (item) => shownScore(item.relevance),
    summary:
      "How relevant the phrase is to your listing, from where it was found and how many of its words your listing holds.",
  }),
];

const actionsColumn = columnHelper.display({
  id: "actions",
  enableHiding: false,
  meta: { label: "Actions" },
  header: () => (
    <span className="sr-only">
      <DiscoveryLabel label="actions" />
    </span>
  ),
  cell: ({ row }) => <DiscoveryRowActions item={row.original} />,
});

export const discoveryColumns = (store: Store) =>
  columnHelper.columns([
    selectColumn,
    keywordColumn,
    sourceColumn(store),
    positionColumn,
    ...scoreColumns,
    actionsColumn,
  ]);
