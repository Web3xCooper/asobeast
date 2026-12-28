"use client";

import { useState } from "react";
import { GripVertical, Plus, Search, X } from "lucide-react";
import { useTranslations } from "next-intl";
import type { StudioReport } from "@asobeast/shared";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { ReportBadges } from "./ReportBadges";
import { chartLabels, reportLabel } from "./report-labels";
import { REPORT_DRAG_TYPE } from "./widget-layout";

export function ReportLibraryDrawer({
  reports,
  placed,
  full,
  add,
  close,
  create,
}: {
  reports: StudioReport[];
  placed: Set<string>;
  full: boolean;
  add: (report: StudioReport) => void;
  close: () => void;
  create: () => void;
}) {
  const t = useTranslations("reporting");
  const [search, setSearch] = useState("");
  const filtered = reports.filter((report) =>
    `${reportLabel(report, t)} ${report.description ?? ""}`
      .toLowerCase()
      .includes(search.trim().toLowerCase()),
  );
  return (
    <aside
      aria-label={t("reportLibrary")}
      className="w-full min-w-0 rounded-lg border bg-card @5xl/studio:sticky @5xl/studio:top-24 @5xl/studio:w-72 @5xl/studio:shrink-0"
    >
      <div className="flex items-center justify-between border-b px-3 py-2">
        <h3 className="text-label font-semibold">
          <span>{t("reportLibrary")}</span>
        </h3>
        <Button
          variant="ghost"
          size="icon-sm"
          aria-label={t("closeLibrary")}
          onClick={close}
        >
          <X aria-hidden />
        </Button>
      </div>
      <div className="space-y-3 p-3">
        <div className="relative">
          <Search
            aria-hidden
            className="pointer-events-none absolute start-2.5 top-2.5 size-4 text-muted-foreground"
          />
          <Input
            aria-label={t("searchReports")}
            placeholder={t("searchReports")}
            value={search}
            className="ps-8"
            onChange={(event) => setSearch(event.target.value)}
          />
        </div>
        <div
          className="max-h-[min(56vh,34rem)] space-y-2 overflow-y-auto"
          role="list"
        >
          {filtered.map((report) => {
            const already = placed.has(report.id);
            return (
              <div
                key={report.id}
                role="listitem"
                className="space-y-2 rounded-md border bg-background p-2.5"
                draggable={!already && !full}
                onDragStart={(event) => {
                  if (already || full) return;
                  event.dataTransfer.setData(REPORT_DRAG_TYPE, report.id);
                  event.dataTransfer.setData("text/plain", report.id);
                  event.dataTransfer.effectAllowed = "copy";
                }}
              >
                <div className="flex items-center gap-1.5">
                  <GripVertical
                    aria-hidden
                    className="size-4 shrink-0 text-muted-foreground"
                  />
                  <span className="wrap-anywhere text-label font-medium">
                    {reportLabel(report, t)}
                  </span>
                </div>
                <ReportBadges config={report.config} />
                <div className="flex flex-wrap items-center justify-between gap-1">
                  <span className="text-label text-muted-foreground">
                    {t(chartLabels[report.chartType])}
                  </span>
                  <Button
                    variant="outline"
                    size="sm"
                    aria-disabled={already || full}
                    onClick={() => {
                      if (!already && !full) add(report);
                    }}
                  >
                    {!already && !full && <Plus aria-hidden />}
                    {t(
                      already
                        ? "alreadyPlaced"
                        : full
                          ? "dashboardFull"
                          : "add",
                    )}
                  </Button>
                </div>
              </div>
            );
          })}
          {!filtered.length && (
            <p className="py-4 text-center text-label text-muted-foreground">
              <span>{t("noLibraryMatches")}</span>
            </p>
          )}
        </div>
        <Button variant="outline" className="w-full" onClick={create}>
          <Plus aria-hidden />
          {t("newReport")}
        </Button>
      </div>
    </aside>
  );
}
