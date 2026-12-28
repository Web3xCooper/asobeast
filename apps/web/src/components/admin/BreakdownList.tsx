import { useAdminText } from "@/lib/admin-text";
import Link from "next/link";
import { LIST_HEAD, LIST_ROW } from "@/components/layout/panel-classes";
import { cn } from "@/lib/utils";

export interface BreakdownRow {
  key: string;
  label: string;
  count: number;
  detail?: string;
  share?: number;
  href?: string;
}

const COLUMNS =
  "grid grid-cols-[minmax(0,1fr)_auto_minmax(2.5rem,auto)] gap-3 px-2";

const BAR_MAX = 0.6;

function RowBody({ row }: { row: BreakdownRow }) {
  const { n } = useAdminText();
  return (
    <>
      {row.share !== undefined ? (
        <span
          aria-hidden
          className="absolute inset-y-1 left-0 rounded-md bg-chart-tint"
          style={{
            width: `${Math.max(1, Math.round(row.share * BAR_MAX * 100))}%`,
          }}
        />
      ) : null}
      <span className="relative truncate">{row.label}</span>
      <span className="numeric relative text-right text-muted-foreground">
        {row.detail ?? ""}
      </span>
      <span className="numeric relative text-right font-medium">
        {n(row.count)}
      </span>
    </>
  );
}

export function BreakdownList({
  rows,
  label,
  heads,
}: {
  rows: readonly BreakdownRow[];
  label: string;
  heads?: { label: string; detail?: string; count: string };
}) {
  const { n } = useAdminText();
  return (
    <div className="flex flex-col gap-1">
      {heads ? (
        <div aria-hidden className={cn(COLUMNS, LIST_HEAD)}>
          <span>{heads.label}</span>
          <span className="text-right">{heads.detail ?? ""}</span>
          <span className="text-right">{heads.count}</span>
        </div>
      ) : null}
      <ul aria-label={label} className="flex list-none flex-col p-0">
        {rows.map((row) => (
          <li key={row.key}>
            {row.href ? (
              <Link
                href={row.href}
                aria-label={[row.label, n(row.count), row.detail]
                  .filter(Boolean)
                  .join(", ")}
                className={cn(COLUMNS, LIST_ROW)}
              >
                <RowBody row={row} />
              </Link>
            ) : (
              <div className={cn(COLUMNS, LIST_ROW, "hover:bg-transparent")}>
                <RowBody row={row} />
              </div>
            )}
          </li>
        ))}
      </ul>
    </div>
  );
}
