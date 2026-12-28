"use client";

import { useMemo, useRef, useState } from "react";
import { FilePlus, LayoutGrid, PanelRightOpen, Plus, Save } from "lucide-react";
import { useTranslations } from "next-intl";
import { toast } from "sonner";
import {
  REPORT_WIDGET_LIMIT,
  type ReportingFilters,
  type StudioDashboard,
  type StudioReport,
} from "@asobeast/shared";
import { Button } from "@/components/ui/button";
import { DialogClose, DialogFooter } from "@/components/ui/dialog";
import { Input } from "@/components/ui/input";
import { Textarea } from "@/components/ui/textarea";
import { reportingApi } from "@/lib/api/reporting";
import { DashboardWidget } from "./DashboardWidget";
import { ReportLibraryDrawer } from "./ReportLibraryDrawer";
import { StudioDialog } from "./StudioDialogs";
import { StudioGrid } from "./StudioGrid";
import { useStudioSave } from "./use-studio-save";
import {
  applyGrid,
  GRID_COLUMNS,
  widgetLayout,
  type EditableWidget,
} from "./widget-layout";

function WidgetEditor({
  widget,
  close,
  update,
}: {
  widget: EditableWidget;
  close: () => void;
  update: (title: string, note: string) => void;
}) {
  const t = useTranslations("reporting");
  const [title, setTitle] = useState(widget.titleOverride ?? "");
  const [note, setNote] = useState(widget.noteContent ?? "");
  return (
    <StudioDialog
      title={t(widget.reportId ? "renameWidget" : "editNote")}
      description={t("noteSaved")}
      close={close}
    >
      <form
        className="grid gap-4"
        onSubmit={(event) => {
          event.preventDefault();
          update(title.trim(), note);
        }}
      >
        <label className="grid gap-1 text-label">
          <span>{t("cardTitle")}</span>
          <Input
            value={title}
            maxLength={120}
            onChange={(event) => setTitle(event.target.value)}
          />
        </label>
        {!widget.reportId && (
          <label className="grid gap-1 text-label">
            <span>{t("note")}</span>
            <Textarea
              className="min-h-28"
              placeholder={t("notePlaceholder")}
              value={note}
              maxLength={5000}
              onChange={(event) => setNote(event.target.value)}
            />
          </label>
        )}
        <DialogFooter>
          <DialogClose asChild>
            <Button variant="outline">{t("cancel")}</Button>
          </DialogClose>
          <Button type="submit">{t("save")}</Button>
        </DialogFooter>
      </form>
    </StudioDialog>
  );
}

function moveWidget(
  widgets: EditableWidget[],
  key: string,
  direction: -1 | 1,
): EditableWidget[] {
  const sorted = [...widgets].sort(
    (a, b) => a.layout.y - b.layout.y || a.layout.x - b.layout.x,
  );
  const index = sorted.findIndex((item) => item.key === key);
  const source = sorted[index];
  const neighbour = sorted[index + direction];
  if (!source || !neighbour) return widgets;
  return widgets.map((item) => {
    const from =
      item.key === source.key
        ? neighbour
        : item.key === neighbour.key
          ? source
          : undefined;
    return from
      ? {
          ...item,
          layout: {
            ...item.layout,
            x: Math.min(from.layout.x, GRID_COLUMNS - item.layout.w),
            y: from.layout.y,
          },
        }
      : item;
  });
}

