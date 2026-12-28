"use client";

import { useMemo, useRef, useState } from "react";
import { MoreHorizontal, Plus, Star } from "lucide-react";
import { useTranslations } from "next-intl";
import { useQueryStates } from "nuqs";
import type {
  ReportingCatalog,
  ReportingFilters,
  StudioDashboard,
  StudioReport,
} from "@asobeast/shared";
import { Button } from "@/components/ui/button";
import {
  DropdownMenu,
  DropdownMenuContent,
  DropdownMenuItem,
  DropdownMenuTrigger,
} from "@/components/ui/dropdown-menu";
import { reportingApi } from "@/lib/api/reporting";
import { reportingSearchParsers } from "@/lib/search-params";
import { DashboardCanvas } from "./DashboardCanvas";
import { ReportingScope } from "./ReportingFilters";
import { DashboardDialog, DeleteStudioDialog } from "./StudioDialogs";
import { dashboardLabel } from "./report-labels";
import {
  fixedRange,
  rangeChoice,
  RangeFields,
  relativeRange,
  StudioSelect,
} from "./studio-controls";
import { useStudioSave } from "./use-studio-save";

export function DashboardsView({
  dashboards,
  reports,
  catalog,
  openReport,
}: {
  dashboards: StudioDashboard[];
  reports: StudioReport[];
  catalog: ReportingCatalog;
  openReport: (id: string) => void;
}) {
  const t = useTranslations("reporting");
  const [url, setUrl] = useQueryStates(reportingSearchParsers);
  const [locked, setLocked] = useState(false);
  const [dialog, setDialog] = useState<"new" | "rename" | "delete">();
  const newButton = useRef<HTMLButtonElement>(null);
  const menuButton = useRef<HTMLButtonElement>(null);
  const save = useStudioSave<StudioDashboard>();
  const dashboard =
    dashboards.find(({ id }) => id === url.dashboard) ??
    dashboards.find(({ isDefault }) => isDefault) ??
    dashboards[0];
  const saved = dashboard?.globalFilters;
  const choice = url.range ?? rangeChoice(saved?.dateRange);
  const from =
    url.from ??
    (saved?.dateRange && "from" in saved.dateRange ? saved.dateRange.from : "");
  const to =
    url.to ??
    (saved?.dateRange && "to" in saved.dateRange ? saved.dateRange.to : "");
  const filters = useMemo<ReportingFilters>(
    () => ({
      appId:
        url.app === "all"
          ? undefined
          : url.app && catalog.apps.some((app) => app.id === url.app)
            ? url.app
            : saved?.appId,
      store: url.store === "all" ? undefined : (url.store ?? saved?.store),
      country:
        url.market === "all"
          ? undefined
          : url.market && /^[a-z]{2}$/.test(url.market)
            ? url.market
            : saved?.country,
      dateRange:
        choice === "custom" ? fixedRange(from, to) : relativeRange(choice),
    }),
    [catalog.apps, choice, from, saved, to, url.app, url.market, url.store],
  );
  const valid = choice !== "custom" || Boolean(filters.dateRange);
  const select = (id: string | null) =>
    void setUrl(
      {
        dashboard: id,
        app: null,
        store: null,
        market: null,
        range: null,
        from: null,
        to: null,
      },
      { history: "push" },
    );
  const close = () => setDialog(undefined);
  return (
    <div className="min-w-0 space-y-3">
      <div className="flex min-w-0 flex-wrap items-end justify-between gap-2 border-b pb-2">
        <div
          className="hidden min-w-0 flex-1 items-center gap-1 overflow-auto @3xl/studio:flex"
          aria-label={t("dashboardSwitcher")}
        >
          {dashboards.map((item) => (
            <Button
              key={item.id}
              variant={item.id === dashboard?.id ? "secondary" : "ghost"}
              size="sm"
              aria-pressed={item.id === dashboard?.id}
              aria-disabled={locked || save.isPending}
              onClick={() => {
                if (!locked && !save.isPending) select(item.id);
              }}
            >
              {item.isDefault && <Star aria-label={t("defaultDashboard")} />}
              <span
                className="max-w-56 truncate"
                title={dashboardLabel(item, t)}
              >
                {dashboardLabel(item, t)}
              </span>
            </Button>
          ))}
        </div>
        {dashboard && !locked && (
          <div className="min-w-0 flex-1 @3xl/studio:hidden">
            <StudioSelect
              compact
              label={t("dashboardSwitcher")}
              value={dashboard.id}
              options={dashboards.map((item) => ({
                value: item.id,
                label: dashboardLabel(item, t),
              }))}
              onChange={select}
            />
          </div>
        )}
        <div className="flex shrink-0 items-center gap-2">
          {dashboard && (
            <DropdownMenu>
              <DropdownMenuTrigger asChild>
                <Button
                  ref={menuButton}
                  variant="outline"
                  size="icon-sm"
                  aria-label={t("manageDashboard")}
                  aria-disabled={locked || save.isPending}
                >
                  <MoreHorizontal aria-hidden />
                </Button>
              </DropdownMenuTrigger>
              {!locked && !save.isPending && (
                <DropdownMenuContent align="end">
                  <DropdownMenuItem onSelect={() => setDialog("rename")}>
                    <span>{t("renameDashboard")}</span>
                  </DropdownMenuItem>
                  <DropdownMenuItem
                    onSelect={() =>
                      save.mutate(
                        () =>
                          reportingApi.duplicateDashboard(
                            dashboard.id,
                            t("duplicateName", {
                              name: dashboardLabel(dashboard, t),
                            }).slice(0, 120),
                          ),
                        { onSuccess: (result) => select(result.id) },
                      )
                    }
                  >
                    <span>{t("duplicateDashboard")}</span>
                  </DropdownMenuItem>
                  {!dashboard.isDefault && (
                    <DropdownMenuItem
                      onSelect={() =>
                        save.mutate(() =>
                          reportingApi.updateDashboard(dashboard.id, {
                            isDefault: true,
                          }),
                        )
                      }
                    >
                      <span>{t("setDefault")}</span>
                    </DropdownMenuItem>
                  )}
                  <DropdownMenuItem
                    disabled={!valid}
                    onSelect={() =>
                      save.mutate(
                        () =>
                          reportingApi.updateDashboard(dashboard.id, {
                            globalFilters: filters,
                          }),
                        { onSuccess: () => toastSaved() },
                      )
                    }
                  >
                    <span>{t("saveFilterDefaults")}</span>
                  </DropdownMenuItem>
                  <DropdownMenuItem
                    disabled={dashboards.length < 2}
                    variant="destructive"
                    onSelect={() => setDialog("delete")}
                  >
                    <span>{t("deleteDashboard")}</span>
                  </DropdownMenuItem>
                </DropdownMenuContent>
              )}
            </DropdownMenu>
          )}
          <Button
            ref={newButton}
            aria-disabled={locked}
            size="sm"
            onClick={() => {
              if (!locked) setDialog("new");
            }}
          >
            <Plus aria-hidden />
            {t("newDashboard")}
          </Button>
        </div>
      </div>
      {dashboard && (
        <>
          {dashboard.description && (
            <p className="text-label text-muted-foreground wrap-anywhere">
              <span>{dashboard.description}</span>
            </p>
          )}
          <div className="sticky top-0 z-10 grid grid-cols-2 items-end gap-2 rounded-lg border bg-background p-2.5 @3xl/studio:flex @3xl/studio:flex-wrap @3xl/studio:[&>div]:min-w-32">
            <ReportingScope
              apps={catalog.apps}
              filters={filters}
              onChange={(next) =>
                void setUrl({
                  app: next.appId ?? "all",
                  store: next.store ?? "all",
                  market: next.country ?? "all",
                })
              }
            />
            <RangeFields
              choice={choice}
              from={from}
              to={to}
              onChange={(range, first, last) =>
                void setUrl({ range, from: first || null, to: last || null })
              }
            />
            <Button
              variant="ghost"
              size="sm"
              onClick={() =>
                void setUrl({
                  app: "all",
                  store: "all",
                  market: "all",
                  range: "report",
                  from: null,
                  to: null,
                })
              }
            >
              {t("clearFilters")}
            </Button>
          </div>
          <DashboardCanvas
            key={dashboard.id}
            dashboard={dashboard}
            reports={reports}
            filters={filters}
            valid={valid}
            editReport={openReport}
            editLock={setLocked}
          />
        </>
      )}
      {(dialog === "new" || dialog === "rename") && (
        <DashboardDialog
          dashboard={dialog === "rename" ? dashboard : undefined}
          close={close}
          onSaved={(result) => {
            if (dialog === "new") select(result.id);
            close();
          }}
          returnFocus={() =>
            dialog === "new" ? newButton.current : menuButton.current
          }
        />
      )}
      {dialog === "delete" && dashboard && (
        <DeleteStudioDialog
          isDashboard
          close={close}
          remove={() => reportingApi.deleteDashboard(dashboard.id)}
          onRemoved={() => {
            select(null);
            close();
          }}
          returnFocus={() => newButton.current}
        />
      )}
    </div>
  );
  function toastSaved() {
    void setUrl({
      app: null,
      store: null,
      market: null,
      range: null,
      from: null,
      to: null,
    });
  }
}
