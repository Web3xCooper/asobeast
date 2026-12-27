"use client";

import { useLocale, useTranslations } from "next-intl";
import { useSuspenseQuery } from "@tanstack/react-query";
import { TriangleAlert } from "lucide-react";
import { UtilizationMeter } from "@/components/capacity/UtilizationMeter";
import { Alert, AlertDescription } from "@/components/ui/alert";
import { formatNumber, storeLabel } from "@/lib/format";
import { budgetOptions } from "@/lib/queries";
import {
  utilizationLevel,
  utilizationPercent,
  utilizationStatusKey,
} from "@/lib/utilization";
import { LocalTime } from "@/components/layout/LocalTime";
import { budgetCompletionMessage } from "./budget-completion";
import { BudgetSplit } from "./BudgetSplit";
import { discoveryNote } from "./discovery-note";
import { localizationsNote, marketListingsNote } from "./market-listings-note";
import { PanelSubhead } from "./PanelSubhead";
import { PanelBody, SettingsPanel } from "./SettingsPanel";
import { StateWord } from "./StateWord";

export function BudgetCard() {
  const translate = useTranslations("workspace.settings");
  const locale = useLocale();
  const { data: budget } = useSuspenseQuery(budgetOptions);
  const level = utilizationLevel(budget.utilization);
  const completion = budgetCompletionMessage(budget.completion, budget.total);
  const notes = [
    marketListingsNote(budget.marketListings, (count) =>
      translate("marketListingsNote", {
        count,
        value: formatNumber(count, locale),
      }),
    ),
    localizationsNote(budget.localizations, (count) =>
      translate("localizationsNote", {
        count,
        value: formatNumber(count, locale),
      }),
    ),
    discoveryNote(budget.discovery, (checks, requests) =>
      translate("discoveryNote", {
        checks,
        requests,
        checksValue: formatNumber(checks, locale),
        requestsValue: formatNumber(requests, locale),
      }),
    ),
  ].filter((note): note is string => note !== null);

  return (
    <SettingsPanel
      as="h2"
      title={translate("dailyRequestBudget")}
      action={
        <StateWord tone={level === "ok" ? "on" : "warning"}>
          {`${translate(utilizationStatusKey(budget.utilization))} · ${formatNumber(utilizationPercent(budget.utilization), locale)}%`}
        </StateWord>
      }
      footer={
        completion ? (
          <p className="numeric">
            <span>
              {translate.rich(completion.key, {
                start: () => <LocalTime value={completion.startsAt} />,
                finish: () => <LocalTime value={completion.finishAt} />,
                hours:
                  completion.hours === null
                    ? ""
                    : formatNumber(completion.hours, locale),
              })}
            </span>
          </p>
        ) : null
      }
    >
      <PanelBody>
        <BudgetSplit budget={budget} />
        {notes.map((note) => (
          <p key={note} className="text-caption text-muted-foreground">
            <span>{note}</span>
          </p>
        ))}
        {level !== "ok" ? (
          <Alert variant={level === "danger" ? "destructive" : "default"}>
            <TriangleAlert />
            <AlertDescription>
              <span>{translate("budgetWarning")}</span>
            </AlertDescription>
          </Alert>
        ) : null}
      </PanelBody>
      <PanelSubhead
        as="p"
        title={translate("budgetByStore")}
        note={translate("budgetByStoreNote")}
      />
      <ul className="flex flex-col">
        {budget.stores.map((store) => (
          <li
            key={store.store}
            className="flex flex-col gap-2 border-b border-border-subtle px-(--card-spacing) py-3 last:border-b-0"
          >
            <div className="flex flex-wrap items-baseline justify-between gap-x-4 text-dense">
              <span>{storeLabel(store.store)}</span>
              <span className="numeric font-medium">
                {translate("budgetStoreTotal", {
                  used: formatNumber(store.total, locale),
                  capacity: formatNumber(store.capacityPerDay, locale),
                  percent: formatNumber(
                    utilizationPercent(store.utilization),
                    locale,
                  ),
                })}
              </span>
            </div>
            <UtilizationMeter
              label={translate("budgetStoreUtilization", {
                store: storeLabel(store.store),
              })}
              utilization={store.utilization}
            />
          </li>
        ))}
      </ul>
    </SettingsPanel>
  );
}
