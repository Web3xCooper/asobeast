"use client";

import { useState, type ReactNode } from "react";
import {
  REPORT_TEMPLATES,
  REPORT_WIDGET_LIMIT,
  type DashboardTemplate,
  type StudioDashboard,
  type StudioReport,
} from "@asobeast/shared";
import { useTranslations } from "next-intl";
import { toast } from "sonner";
import { Button } from "@/components/ui/button";
import { Checkbox } from "@/components/ui/checkbox";
import {
  Dialog,
  DialogClose,
  DialogContent,
  DialogDescription,
  DialogFooter,
  DialogHeader,
  DialogTitle,
} from "@/components/ui/dialog";
import { Input } from "@/components/ui/input";
import { Textarea } from "@/components/ui/textarea";
import { reportingApi } from "@/lib/api/reporting";
import {
  dashboardLabel,
  dashboardTemplateLabels,
  reportLabel,
} from "./report-labels";
import { StudioSelect, SubmitButton } from "./studio-controls";
import { useStudioSave } from "./use-studio-save";
import { widgetLayout } from "./widget-layout";

export function StudioDialog({
  title,
  description,
  close,
  children,
  pending = false,
  returnFocus,
}: {
  title: string;
  description: string;
  close: () => void;
  children: ReactNode;
  pending?: boolean;
  returnFocus?: () => HTMLElement | null;
}) {
  return (
    <Dialog
      open
      onOpenChange={(open) => {
        if (!open && !pending) close();
      }}
    >
      <DialogContent
        onCloseAutoFocus={(event) => {
          const target = returnFocus?.();
          if (target?.isConnected) {
            event.preventDefault();
            target.focus();
          }
        }}
      >
        <DialogHeader>
          <DialogTitle>
            <span>{title}</span>
          </DialogTitle>
          <DialogDescription>
            <span>{description}</span>
          </DialogDescription>
        </DialogHeader>
        {children}
      </DialogContent>
    </Dialog>
  );
}

export function DashboardDialog({
  dashboard,
  close,
  onSaved,
  returnFocus,
}: {
  dashboard?: StudioDashboard;
  close: () => void;
  onSaved: (dashboard: StudioDashboard) => void;
  returnFocus?: () => HTMLElement | null;
}) {
  const t = useTranslations("reporting");
  const [name, setName] = useState(
    dashboard ? dashboardLabel(dashboard, t) : "",
  );
  const [description, setDescription] = useState(dashboard?.description ?? "");
  const [template, setTemplate] = useState<DashboardTemplate | "blank">(
    "blank",
  );
  const save = useStudioSave<StudioDashboard>();
  return (
    <StudioDialog
      title={t(dashboard ? "renameDashboard" : "newDashboard")}
      description={t("dashboardDescriptionPlaceholder")}
      close={close}
      pending={save.isPending}
      returnFocus={returnFocus}
    >
      <form
        className="grid gap-4"
        onSubmit={(event) => {
          event.preventDefault();
          if (!name.trim() || save.isPending) return;
          const input = {
            name:
              dashboard && name === dashboardLabel(dashboard, t)
                ? dashboard.name
                : name.trim(),
            description: description.trim(),
          };
          save.mutate(
            () =>
              dashboard
                ? reportingApi.updateDashboard(dashboard.id, input)
                : reportingApi.createDashboard({
                    ...input,
                    template: template === "blank" ? undefined : template,
                  }),
            {
              onSuccess: (result) => {
                toast.success(t(dashboard ? "saved" : "dashboardCreated"));
                onSaved(result);
              },
            },
          );
        }}
      >
        <label className="grid gap-1 text-label">
          <span>{t("dashboardName")}</span>
          <Input
            autoComplete="off"
            value={name}
            maxLength={120}
            required
            onChange={(event) => setName(event.target.value)}
          />
        </label>
        <label className="grid gap-1 text-label">
          <span>{t("dashboardDescription")}</span>
          <Textarea
            value={description}
            maxLength={600}
            onChange={(event) => setDescription(event.target.value)}
          />
        </label>
        {!dashboard && (
          <StudioSelect
            label={t("startFromTemplate")}
            value={template}
            options={[
              { value: "blank", label: t("createBlank") },
              ...REPORT_TEMPLATES.map((value) => ({
                value,
                label: t(dashboardTemplateLabels[value]),
              })),
            ]}
            onChange={(value) => {
              setTemplate(value);
              if (!name.trim() && value !== "blank")
                setName(t(dashboardTemplateLabels[value]));
            }}
          />
        )}
        <DialogFooter>
          <DialogClose asChild>
            <Button variant="outline" aria-disabled={save.isPending}>
              {t("cancel")}
            </Button>
          </DialogClose>
          <SubmitButton pending={save.isPending} ready={Boolean(name.trim())}>
            {t(dashboard ? "save" : "create")}
          </SubmitButton>
        </DialogFooter>
      </form>
    </StudioDialog>
  );
}

