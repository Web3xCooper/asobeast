"use client";

import { useTranslations } from "next-intl";
import { useAdminText, type AdminText } from "@/lib/admin-text";
import { useQuery } from "@tanstack/react-query";
import type { AdminOverview } from "@asobeast/shared";
import { PageHeader } from "@/components/layout/PageHeader";
import { countOf } from "@/lib/admin-stages";
import { formatUtcClock } from "@/lib/format";
import { adminOverviewOptions } from "@/lib/queries";

function instanceFacts(
  overview: AdminOverview,
  { t, n, count }: AdminText,
): string {
  const middle = overview.billing
    ? [
        t("header.trials", {
          count: n(countOf(overview.workspaces.byStage, "trialing")),
        }),
        t("header.paid", {
          count: n(countOf(overview.workspaces.byStage, "paying")),
        }),
      ]
    : [t("header.accounts", count(overview.users.total))];
  return [
    t("header.workspaces", count(overview.workspaces.total)),
    ...middle,
    t("header.read", { clock: formatUtcClock(overview.generatedAt) }),
  ].join(" · ");
}

export function AdminHeader() {
  const nav = useTranslations("navigation");
  const text = useAdminText();
  const { data: overview } = useQuery(adminOverviewOptions);

  return (
    <PageHeader
      title={nav("admin")}
      meta={overview ? instanceFacts(overview, text) : undefined}
    />
  );
}
