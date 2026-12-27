"use client";

import { useLocale, useTranslations } from "next-intl";

import { createColumnHelper } from "@tanstack/react-table";
import type { CompetitorDiscoveryItem } from "@asobeast/shared";
import { SortableHeader } from "@/components/data-table/SortableHeader";
import type { DataTableFeatures } from "@/components/data-table/table-features";
import { GradedNumber } from "@/components/ui/graded";
import { AppIcon } from "@/components/AppIcon";
import { positionChipClass } from "@/components/keywords/PositionReadout";
import {
  Popover,
  PopoverContent,
  PopoverTrigger,
} from "@/components/ui/popover";
import { formatNumber, formatRating } from "@/lib/format";
import { grade } from "@/lib/grade";
import { nullsLast } from "@/lib/table/sorting";
import { TrackButton } from "./TrackButton";

const columnHelper = createColumnHelper<
  DataTableFeatures,
  CompetitorDiscoveryItem
>();

const NUMBER_SORT = { sortFn: "basic", sortUndefined: "last" } as const;

export function discoveryColumns(
  appId: string,
  t: ReturnType<typeof useTranslations<"storeAnalysis.competitors">>,
) {
  return columnHelper.columns([
    columnHelper.accessor("title", {
      id: "app",
      sortFn: "text",
      sortDescFirst: false,
      enableHiding: false,
      header: ({ column }) => (
        <SortableHeader column={column} label={t("discoveryApp")} />
      ),
      cell: ({ row }) => (
        <div className="flex min-w-0 items-center gap-3">
          <span aria-hidden className="hidden shrink-0 sm:block">
            <AppIcon src={row.original.iconUrl ?? null} size={24} />
          </span>
          <div className="flex min-w-0 flex-col">
            <bdi className="font-medium wrap-anywhere whitespace-normal">
              {row.original.title}
            </bdi>
            {row.original.developer ? (
              <bdi className="max-w-40 truncate text-tick text-faint-foreground sm:max-w-none">
                {row.original.developer}
              </bdi>
            ) : null}
          </div>
        </div>
      ),
    }),
    columnHelper.accessor("appearances", {
      id: "appearances",
      ...NUMBER_SORT,
      sortDescFirst: true,
      meta: { label: t("discoveryAppearances"), phone: true, numeric: true },
      header: ({ column }) => (
        <SortableHeader column={column} label={t("discoveryAppearances")} />
      ),
      cell: ({ row }) => (
        <span className="numeric">{row.original.appearances}</span>
      ),
    }),
    columnHelper.accessor("keywordCount", {
      id: "keywords",
      ...NUMBER_SORT,
      sortDescFirst: true,
      meta: { label: t("discoveryKeywords"), numeric: true },
      header: ({ column }) => (
        <SortableHeader column={column} label={t("discoveryKeywords")} />
      ),
      cell: ({ row }) => <KeywordsPopover item={row.original} />,
    }),
    columnHelper.accessor("bestPosition", {
      id: "best",
      ...NUMBER_SORT,
      sortDescFirst: false,
      meta: { label: t("discoveryBest"), phone: true, numeric: true },
      header: ({ column }) => (
        <SortableHeader column={column} label={t("discoveryBest")} />
      ),
      cell: ({ row }) => (
        <GradedNumber
          value={String(row.original.bestPosition)}
          grade={grade("position", row.original.bestPosition)}
          label={t("discoveryBestPosition")}
          marker={false}
          className={positionChipClass(
            grade("position", row.original.bestPosition),
          )}
        />
      ),
    }),
    columnHelper.accessor("avgPosition", {
      id: "avg",
      ...NUMBER_SORT,
      sortDescFirst: false,
      meta: { label: t("discoveryAverage"), numeric: true },
      header: ({ column }) => (
        <SortableHeader column={column} label={t("discoveryAverage")} />
      ),
      cell: ({ row }) => (
        <GradedNumber
          value={String(row.original.avgPosition)}
          grade={grade("position", row.original.avgPosition)}
          label={t("discoveryAveragePosition")}
          aligned
        />
      ),
    }),
    columnHelper.accessor((row) => nullsLast(row.ratingAvg), {
      id: "rating",
      ...NUMBER_SORT,
      sortDescFirst: true,
      meta: { label: t("discoveryRating"), phone: true, numeric: true },
      header: ({ column }) => (
        <SortableHeader column={column} label={t("discoveryRating")} />
      ),
      cell: ({ row }) => <RatingCell item={row.original} />,
    }),
    columnHelper.display({
      id: "track",
      enableHiding: false,
      header: () => <span className="sr-only">{t("discoveryTrack")}</span>,
      cell: ({ row }) => (
        <div className="flex justify-end">
          <TrackButton
            id={appId}
            storeAppId={row.original.storeAppId}
            title={row.original.title}
          />
        </div>
      ),
    }),
  ]);
}

function KeywordsPopover({ item }: { item: CompetitorDiscoveryItem }) {
  const t = useTranslations("storeAnalysis.competitors");
  const locale = useLocale();
  const value = formatNumber(item.keywordCount, locale);
  const title = t("discoveryKeywordCount", {
    count: item.keywordCount,
    value,
    app: item.title,
  });
  return (
    <Popover>
      <PopoverTrigger asChild>
        <button
          type="button"
          aria-label={title}
          className="numeric rounded-sm underline decoration-muted-foreground decoration-dotted underline-offset-4 hover:decoration-foreground"
        >
          <span>{value}</span>
        </button>
      </PopoverTrigger>
      <PopoverContent align="end" aria-label={title} className="w-64">
        <p className="text-label text-faint-foreground">{title}</p>
        <ul className="mt-2 flex flex-col gap-1 text-dense">
          {item.keywords.map((keyword) => (
            <li key={keyword} dir="auto" className="wrap-anywhere">
              {keyword}
            </li>
          ))}
        </ul>
      </PopoverContent>
    </Popover>
  );
}

function RatingCell({ item }: { item: CompetitorDiscoveryItem }) {
  const t = useTranslations("storeAnalysis.competitors");
  if (item.ratingAvg === null) {
    return <span className="text-muted-foreground">—</span>;
  }
  return (
    <span className="inline-flex items-center justify-end gap-2 whitespace-nowrap">
      <GradedNumber
        value={formatRating(item.ratingAvg)}
        grade={grade("rating", item.ratingAvg)}
        label={t("discoveryRating")}
        aligned
      />
      {item.ratingCount !== null ? (
        <span className="numeric hidden min-w-12 text-right text-muted-foreground sm:inline">
          {formatNumber(item.ratingCount)}
        </span>
      ) : null}
    </span>
  );
}
