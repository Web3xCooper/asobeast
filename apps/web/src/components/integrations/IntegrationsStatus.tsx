"use client";

import { useLocale, useTranslations } from "next-intl";
import { Fragment } from "react";
import { useSuspenseQuery } from "@tanstack/react-query";
import { storeConnectionsOptions } from "@/lib/queries";
import { formatDay, formatNumber } from "@/lib/format";
import { STORE_CONSOLES } from "@/lib/store-connection-copy";
import {
  connectionMark,
  connectionSummary,
  type SummaryPart,
} from "./connection-summary";

const FIGURE = "numeric font-medium text-foreground";

function Part({ part }: { part: SummaryPart }) {
  const translate = useTranslations("workspace.integrations");
  const locale = useLocale();
  if (part.kind === "warning") {
    return (
      <span className="font-medium text-warning">
        {translate("summaryStoreWarning", {
          store: STORE_CONSOLES[part.store].name,
          warning: connectionMark(part.item, translate).word.toLocaleLowerCase(
            locale,
          ),
        })}
      </span>
    );
  }
  if (part.kind === "empty") return <span>{translate("summaryNoStore")}</span>;
  if (part.kind === "newest") {
    return (
      <span>
        {translate.rich("summaryNewest", {
          figure: () => (
            <span className={FIGURE}>{formatDay(part.day, locale)}</span>
          ),
        })}
      </span>
    );
  }
  return (
    <span>
      {translate.rich(
        part.kind === "stores" ? "summaryStores" : "summaryApps",
        {
          figure: () => (
            <span className={FIGURE}>
              {translate("summaryCount", {
                count: formatNumber(part.count, locale),
                total: formatNumber(part.total, locale),
              })}
            </span>
          ),
        },
      )}
    </span>
  );
}

export function IntegrationsStatus() {
  const { data } = useSuspenseQuery(storeConnectionsOptions);
  const parts = connectionSummary(data);
  if (!parts) return null;

  return (
    <>
      {parts.map((part, index) => (
        <Fragment key={part.kind === "warning" ? part.store : part.kind}>
          {index > 0 ? <span aria-hidden> · </span> : null}
          <Part part={part} />
        </Fragment>
      ))}
    </>
  );
}
