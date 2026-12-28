"use client";

import {
  FileText,
  GripVertical,
  MoreHorizontal,
  Pencil,
  X,
} from "lucide-react";
import { useTranslations } from "next-intl";
import type { ReportingFilters, StudioReport } from "@asobeast/shared";
import { Button } from "@/components/ui/button";
import {
  DropdownMenu,
  DropdownMenuContent,
  DropdownMenuItem,
  DropdownMenuTrigger,
} from "@/components/ui/dropdown-menu";
import { cn } from "@/lib/utils";
import { MetricInfo, ReportView } from "./ReportView";
import { reportLabel } from "./report-labels";
import type { EditableWidget } from "./widget-layout";

function noteInline(line: string) {
  return line.split(/(\*\*[^*]+\*\*|`[^`]+`)/g).map((part, index) =>
    part.startsWith("**") && part.endsWith("**") ? (
      <strong key={index}>{part.slice(2, -2)}</strong>
    ) : part.startsWith("`") && part.endsWith("`") ? (
      <code className="rounded bg-muted px-1" key={index}>
        {part.slice(1, -1)}
      </code>
    ) : (
      <span key={index}>{part}</span>
    ),
  );
}

function NoteText({ text }: { text: string }) {
  return (
    <div
      dir="auto"
      className="space-y-1 text-label text-muted-foreground wrap-anywhere"
    >
      {text.split(/\r?\n/).map((line, index) => {
        if (/^#{1,6}\s/.test(line))
          return (
            <p key={index} className="font-semibold text-foreground">
              {noteInline(line.replace(/^#{1,6}\s/, ""))}
            </p>
          );
        if (/^[-*]\s/.test(line))
          return (
            <p key={index} className="ms-2 list-item list-inside list-disc">
              {noteInline(line.slice(2))}
            </p>
          );
        return (
          <p key={index} className="min-h-2">
            {noteInline(line)}
          </p>
        );
      })}
    </div>
  );
}

export function DashboardWidget({
  dashboardId,
  widget,
  report,
  filters,
  editing,
  enabled,
  remove,
  resize,
  move,
  edit,
  openReport,
}: {
  dashboardId: string;
  widget: EditableWidget;
  report?: StudioReport;
  filters: ReportingFilters;
  editing: boolean;
  enabled: boolean;
  remove: () => void;
  resize: (width: number) => void;
  move: (direction: -1 | 1) => void;
  edit: () => void;
  openReport: () => void;
}) {
  const t = useTranslations("reporting");
  const title =
    widget.titleOverride || (report ? reportLabel(report, t) : t("note"));
  const kpi = report?.chartType === "kpi";
  return (
    <article
      className={cn(
        "flex h-full min-w-0 flex-col overflow-hidden rounded-lg border border-border bg-card",
        editing && "border-dashed",
      )}
    >
      <div
        className={cn(
          "studio-grid-handle flex min-h-9 min-w-0 shrink-0 items-center gap-1 px-3 pt-1",
          !kpi && "border-b py-1",
        )}
      >
        {editing && (
          <GripVertical
            className="size-4 shrink-0 text-muted-foreground"
            aria-hidden
          />
        )}
        {!report && (
          <FileText
            className="size-3.5 shrink-0 text-muted-foreground"
            aria-hidden
          />
        )}
        <h3
          title={title}
          className={cn(
            "min-w-0 flex-1 truncate",
            kpi
              ? "text-label font-medium text-muted-foreground"
              : "text-label font-semibold",
          )}
        >
          <span>{title}</span>
        </h3>
        {report && !editing && kpi && report.config.metrics.length === 1 && (
          <MetricInfo metric={report.config.metrics[0]} />
        )}
        {editing ? (
          <>
            <DropdownMenu>
              <DropdownMenuTrigger asChild>
                <Button
                  variant="ghost"
                  size="icon-xs"
                  aria-label={t("widgetMenu")}
                >
                  <MoreHorizontal aria-hidden />
                </Button>
              </DropdownMenuTrigger>
              <DropdownMenuContent align="end">
                <DropdownMenuItem onSelect={() => resize(4)}>
                  <span>{t("widthThird")}</span>
                </DropdownMenuItem>
                <DropdownMenuItem onSelect={() => resize(6)}>
                  <span>{t("widthHalf")}</span>
                </DropdownMenuItem>
                <DropdownMenuItem onSelect={() => resize(12)}>
                  <span>{t("widthFull")}</span>
                </DropdownMenuItem>
                <DropdownMenuItem onSelect={() => move(-1)}>
                  <span>{t("moveEarlier")}</span>
                </DropdownMenuItem>
                <DropdownMenuItem onSelect={() => move(1)}>
                  <span>{t("moveLater")}</span>
                </DropdownMenuItem>
                <DropdownMenuItem onSelect={edit}>
                  <span>{t(report ? "renameWidget" : "editNote")}</span>
                </DropdownMenuItem>
              </DropdownMenuContent>
            </DropdownMenu>
            <Button
              variant="ghost"
              size="icon-xs"
              aria-label={t("removeWidget")}
              onClick={remove}
            >
              <X aria-hidden />
            </Button>
          </>
        ) : (
          report &&
          !kpi && (
            <Button
              variant="ghost"
              size="icon-xs"
              aria-label={t("openReport")}
              onClick={openReport}
            >
              <Pencil aria-hidden />
            </Button>
          )
        )}
      </div>
      <div
        className={cn(
          "min-h-0 flex-1 overflow-auto px-3",
          kpi ? "pb-2" : "py-2.5",
        )}
      >
        {report ? (
          <ReportView
            request={{ reportId: report.id, dashboardId, filters }}
            revision={report.updatedAt}
            config={report.config}
            chart={report.chartType}
            tableId={widget.key}
            title={title}
            compact={kpi}
            enabled={enabled}
          />
        ) : widget.noteContent ? (
          <NoteText text={widget.noteContent} />
        ) : (
          <span className="text-label text-muted-foreground">
            {t("noteEmpty")}
          </span>
        )}
      </div>
    </article>
  );
}
