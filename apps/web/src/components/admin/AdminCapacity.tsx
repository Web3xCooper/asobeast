"use client";

import { useTranslations } from "next-intl";
import { useAdminText } from "@/lib/admin-text";
import { useId, type ReactNode } from "react";
import Link from "next/link";
import { useSuspenseQuery } from "@tanstack/react-query";
import { TriangleAlert } from "lucide-react";
import type {
  CapacityReport,
  SupportWorkspaceSummary,
  ProxyPoolAlert,
  ProxyPoolHealth,
} from "@asobeast/shared";
import { UtilizationMeter } from "@/components/capacity/UtilizationMeter";
import { workspaceListHref } from "@/lib/admin-sections";
import { Alert, AlertDescription } from "@/components/ui/alert";
import {
  Card,
  CardContent,
  CardFooter,
  CardHeader,
  CardTitle,
} from "@/components/ui/card";
import { PANEL_HEADER } from "@/components/layout/panel-classes";
import { formatUsd, storeLabel } from "@/lib/format";
import {
  adminCapacityOptions,
  adminProxyPoolOptions,
  adminWorkspacesOptions,
} from "@/lib/queries";
import { utilizationPercent, utilizationStatusKey } from "@/lib/utilization";
import { proxyRefusals } from "./proxy-refusals";

const ALERT_KEYS = {
  "pool.healthy.low": "capacity.low",
  "pool.blocked.rising": "capacity.blocked",
  "pool.silent.rising": "capacity.silent",
  "residential.spend.near-cap": "capacity.near",
} as const satisfies Record<ProxyPoolAlert, string>;

function DemandLine({
  label,
  requests,
  capacity,
  utilization,
  meterLabel,
}: {
  label: string;
  requests: number;
  capacity: number;
  utilization: number;
  meterLabel: string;
}) {
  const { t, n } = useAdminText();
  const settings = useTranslations("workspace.settings");
  return (
    <div className="flex flex-col gap-2">
      <div className="flex flex-wrap items-baseline justify-between gap-x-4 text-dense">
        <span className="font-medium">{label}</span>
        <span className="text-muted-foreground tabular-nums">
          {t("capacity.demand", {
            requests: n(requests),
            capacity: n(capacity),
            percent: n(utilizationPercent(utilization)),
            status: settings(utilizationStatusKey(utilization)),
          })}
        </span>
      </div>
      <UtilizationMeter label={meterLabel} utilization={utilization} />
    </div>
  );
}

function SectionCard({
  title,
  description,
  children,
}: {
  title: string;
  description: string;
  children: ReactNode;
}) {
  const id = useId();
  return (
    <Card role="region" aria-labelledby={id}>
      <CardHeader className={PANEL_HEADER}>
        <CardTitle asChild>
          <h2 id={id}>{title}</h2>
        </CardTitle>
      </CardHeader>
      <CardContent className="flex flex-col gap-4">{children}</CardContent>
      <CardFooter>{description}</CardFooter>
    </Card>
  );
}

function InstanceDemand({ report }: { report: CapacityReport }) {
  const { t } = useAdminText();
  return (
    <SectionCard
      title={t("capacity.instance")}
      description={t("capacity.explain")}
    >
      <DemandLine
        label={t("capacity.stores")}
        requests={report.requestsPerDay}
        capacity={report.capacityPerDay}
        utilization={report.utilization}
        meterLabel={t("capacity.meter")}
      />
      {report.stores?.map((store) => (
        <DemandLine
          key={store.store}
          label={storeLabel(store.store)}
          requests={store.requestsPerDay}
          capacity={store.capacityPerDay}
          utilization={store.utilization}
          meterLabel={t("capacity.storeMeter", {
            store: storeLabel(store.store),
          })}
        />
      ))}
    </SectionCard>
  );
}