export function DashboardCanvas({
  dashboard,
  reports,
  filters,
  valid,
  editReport,
  editLock,
}: {
  dashboard: StudioDashboard;
  reports: StudioReport[];
  filters: ReportingFilters;
  valid: boolean;
  editReport: (id: string) => void;
  editLock: (editing: boolean) => void;
}) {
  const t = useTranslations("reporting");
  const save = useStudioSave<StudioDashboard>();
  const [drawer, setDrawer] = useState(false);
  const [widgetEditor, setWidgetEditor] = useState<string>();
  const [draft, setDraft] = useState<{
    version: number;
    widgets: EditableWidget[];
  }>();
  const editButton = useRef<HTMLButtonElement>(null);
  const libraryButton = useRef<HTMLButtonElement>(null);
  const stored = useMemo(
    () => dashboard.widgets.map((widget) => ({ ...widget, key: widget.id })),
    [dashboard.widgets],
  );
  const widgets = draft?.widgets ?? stored;
  const byId = useMemo(
    () => new Map(reports.map((report) => [report.id, report])),
    [reports],
  );
  const editing = draft !== undefined;
  const full = widgets.length >= REPORT_WIDGET_LIMIT;
  const editor = widgets.find((widget) => widget.key === widgetEditor);
  const placed = new Set(
    widgets.flatMap(({ reportId }) => (reportId ? [reportId] : [])),
  );
  const update = (fn: (items: EditableWidget[]) => EditableWidget[]) => {
    if (!save.isPending)
      setDraft((current) =>
        current ? { ...current, widgets: fn(current.widgets) } : current,
      );
  };
  const begin = () => {
    setDraft({ version: dashboard.layoutVersion, widgets: stored });
    setDrawer(true);
    editLock(true);
  };
  const finish = () => {
    setDraft(undefined);
    setDrawer(false);
    editLock(false);
    requestAnimationFrame(() => editButton.current?.focus());
  };
  const append = (report?: StudioReport) => {
    if (full) return;
    const key = crypto.randomUUID();
    update((items) =>
      report && items.some(({ reportId }) => reportId === report.id)
        ? items
        : [
            ...items,
            {
              key,
              reportId: report?.id,
              noteContent: report ? undefined : "",
              layout: widgetLayout(items, report?.chartType),
            },
          ],
    );
    if (!report) setWidgetEditor(key);
  };
  function saveLayout() {
    if (!draft || save.isPending) return;
    save.mutate(
      () =>
        reportingApi.saveLayout(dashboard.id, {
          version: draft.version,
          widgets: draft.widgets.map(({ key: _key, ...widget }) => widget),
        }),
      {
        onSuccess: () => {
          toast.success(t("layoutSaved"));
          finish();
        },
      },
    );
  }
  return (
    <>
      <div className="flex flex-wrap items-center justify-between gap-2 rounded-lg border bg-card px-3 py-2">
        <div className="flex items-center gap-2 text-label text-muted-foreground">
          <LayoutGrid aria-hidden className="size-4 shrink-0" />
          <span>{t(editing ? "editHint" : "globalFilters")}</span>
        </div>
        <div className="flex flex-wrap gap-2">
          {editing ? (
            <>
              <Button
                ref={libraryButton}
                variant="outline"
                size="sm"
                aria-expanded={drawer}
                onClick={() => setDrawer(!drawer)}
              >
                <PanelRightOpen aria-hidden />
                {t("reportLibrary")}
              </Button>
              <Button
                variant="outline"
                size="sm"
                aria-disabled={full || save.isPending}
                onClick={() => {
                  if (!save.isPending) append();
                }}
              >
                <FilePlus aria-hidden />
                {t("addNote")}
              </Button>
              <Button
                variant="ghost"
                size="sm"
                aria-disabled={save.isPending}
                onClick={() => {
                  if (!save.isPending) finish();
                }}
              >
                {t("cancelLayout")}
              </Button>
              <Button
                size="sm"
                aria-disabled={save.isPending}
                onClick={saveLayout}
              >
                <Save aria-hidden />
                {t(save.isPending ? "saving" : "saveLayout")}
              </Button>
            </>
          ) : (
            <Button
              ref={editButton}
              variant="outline"
              size="sm"
              onClick={begin}
            >
              {t("editLayout")}
            </Button>
          )}
        </div>
      </div>
      <div className="flex min-w-0 flex-col-reverse items-start gap-4 @5xl/studio:flex-row">
        <div className="w-full min-w-0 flex-1">
          {widgets.length === 0 && (
            <div className="flex min-h-32 flex-col items-center justify-center gap-2 rounded-lg border border-dashed px-4 text-center text-label text-muted-foreground">
              <span>{t("emptyDashboard")}</span>
              <Button
                variant="outline"
                size="sm"
                onClick={() => {
                  if (editing) setDrawer(true);
                  else begin();
                }}
              >
                <Plus aria-hidden />
                {t("addToCanvas")}
              </Button>
            </div>
          )}
          <StudioGrid
            widgets={widgets}
            editing={editing && !save.isPending}
            canDrop={drawer && !full}
            change={(next, cols) =>
              update((items) => applyGrid(items, next, cols))
            }
            drop={(id, item, next, cols) => {
              const report = byId.get(id);
              if (!report || full || placed.has(id)) return;
              const key = crypto.randomUUID();
              update((items) => {
                const layout = widgetLayout(items, report.chartType);
                return [
                  ...applyGrid(items, next, cols),
                  {
                    key,
                    reportId: id,
                    layout: {
                      ...layout,
                      y: item.y,
                      x:
                        cols === GRID_COLUMNS
                          ? Math.min(item.x, GRID_COLUMNS - layout.w)
                          : 0,
                    },
                  },
                ];
              });
            }}
            render={(widget) => (
              <DashboardWidget
                dashboardId={dashboard.id}
                widget={widget}
                report={widget.reportId ? byId.get(widget.reportId) : undefined}
                filters={filters}
                enabled={valid}
                editing={editing}
                remove={() => {
                  libraryButton.current?.focus();
                  update((items) =>
                    items.filter(({ key }) => key !== widget.key),
                  );
                }}
                move={(direction) =>
                  update((items) => moveWidget(items, widget.key, direction))
                }
                resize={(width) =>
                  update((items) =>
                    items.map((item) =>
                      item.key === widget.key
                        ? {
                            ...item,
                            layout: {
                              ...item.layout,
                              w: width,
                              x: Math.min(item.layout.x, GRID_COLUMNS - width),
                            },
                          }
                        : item,
                    ),
                  )
                }
                edit={() => setWidgetEditor(widget.key)}
                openReport={() => {
                  if (widget.reportId) editReport(widget.reportId);
                }}
              />
            )}
          />
        </div>
        {editing && drawer && (
          <ReportLibraryDrawer
            reports={reports}
            placed={placed}
            full={full}
            add={append}
            close={() => {
              setDrawer(false);
              libraryButton.current?.focus();
            }}
            create={() => editReport("new")}
          />
        )}
      </div>
      {editor && (
        <WidgetEditor
          widget={editor}
          close={() => setWidgetEditor(undefined)}
          update={(titleOverride, note) => {
            update((items) =>
              items.map((widget) =>
                widget.key === editor.key
                  ? {
                      ...widget,
                      titleOverride,
                      noteContent: widget.reportId ? undefined : note,
                    }
                  : widget,
              ),
            );
            setWidgetEditor(undefined);
            libraryButton.current?.focus();
          }}
        />
      )}
    </>
  );
}
