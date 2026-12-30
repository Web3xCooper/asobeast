"use client";

import { useLocale, useTranslations } from "next-intl";
import type { ReactNode } from "react";
import { useSuspenseQuery } from "@tanstack/react-query";
import { META_LINE } from "@/components/layout/panel-classes";
import { useMarket } from "@/components/app-detail/use-market";
import { LocalTime } from "@/components/layout/LocalTime";
import {
  formatCompact,
  formatCountryForLocale,
  formatPrice,
} from "@/lib/format";
import { queryMarket } from "@/lib/market";
import { appListingOptions } from "@/lib/queries";
import { cn } from "@/lib/utils";

const fact = (key: string, value: ReactNode) => ({ key, value });

export function SnapshotFacts({ id }: { id: string }) {
  const t = useTranslations("appManagement.overview");
  const locale = useLocale();
  const { market, home } = useMarket(id);
  const country = queryMarket(market, home);
  const { data: detail } = useSuspenseQuery(appListingOptions(id, country));
  const snapshot = detail.latestSnapshot;

  const facts = [
    snapshot?.installs != null
      ? fact(
          "installs",
          t("installs", { count: formatCompact(snapshot.installs) }),
        )
      : null,
    snapshot?.version ? fact("version", `v${snapshot.version}`) : null,
    snapshot?.price != null
      ? fact("price", formatPrice(snapshot.price, snapshot.currency))
      : null,
    snapshot
      ? fact(
          "snapshot",
          t.rich(country === undefined ? "snapshot" : "snapshotMarket", {
            label: (text) => <span>{text}</span>,
            marketLabel: (text) => <span>{text}</span>,
            when: () => <LocalTime value={snapshot.capturedAt} form="date" />,
            market:
              country === undefined
                ? ""
                : formatCountryForLocale(country, locale),
          }),
        )
      : null,
  ].filter((item) => item !== null);

  if (facts.length === 0) {
    return <p className={META_LINE}>{t("noSnapshot")}</p>;
  }

  return (
    <ul className={cn(META_LINE, "flex flex-wrap items-center gap-x-2")}>
      {facts.map(({ key, value }, index) => (
        <li key={key} className="flex items-center gap-x-2">
          {index > 0 ? <span aria-hidden>·</span> : null}
          <span>{value}</span>
        </li>
      ))}
    </ul>
  );
}
