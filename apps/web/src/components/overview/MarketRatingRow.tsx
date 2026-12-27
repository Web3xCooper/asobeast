import { useLocale, useTranslations } from "next-intl";
import { LocalTime } from "@/components/layout/LocalTime";
import { GradedNumber } from "@/components/ui/graded";
import { TableCell, TableRow } from "@/components/ui/table";
import {
  formatCountryForLocale,
  formatNumber,
  formatRating,
} from "@/lib/format";
import { grade } from "@/lib/grade";
import type { MarketRatingRow as Row } from "@/lib/ratings-by-market";

function Dash({ label }: { label: string }) {
  return (
    <span className="text-muted-foreground">
      <span aria-hidden>—</span>
      <span className="sr-only">{label}</span>
    </span>
  );
}

function Average({ row, name }: { row: Row; name: string }) {
  const t = useTranslations("appManagement.overview");
  if (row.state === "uncaptured") return <Dash label={t("notCaptured")} />;
  if (row.ratingAvg === null) return <Dash label={t("noRating")} />;
  return (
    <GradedNumber
      value={formatRating(row.ratingAvg)}
      grade={grade("rating", row.ratingAvg)}
      label={t("ratingIn", { market: name })}
    />
  );
}

function RatingCount({ row }: { row: Row }) {
  const t = useTranslations("appManagement.overview");
  const locale = useLocale();
  if (row.state === "uncaptured") return <Dash label={t("notCaptured")} />;
  if (row.ratingCount === null) return <Dash label={t("noRating")} />;
  return (
    <span className="numeric">{formatNumber(row.ratingCount, locale)}</span>
  );
}

export function MarketRatingRow({
  row,
  selected,
}: {
  row: Row;
  selected: boolean;
}) {
  const t = useTranslations("appManagement.overview");
  const locale = useLocale();
  const name = formatCountryForLocale(row.country, locale);
  return (
    <TableRow
      data-state={selected ? "selected" : undefined}
      aria-current={selected ? "true" : undefined}
    >
      <TableCell>
        <span className="flex flex-wrap items-center gap-x-2">
          <span className="numeric text-muted-foreground">
            {row.country.toUpperCase()}
          </span>
          <span className="font-medium">{name}</span>
          {row.home ? (
            <span className="text-label text-muted-foreground">
              {t("home")}
            </span>
          ) : null}
          {selected ? (
            <span className="text-label text-muted-foreground">
              {t("selected")}
            </span>
          ) : null}
        </span>
      </TableCell>
      <TableCell className="text-right">
        <Average row={row} name={name} />
      </TableCell>
      <TableCell className="text-right">
        <RatingCount row={row} />
      </TableCell>
      <TableCell className="text-right max-sm:hidden">
        {row.capturedAt === null ? (
          <span className="text-muted-foreground">{t("notCaptured")}</span>
        ) : (
          <LocalTime value={row.capturedAt} form="date" />
        )}
      </TableCell>
    </TableRow>
  );
}
