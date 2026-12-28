"use client";

import { useState } from "react";
import { useQuery } from "@tanstack/react-query";
import { APPTWEAK_ENDPOINTS, type AppTweakUsageQuery } from "@asobeast/shared";
import { useTranslations } from "next-intl";
import { useQueryStates } from "nuqs";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import {
  Table,
  TableBody,
  TableCell,
  TableHead,
  TableHeader,
  TableRow,
} from "@/components/ui/table";
import { LocalTime } from "@/components/layout/LocalTime";
import {
  InlineQueryError,
  failedRead,
} from "@/components/layout/InlineQueryError";
import { appTweakUsageOptions } from "@/lib/queries";
import { appTweakLedgerParsers } from "@/lib/search-params";
import { errorKey, isCredits } from "./model";

const creditKeys = [
  "estimatedMinCredits",
  "estimatedMaxCredits",
  "actualMinCredits",
  "actualMaxCredits",
] as const;
const textKeys = ["from", "to", "appId", "actorUserId"] as const;
const fields = [...textKeys, ...creditKeys] as const;
const columns = [
  "when",
  "app",
  "actorUserId",
  "endpoint",
  "cacheHit",
  "estimateCost",
  "actualCost",
  "status",
] as const;

export function UsageLedger() {
  const t = useTranslations("apptweak");
  const [filters, setFilters] = useQueryStates(appTweakLedgerParsers);
  const [invalid, setInvalid] = useState(false);
  const query: AppTweakUsageQuery = {
    limit: 20,
    cursor: filters.usageCursor || undefined,
  };
  for (const key of textKeys) query[key] = filters[key] || undefined;
  for (const key of creditKeys) {
    const value = filters[key];
    if (value && isCredits(value)) query[key] = value;
  }
  if (filters.endpoint) query.endpoint = filters.endpoint;
  if (filters.cacheHit !== null) query.cacheHit = filters.cacheHit === "yes";
  const usage = useQuery(appTweakUsageOptions(query));
  const next = usage.data?.nextCursor;
  return (
    <div className="space-y-3">
      <h3 className="font-medium">
        <span>{t("ledger")}</span>
      </h3>
      <form
        key={JSON.stringify({ ...filters, usageCursor: null })}
        className="grid gap-2 sm:grid-cols-2"
        onSubmit={(event) => {
          event.preventDefault();
          const data = new FormData(event.currentTarget);
          const text = (key: string) =>
            String(data.get(key) ?? "").trim() || null;
          const endpoint =
            APPTWEAK_ENDPOINTS.find((value) => value === text("endpoint")) ??
            null;
          const cache = text("cacheHit");
          const credits = creditKeys.map(text);
          if (credits.some((value) => value !== null && !isCredits(value))) {
            setInvalid(true);
            return;
          }
          setInvalid(false);
          void setFilters({
            from: text("from"),
            to: text("to"),
            appId: text("appId"),
            actorUserId: text("actorUserId"),
            endpoint,
            cacheHit: cache === "yes" || cache === "no" ? cache : null,
            estimatedMinCredits: credits[0],
            estimatedMaxCredits: credits[1],
            actualMinCredits: credits[2],
            actualMaxCredits: credits[3],
            usageCursor: null,
          });
        }}
      >
        {fields.map((key) => (
          <label key={key} className="grid gap-1 text-dense">
            <span>{t(key)}</span>
            <Input
              type={key === "from" || key === "to" ? "date" : "text"}
              name={key}
              defaultValue={filters[key] ?? ""}
            />
          </label>
        ))}
        <label className="grid gap-1 text-dense">
          <span>{t("endpoint")}</span>
          <select
            name="endpoint"
            className="rounded-md border bg-background p-2"
            defaultValue={filters.endpoint ?? ""}
          >
            <option value="">{t("any")}</option>
            {APPTWEAK_ENDPOINTS.map((value) => (
              <option key={value} value={value}>
                {t(value === "balance" ? "balanceEndpoint" : value)}
              </option>
            ))}
          </select>
        </label>
        <label className="grid gap-1 text-dense">
          <span>{t("cacheHit")}</span>
          <select
            name="cacheHit"
            className="rounded-md border bg-background p-2"
            defaultValue={filters.cacheHit ?? ""}
          >
            <option value="">{t("any")}</option>
            <option value="yes">{t("yes")}</option>
            <option value="no">{t("no")}</option>
          </select>
        </label>
        <Button className="justify-self-start" variant="outline" type="submit">
          <span>{t("filter")}</span>
        </Button>
        {invalid ? (
          <p role="alert">
            <span>{t("invalidBudget")}</span>
          </p>
        ) : null}
      </form>
      {failedRead(usage) ? (
        <InlineQueryError message={t(errorKey(usage.error))} read={usage} />
      ) : null}
      {usage.data?.items.length ? (
        <Table>
          <TableHeader>
            <TableRow>
              {columns.map((column) => (
                <TableHead key={column}>
                  <span>{t(column)}</span>
                </TableHead>
              ))}
            </TableRow>
          </TableHeader>
          <TableBody>
            {usage.data.items.map((item) => (
              <TableRow key={item.id}>
                <TableCell>
                  <LocalTime value={item.createdAt} />
                </TableCell>
                <TableCell>
                  <span>{item.appIds.join(", ") || t("unknown")}</span>
                </TableCell>
                <TableCell>
                  <span>{item.actorUserId}</span>
                </TableCell>
                <TableCell>
                  <span>
                    {t(
                      item.endpoint === "balance"
                        ? "balanceEndpoint"
                        : item.endpoint,
                    )}
                  </span>
                </TableCell>
                <TableCell>
                  <span>{t(item.cacheHit ? "yes" : "no")}</span>
                </TableCell>
                <TableCell>
                  <span>{item.estimatedCredits}</span>
                </TableCell>
                <TableCell>
                  <span>{item.actualCredits ?? t("unknown")}</span>
                </TableCell>
                <TableCell>
                  <span>{t(item.status)}</span>
                </TableCell>
              </TableRow>
            ))}
          </TableBody>
        </Table>
      ) : usage.data ? (
        <p className="text-dense">
          <span>{t("noUsage")}</span>
        </p>
      ) : null}
      <div className="flex gap-2">
        {filters.usageCursor ? (
          <Button
            variant="outline"
            onClick={() =>
              void setFilters({ usageCursor: null }, { history: "push" })
            }
          >
            <span>{t("firstPage")}</span>
          </Button>
        ) : null}
        {next ? (
          <Button
            variant="outline"
            onClick={() =>
              void setFilters({ usageCursor: next }, { history: "push" })
            }
          >
            <span>{t("nextPage")}</span>
          </Button>
        ) : null}
      </div>
    </div>
  );
}
