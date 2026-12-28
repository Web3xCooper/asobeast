import { useTranslations } from "next-intl";
import type { AuditCheckStatus, AuditFactorResult } from "@asobeast/shared";
import { PANEL_COUNT, PANEL_HEADER } from "@/components/layout/panel-classes";
import {
  Card,
  CardAction,
  CardContent,
  CardFooter,
  CardHeader,
  CardTitle,
} from "@/components/ui/card";
import { cn } from "@/lib/utils";
import { STATUS_LABEL } from "./audit-copy";
import { CHECK_STATUSES, checkSummary } from "./check-counts";
import { STATUS_ICON, STATUS_TONE } from "./status-icons";

const SEGMENT: Record<AuditCheckStatus, string> = {
  pass: "bg-success",
  warn: "bg-warning",
  fail: "bg-destructive",
  unanswered: "bg-border",
};

export function AuditChecks({ factors }: { factors: AuditFactorResult[] }) {
  const translate = useTranslations("audit");
  const { counts, total, factors: factorCount } = checkSummary(factors);
  if (total === 0) return null;

  return (
    <Card>
      <CardHeader className={PANEL_HEADER}>
        <CardTitle asChild>
          <h2>{translate("checks")}</h2>
        </CardTitle>
        <CardAction className={cn(PANEL_COUNT, "numeric")}>
          {translate("auditChecks.ofPass120", {
            value1: String(counts.pass),
            total: String(total),
          })}
        </CardAction>
      </CardHeader>
      <CardContent className="flex flex-col gap-2">
        <div
          role="img"
          aria-label={translate("checkResultSummary", {
            pass: String(counts.pass),
            warn: String(counts.warn),
            fail: String(counts.fail),
            unanswered: String(counts.unanswered),
          })}
          className="flex h-1.5 gap-0.5"
        >
          {CHECK_STATUSES.filter((status) => counts[status] > 0).map(
            (status) => (
              <span
                key={status}
                className={cn("min-w-1 rounded-xs", SEGMENT[status])}
                style={{ flexGrow: counts[status] }}
              />
            ),
          )}
        </div>
        <ul className="flex list-none flex-col p-0">
          {CHECK_STATUSES.map((status) => {
            const Icon = STATUS_ICON[status];
            return (
              <li
                key={status}
                className="flex h-9 items-center gap-2 text-dense"
              >
                <Icon
                  aria-hidden
                  className={cn("size-4", STATUS_TONE[status])}
                />
                <span>{STATUS_LABEL[status]}</span>
                <span className="numeric ml-auto font-medium">
                  {counts[status]}
                </span>
              </li>
            );
          })}
        </ul>
      </CardContent>
      <CardFooter>
        <span>
          {translate("checksAcrossFactors", {
            total: String(total),
            totalForm: total === 1 ? "one" : "other",
            factors: String(factorCount),
            factorsForm: factorCount === 1 ? "one" : "other",
          })}
        </span>
      </CardFooter>
    </Card>
  );
}
