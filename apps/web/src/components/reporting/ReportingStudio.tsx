"use client";

import { useSuspenseQuery } from "@tanstack/react-query";
import { useTranslations } from "next-intl";
import { useQueryStates } from "nuqs";
import { Button } from "@/components/ui/button";
import {
  reportingCatalogOptions,
  reportingDashboardsOptions,
  reportingReportsOptions,
} from "@/lib/queries";
import { reportingSearchParsers } from "@/lib/search-params";
import { DashboardsView } from "./DashboardsView";
import { ReportBuilder } from "./ReportBuilder";
import { ReportsView } from "./ReportsView";

export function ReportingStudio() {
  const t = useTranslations("reporting");
  const { data: catalog } = useSuspenseQuery(reportingCatalogOptions);
  const { data: dashboards } = useSuspenseQuery(reportingDashboardsOptions);
  const { data: reports } = useSuspenseQuery(reportingReportsOptions);
  const [url, setUrl] = useQueryStates(reportingSearchParsers);
  const original = reports.find((report) => report.id === url.report);
  const openReport = (report: string) =>
    void setUrl({ view: "reports", report }, { history: "push" });
  const back = () => void setUrl({ report: null }, { history: "push" });
  return (
    <div className="@container/studio min-w-0 space-y-3">
      <nav className="flex gap-1" aria-label={t("title")}>
        {(["dashboards", "reports"] as const).map((view) => (
          <Button
            key={view}
            variant={url.view === view ? "secondary" : "ghost"}
            aria-pressed={url.view === view}
            onClick={() => {
              if (view !== url.view)
                void setUrl({ view, report: null }, { history: "push" });
            }}
          >
            {t(view)}
          </Button>
        ))}
      </nav>
      <div hidden={url.view !== "dashboards"}>
        <DashboardsView
          dashboards={dashboards}
          reports={reports}
          catalog={catalog}
          openReport={openReport}
        />
      </div>
      {url.view === "reports" &&
        (original || url.report === "new" ? (
          <ReportBuilder
            key={url.report}
            original={original}
            catalog={catalog}
            dashboards={dashboards}
            back={back}
            onCreated={(report) =>
              void setUrl({ report }, { history: "replace" })
            }
          />
        ) : (
          <ReportsView
            reports={reports}
            dashboards={dashboards}
            openReport={openReport}
          />
        ))}
    </div>
  );
}