function TopConsumers({
  report,
  workspaces,
}: {
  report: CapacityReport;
  workspaces: SupportWorkspaceSummary[];
}) {
  const { t, n } = useAdminText();
  const names = new Map(
    workspaces.map((workspace) => [workspace.workspaceId, workspace.name]),
  );
  return (
    <SectionCard title={t("capacity.top")} description={t("capacity.topHelp")}>
      {report.workspaces.length === 0 ? (
        <p className="text-dense text-muted-foreground">{t("capacity.none")}</p>
      ) : (
        <ol className="flex flex-col divide-y text-dense">
          {report.workspaces.map((consumer) => (
            <li
              key={consumer.workspaceId}
              className="flex items-baseline justify-between gap-4 py-2"
            >
              <Link
                href={workspaceListHref("apps", consumer.workspaceId)}
                className="min-w-0 truncate font-medium link-underline"
                translate="no"
              >
                {names.get(consumer.workspaceId) ?? consumer.workspaceId}
              </Link>
              <span className="shrink-0 text-muted-foreground tabular-nums">
                {t("capacity.requests", { count: n(consumer.requests) })}
              </span>
            </li>
          ))}
        </ol>
      )}
    </SectionCard>
  );
}

function ProxyPool({ pool }: { pool: ProxyPoolHealth }) {
  const text = useAdminText();
  const { t, n, count } = text;
  const refusals = proxyRefusals(pool.endpoints, text);
  return (
    <SectionCard
      title={t("capacity.proxy")}
      description={t("capacity.via", { provider: pool.provider })}
    >
      <dl className="grid grid-cols-2 gap-x-6 gap-y-3 text-dense sm:grid-cols-4">
        <div className="flex flex-col gap-0.5">
          <dt className="text-muted-foreground">{t("capacity.provider")}</dt>
          <dd className="font-medium">{pool.provider}</dd>
        </div>
        <div className="flex flex-col gap-0.5">
          <dt className="text-muted-foreground">{t("capacity.pool")}</dt>
          <dd className="font-medium tabular-nums">
            {t("capacity.endpoints", count(pool.total))}
          </dd>
        </div>
        <div className="flex flex-col gap-0.5">
          <dt className="text-muted-foreground">{t("capacity.pending")}</dt>
          <dd className="font-medium tabular-nums">{n(pool.pending)}</dd>
        </div>
        <div className="flex flex-col gap-0.5">
          <dt className="text-muted-foreground">{t("capacity.retired")}</dt>
          <dd className="font-medium tabular-nums">{n(pool.retired)}</dd>
        </div>
      </dl>
      <ul className="flex flex-col gap-1 text-dense">
        {pool.stores.map((store) => (
          <li key={store.store} className="flex justify-between gap-4">
            <span>{storeLabel(store.store)}</span>
            <span className="text-muted-foreground tabular-nums">
              {t("capacity.healthy", {
                healthy: n(store.healthy),
                total: n(store.endpoints),
              })}
            </span>
          </li>
        ))}
        {pool.residential.configured ? (
          <li className="flex justify-between gap-4">
            <span>{t("capacity.residential")}</span>
            <span className="text-muted-foreground tabular-nums">
              {t("capacity.spend", {
                spend: formatUsd(pool.residential.spendUsd),
                cap: formatUsd(pool.residential.capUsd),
              })}
            </span>
          </li>
        ) : null}
      </ul>
      {pool.alerts.map((alert) => (
        <Alert key={alert}>
          <TriangleAlert />
          <AlertDescription>
            {Object.hasOwn(ALERT_KEYS, alert) ? t(ALERT_KEYS[alert]) : alert}
          </AlertDescription>
        </Alert>
      ))}
      {refusals.map((refusal) => (
        <Alert key={refusal.status}>
          <TriangleAlert />
          <AlertDescription>
            <span>{refusal.sentence}</span>
          </AlertDescription>
        </Alert>
      ))}
      <a
        href="/api/backend/admin/proxy-pool"
        target="_blank"
        rel="noreferrer"
        className="w-fit text-dense font-medium underline underline-offset-4"
      >
        <span>{t("capacity.raw")}</span>
        <span className="sr-only">{t("newTab")}</span>
      </a>
    </SectionCard>
  );
}

export function AdminCapacity() {
  const { t } = useAdminText();
  const { data: report } = useSuspenseQuery(adminCapacityOptions);
  const { data: pool } = useSuspenseQuery(adminProxyPoolOptions);
  const { data: workspaces } = useSuspenseQuery(adminWorkspacesOptions);

  return (
    <div className="flex flex-col gap-6">
      <InstanceDemand report={report} />
      <TopConsumers report={report} workspaces={workspaces} />
      {pool.enabled ? <ProxyPool pool={pool} /> : null}
      <p className="text-dense text-muted-foreground">{t("capacity.note")}</p>
    </div>
  );
}
