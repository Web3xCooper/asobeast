"use client";

import { useRef, useState } from "react";
import { ArrowLeft, LayoutDashboard, Save } from "lucide-react";
import { useTranslations } from "next-intl";
import { toast } from "sonner";
import type {
  ReportInput,
  ReportingCatalog,
  StudioDashboard,
  StudioReport,
} from "@asobeast/shared";
import { Button } from "@/components/ui/button";
import { reportingApi } from "@/lib/api/reporting";
import { useDebouncedValue } from "@/lib/use-debounced-value";
import { ReportBadges } from "./ReportBadges";
import { ReportConfiguration } from "./ReportConfiguration";
import { ReportView } from "./ReportView";
import { PlaceReportDialog } from "./StudioDialogs";
import { DEFAULT_REPORT_CONFIG } from "./report-builder-config";
import { reportLabel } from "./report-labels";
import {
  fixedRange,
  rangeChoice,
  relativeRange,
  type RangeChoice,
} from "./studio-controls";
import { useStudioSave } from "./use-studio-save";

export function ReportBuilder({
  original,
  catalog,
  dashboards,
  back,
  onCreated,
}: {
  original?: StudioReport;
  catalog: ReportingCatalog;
  dashboards: StudioDashboard[];
  back: () => void;
  onCreated: (id: string) => void;
}) {
  const t = useTranslations("reporting");
  const [record, setRecord] = useState(original);
  const [draft, change] = useState<ReportInput>(() =>
    original
      ? {
          name: reportLabel(original, t),
          description: original.description,
          chartType: original.chartType,
          config: original.config,
        }
      : { name: "", chartType: "kpi", config: DEFAULT_REPORT_CONFIG },
  );
  const dates = draft.config.filters.dateRange;
  const [range, setRange] = useState({
    choice:
      rangeChoice(dates) === "report" ? ("30" as const) : rangeChoice(dates),
    from: dates && "from" in dates ? dates.from : "",
    to: dates && "to" in dates ? dates.to : "",
  });
  const [placing, setPlacing] = useState<StudioReport>();
  const save = useStudioSave<StudioReport>();
  const placeButton = useRef<HTMLButtonElement>(null);
  const [config] = useDebouncedValue(draft.config, 400);
  const ready =
    Boolean(draft.name.trim()) &&
    draft.config.metrics.length > 0 &&
    (range.choice !== "custom" || !!fixedRange(range.from, range.to));
  function onRange(choice: RangeChoice, from: string, to: string) {
    setRange({ choice, from, to });
    change({
      ...draft,
      config: {
        ...draft.config,
        filters: {
          ...draft.config.filters,
          dateRange:
            choice === "custom" ? fixedRange(from, to) : relativeRange(choice),
        },
      },
    });
  }
  function submit(thenAdd: boolean) {
    if (!ready || save.isPending) return;
    const name =
      record && draft.name === reportLabel(record, t)
        ? record.name
        : draft.name.trim();
    const input = { ...draft, name };
    save.mutate(
      () =>
        record
          ? reportingApi.updateReport(record.id, input)
          : reportingApi.createReport(input),
      {
        onSuccess: (report) => {
          setRecord(report);
          toast.success(t("reportSaved"));
          if (thenAdd) setPlacing(report);
          else if (!original) onCreated(report.id);
        },
      },
    );
  }
  return (
    <div className="min-w-0 space-y-3">
      <div className="flex flex-wrap items-center justify-between gap-2 border-b pb-3">
        <div className="flex min-w-0 flex-wrap items-center gap-2">
          <Button variant="ghost" onClick={back}>
            <ArrowLeft aria-hidden />
            {t("backToLibrary")}
          </Button>
          <h2 className="wrap-anywhere text-body font-semibold">
            <span>{draft.name.trim() || t("untitledReport")}</span>
          </h2>
        </div>
        <div className="flex flex-wrap gap-2">
          <Button
            ref={placeButton}
            variant="outline"
            aria-disabled={!ready || save.isPending}
            onClick={() => submit(true)}
          >
            <LayoutDashboard aria-hidden />
            {t("addToDashboardTitle")}
          </Button>
          <Button
            aria-disabled={!ready || save.isPending}
            onClick={() => submit(false)}
          >
            <Save aria-hidden />
            {t(save.isPending ? "saving" : "saveReport")}
          </Button>
        </div>
      </div>
      <div className="grid min-w-0 items-start gap-4 @4xl/studio:grid-cols-[minmax(17rem,22rem)_minmax(0,1fr)]">
        <ReportConfiguration
          catalog={catalog}
          draft={draft}
          change={change}
          range={range}
          onRange={onRange}
        />
        <section className="min-w-0 space-y-4 rounded-lg border bg-card p-4 @4xl/studio:sticky @4xl/studio:top-16">
          <div className="flex flex-wrap items-center justify-between gap-2 border-b pb-2">
            <h2 className="text-label font-semibold">
              <span>{t("preview")}</span>
            </h2>
            <ReportBadges config={draft.config} />
          </div>
          <ReportView
            request={{ config }}
            config={config}
            chart={draft.chartType}
            tableId="preview"
            title={draft.name || t("preview")}
            enabled={
              config.metrics.length > 0 &&
              (range.choice !== "custom" || !!fixedRange(range.from, range.to))
            }
          />
        </section>
      </div>
      {placing && (
        <PlaceReportDialog
          report={placing}
          dashboards={dashboards}
          close={() => {
            setPlacing(undefined);
            if (!original) onCreated(placing.id);
          }}
          returnFocus={() => placeButton.current}
        />
      )}
    </div>
  );
}
