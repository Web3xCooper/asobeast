"use client";

import { useRef, useState } from "react";
import { MoreHorizontal, Plus, Search } from "lucide-react";
import { useTranslations } from "next-intl";
import { useQueryState } from "nuqs";
import type { StudioDashboard, StudioReport } from "@asobeast/shared";
import { LocalTime } from "@/components/layout/LocalTime";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import {
  DropdownMenu,
  DropdownMenuContent,
  DropdownMenuItem,
  DropdownMenuTrigger,
} from "@/components/ui/dropdown-menu";
import { Input } from "@/components/ui/input";
import { reportingApi } from "@/lib/api/reporting";
import { reportingSearchParsers } from "@/lib/search-params";
import { ReportBadges } from "./ReportBadges";
import { DeleteStudioDialog, PlaceReportDialog } from "./StudioDialogs";
import { chartLabels, reportLabel } from "./report-labels";
import { useStudioSave } from "./use-studio-save";

export function ReportsView({
  reports,
  dashboards,
  openReport,
}: {
  reports: StudioReport[];
  dashboards: StudioDashboard[];
  openReport: (id: string) => void;
}) {
  const t = useTranslations("reporting");
  const [query, setQuery] = useQueryState("q", reportingSearchParsers.q);
  const [dialog, setDialog] = useState<{
    mode: "place" | "delete";
    report: StudioReport;
  }>();
  const newButton = useRef<HTMLButtonElement>(null);
  const opener = useRef<HTMLElement>(null);
  const save = useStudioSave<StudioReport>();
  const found = reports.filter((report) =>
    `${reportLabel(report, t)} ${report.description ?? ""}`
      .toLowerCase()
      .includes((query ?? "").trim().toLowerCase()),
  );
  const close = () => setDialog(undefined);
  return (
    <div className="space-y-3">
      <div className="flex flex-wrap items-center justify-between gap-2">
        <div className="relative w-full max-w-sm">
          <Search
            className="pointer-events-none absolute start-2 top-1/2 size-4 -translate-y-1/2 text-muted-foreground"
            aria-hidden
          />
          <Input
            aria-label={t("searchReports")}
            placeholder={t("searchReports")}
            value={query ?? ""}
            onChange={(event) => void setQuery(event.target.value || null)}
            className="ps-8"
          />
        </div>
        <Button ref={newButton} onClick={() => openReport("new")}>
          <Plus aria-hidden />
          {t("newReport")}
        </Button>
      </div>
      {found.length === 0 && (
        <p className="py-12 text-center text-label text-muted-foreground">
          <span>{t(reports.length ? "noLibraryMatches" : "emptyReports")}</span>
        </p>
      )}
      <ul className="grid gap-3 @3xl/studio:grid-cols-2 @6xl/studio:grid-cols-3">
        {found.map((report) => {
          const label = reportLabel(report, t);
          return (
            <li
              key={report.id}
              className="flex min-w-0 flex-col gap-2 rounded-lg border bg-card p-3.5"
            >
              <div className="flex items-start justify-between gap-2">
                <button
                  type="button"
                  className="min-w-0 wrap-anywhere text-start text-label font-semibold hover:underline"
                  onClick={() => openReport(report.id)}
                >
                  <span>{label}</span>
                </button>
                <DropdownMenu>
                  <DropdownMenuTrigger asChild>
                    <Button
                      variant="ghost"
                      size="icon-sm"
                      aria-label={t("reportActions", { report: label })}
                      onFocus={(event) => {
                        opener.current = event.currentTarget;
                      }}
                    >
                      <MoreHorizontal aria-hidden />
                    </Button>
                  </DropdownMenuTrigger>
                  <DropdownMenuContent align="end">
                    <DropdownMenuItem onSelect={() => openReport(report.id)}>
                      {t("openReport")}
                    </DropdownMenuItem>
                    <DropdownMenuItem
                      onSelect={() => setDialog({ mode: "place", report })}
                    >
                      {t("addToDashboardTitle")}
                    </DropdownMenuItem>
                    <DropdownMenuItem
                      disabled={save.isPending}
                      onSelect={() =>
                        save.mutate(
                          () =>
                            reportingApi.duplicateReport(
                              report.id,
                              t("duplicateName", { name: label }).slice(0, 120),
                            ),
                          { onSuccess: (copy) => openReport(copy.id) },
                        )
                      }
                    >
                      {t("duplicateReport")}
                    </DropdownMenuItem>
                    <DropdownMenuItem
                      variant="destructive"
                      onSelect={() => setDialog({ mode: "delete", report })}
                    >
                      {t("deleteReport")}
                    </DropdownMenuItem>
                  </DropdownMenuContent>
                </DropdownMenu>
              </div>
              {report.description && (
                <p className="wrap-anywhere text-label text-muted-foreground">
                  <span>{report.description}</span>
                </p>
              )}
              <div className="flex flex-wrap gap-1.5">
                <Badge variant="secondary">
                  {t(chartLabels[report.chartType])}
                </Badge>
                <ReportBadges config={report.config} />
              </div>
              <div className="mt-auto flex flex-wrap justify-between gap-2 pt-2 text-label text-muted-foreground">
                <span>{t("usedBy", { count: String(report.dashboards) })}</span>
                <LocalTime value={report.updatedAt} form="date" />
              </div>
            </li>
          );
        })}
      </ul>
      {dialog?.mode === "place" && (
        <PlaceReportDialog
          report={dialog.report}
          dashboards={dashboards}
          close={close}
          returnFocus={() => opener.current}
        />
      )}
      {dialog?.mode === "delete" && (
        <DeleteStudioDialog
          isDashboard={false}
          count={dialog.report.dashboards}
          close={close}
          remove={() => reportingApi.deleteReport(dialog.report.id)}
          onRemoved={close}
          returnFocus={() =>
            opener.current?.isConnected ? opener.current : newButton.current
          }
        />
      )}
    </div>
  );
}
