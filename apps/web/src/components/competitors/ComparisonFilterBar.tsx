"use client";

import { useLocale, useTranslations } from "next-intl";
import type { ComponentProps } from "react";
import type { inferParserType, SetValues } from "nuqs";
import { ColumnMenu } from "@/components/data-table/ColumnMenu";
import { FilterChips } from "@/components/data-table/FilterChips";
import { RowCount } from "@/components/data-table/RowCount";
import { SearchInput } from "@/components/data-table/SearchInput";
import { SelectFilter } from "@/components/data-table/SelectFilter";
import { ExportCsvButton } from "@/components/ExportCsvButton";
import { formatCountryForLocale } from "@/lib/format";
import { VERSUS_FILTERS, type matrixFilterParsers } from "@/lib/search-params";
import { ALL_MARKETS } from "./comparison-markets";

type MatrixFilters = inferParserType<typeof matrixFilterParsers>;

const resultKeys = {
  all: "resultAll",
  winning: "resultWinning",
  losing: "resultLosing",
  tied: "resultTied",
} as const;

export function ComparisonFilterBar({
  filters,
  setFilters,
  markets,
  shown,
  total,
  columns,
  onExport,
}: {
  filters: MatrixFilters;
  setFilters: SetValues<typeof matrixFilterParsers>;
  markets: readonly string[];
  shown: number;
  total: number;
  columns: ComponentProps<typeof ColumnMenu>["columns"];
  onExport: () => void;
}) {
  const translate = useTranslations("storeAnalysis.competitors");
  const locale = useLocale();
  const multiMarket = markets.length > 1;
  const chips = [
    filters.q
      ? {
          key: "q",
          label: translate("searchChip", { query: filters.q }),
          onRemove: () => void setFilters({ q: null }),
        }
      : null,
    filters.vs !== "all"
      ? {
          key: "vs",
          label: translate("resultChip", {
            result: translate(resultKeys[filters.vs]),
          }),
          onRemove: () => void setFilters({ vs: null }),
        }
      : null,
    multiMarket && filters.country
      ? {
          key: "country",
          label: translate("marketChip", {
            market: formatCountryForLocale(filters.country, locale),
          }),
          onRemove: () => void setFilters({ country: null }),
        }
      : null,
  ].filter((chip) => chip !== null);

  return (
    <div className="flex flex-col gap-2">
      <div className="flex flex-wrap items-center gap-2">
        <SearchInput
          label={translate("searchKeywords")}
          value={filters.q}
          onSearch={(q, options) => void setFilters({ q }, options)}
        />
        <SelectFilter
          title={translate("resultFilter")}
          accessibilityLabel={translate("resultFilterName")}
          value={filters.vs}
          options={VERSUS_FILTERS.map((value) => ({
            value,
            label: translate(resultKeys[value]),
          }))}
          onChange={(vs) => void setFilters({ vs })}
        />
        {multiMarket ? (
          <SelectFilter
            title={translate("marketFilter")}
            accessibilityLabel={translate("marketFilterName")}
            value={filters.country || ALL_MARKETS}
            options={[
              { value: ALL_MARKETS, label: translate("marketAll") },
              ...markets.map((value) => ({
                value,
                label: formatCountryForLocale(value, locale),
              })),
            ]}
            onChange={(country) =>
              void setFilters({
                country: country === ALL_MARKETS ? null : country,
              })
            }
          />
        ) : null}
        <RowCount shown={shown} total={total} noun="keyword" />
        <div className="ml-auto flex items-center gap-2">
          <ColumnMenu columns={columns} />
          <ExportCsvButton
            subject={translate("matrixExportSubject")}
            disabled={shown === 0}
            onClick={onExport}
          />
        </div>
      </div>
      <FilterChips chips={chips} onClearAll={() => void setFilters(null)} />
    </div>
  );
}