export function DeleteStudioDialog({
  isDashboard,
  count = 0,
  close,
  remove,
  onRemoved,
  returnFocus,
}: {
  isDashboard: boolean;
  count?: number;
  close: () => void;
  remove: () => Promise<void>;
  onRemoved: () => void;
  returnFocus?: () => HTMLElement | null;
}) {
  const t = useTranslations("reporting");
  const save = useStudioSave<void>();
  return (
    <StudioDialog
      title={t(isDashboard ? "deleteDashboardTitle" : "deleteReportTitle")}
      description={
        isDashboard
          ? t("deleteDashboardBody")
          : t("deleteReportBody", { count: String(count) })
      }
      close={close}
      pending={save.isPending}
      returnFocus={returnFocus}
    >
      <DialogFooter>
        <DialogClose asChild>
          <Button variant="outline" aria-disabled={save.isPending}>
            {t("cancel")}
          </Button>
        </DialogClose>
        <Button
          variant="destructive"
          aria-disabled={save.isPending}
          onClick={() => {
            if (!save.isPending)
              save.mutate(remove, {
                onSuccess: () => {
                  toast.success(
                    t(isDashboard ? "dashboardDeleted" : "reportDeleted"),
                  );
                  onRemoved();
                },
              });
          }}
        >
          {t(save.isPending ? "saving" : "delete")}
        </Button>
      </DialogFooter>
    </StudioDialog>
  );
}

async function addReport(report: StudioReport, dashboard: StudioDashboard) {
  if (dashboard.widgets.some(({ reportId }) => reportId === report.id)) return;
  await reportingApi.saveLayout(dashboard.id, {
    version: dashboard.layoutVersion,
    widgets: [
      ...dashboard.widgets,
      {
        reportId: report.id,
        layout: widgetLayout(dashboard.widgets, report.chartType),
      },
    ],
  });
}

export function PlaceReportDialog({
  report,
  dashboards,
  close,
  returnFocus,
}: {
  report: StudioReport;
  dashboards: StudioDashboard[];
  close: () => void;
  returnFocus?: () => HTMLElement | null;
}) {
  const t = useTranslations("reporting");
  const save = useStudioSave<number>();
  const [target, setTarget] = useState<string[]>([]);
  const [name, setName] = useState("");
  const ready = target.length > 0 || Boolean(name.trim());
  return (
    <StudioDialog
      title={t("addToDashboardTitle")}
      description={reportLabel(report, t)}
      close={close}
      pending={save.isPending}
      returnFocus={returnFocus}
    >
      <form
        className="grid gap-4"
        onSubmit={(event) => {
          event.preventDefault();
          if (!ready || save.isPending) return;
          save.mutate(
            async () => {
              const selected = dashboards.filter(({ id }) =>
                target.includes(id),
              );
              if (name.trim())
                selected.push(
                  await reportingApi.createDashboard({ name: name.trim() }),
                );
              for (const dashboard of selected)
                await addReport(report, dashboard);
              return selected.length;
            },
            {
              onSuccess: (count) => {
                toast.success(t("addedToDashboards", { count: String(count) }));
                close();
              },
            },
          );
        }}
      >
        <fieldset className="grid max-h-56 gap-2 overflow-y-auto">
          <legend className="mb-2 text-label font-medium">
            {t("chooseDashboards")}
          </legend>
          {dashboards.map((dashboard) => {
            const blocked =
              dashboard.widgets.some(
                ({ reportId }) => reportId === report.id,
              ) || dashboard.widgets.length >= REPORT_WIDGET_LIMIT;
            return (
              <label
                key={dashboard.id}
                className="flex min-w-0 items-center gap-2 rounded-md border p-2 text-label"
              >
                <Checkbox
                  disabled={blocked}
                  checked={blocked || target.includes(dashboard.id)}
                  onCheckedChange={(checked) =>
                    setTarget((ids) =>
                      checked
                        ? [...ids, dashboard.id]
                        : ids.filter((id) => id !== dashboard.id),
                    )
                  }
                />
                <span className="min-w-0 wrap-anywhere">
                  {dashboardLabel(dashboard, t)}
                </span>
                {blocked && (
                  <span className="ms-auto text-label text-muted-foreground">
                    {t(
                      dashboard.widgets.length >= REPORT_WIDGET_LIMIT
                        ? "dashboardFull"
                        : "alreadyPlaced",
                    )}
                  </span>
                )}
              </label>
            );
          })}
        </fieldset>
        <label className="grid gap-1 text-label">
          <span>{t("newDashboardName")}</span>
          <Input
            value={name}
            maxLength={120}
            onChange={(event) => setName(event.target.value)}
          />
        </label>
        <DialogFooter>
          <DialogClose asChild>
            <Button variant="outline" aria-disabled={save.isPending}>
              {t("cancel")}
            </Button>
          </DialogClose>
          <SubmitButton pending={save.isPending} ready={ready}>
            {t(name.trim() ? "createAndAdd" : "add")}
          </SubmitButton>
        </DialogFooter>
      </form>
    </StudioDialog>
  );
}
