"use client";

import { useLocale, useTranslations } from "next-intl";
import { useId } from "react";
import { useQuery } from "@tanstack/react-query";
import type { WebhookEvent } from "@asobeast/shared";
import { Label } from "@/components/ui/label";
import { formatNumber } from "@/lib/format";
import { alertsConfigOptions } from "@/lib/queries";
import type { RuleControl } from "../alert-rules";
import {
  enabledRuleCount,
  groupedRules,
  toggleRule,
} from "../alert-rules-state";
import {
  RankDropField,
  RatingDropSelection,
  ReviewStarSelection,
} from "../alert-events";
import { AlertRuleRow } from "./AlertRuleRow";

export interface AlertRulesProps {
  events: WebhookEvent[];
  stars: number[];
  ratingTenths: number;
  rankText: string;
  onEventsChange: (next: WebhookEvent[]) => void;
  onStarsChange: (next: number[]) => void;
  onRatingTenthsChange: (next: number) => void;
  onRankTextChange: (next: string) => void;
}

function RuleControlField({
  control,
  props,
  instance,
}: {
  control: RuleControl;
  props: AlertRulesProps;
  instance: number | null;
}) {
  const translate = useTranslations("workspace.settings");
  if (control === "rank-threshold") {
    return (
      <RankDropField
        value={props.rankText}
        onChange={props.onRankTextChange}
        instance={instance}
      />
    );
  }
  if (control === "rank-follows") {
    return (
      <p className="text-dense text-muted-foreground">
        <span>{translate("alertRankFollows")}</span>
      </p>
    );
  }
  if (control === "review-stars") {
    return (
      <ReviewStarSelection value={props.stars} onChange={props.onStarsChange} />
    );
  }
  if (control === "rating-tenths") {
    return (
      <RatingDropSelection
        value={props.ratingTenths}
        onChange={props.onRatingTenthsChange}
      />
    );
  }
  return null;
}

export function AlertRules(props: AlertRulesProps) {
  const translate = useTranslations("workspace.settings");
  const locale = useLocale();
  const labelId = useId();
  const summaryId = useId();
  const { data: config } = useQuery(alertsConfigOptions);
  const instance = config?.rankDropThreshold ?? null;
  const toggle = (event: WebhookEvent) =>
    props.onEventsChange(toggleRule(props.events, event));

  const count = enabledRuleCount(props.events);

  return (
    <div
      role="group"
      aria-labelledby={labelId}
      aria-describedby={summaryId}
      className="flex flex-col gap-3"
    >
      <div className="flex items-baseline justify-between gap-3">
        <Label id={labelId}>{translate("alertRulesLabel")}</Label>
        <span id={summaryId} className="text-dense text-muted-foreground">
          {translate(
            count === 1 ? "alertRuleCountOne" : "alertRuleCountOther",
            { count: formatNumber(count, locale) },
          )}
        </span>
      </div>
      {groupedRules(props.events).map(({ group, rules }) => (
        <fieldset key={group} className="min-w-0">
          <legend className="text-dense font-medium text-muted-foreground">
            <span>{translate(`alertRuleGroups.${group}`)}</span>
          </legend>
          <ul className="divide-y">
            {rules.map(({ event, rule, on }) => (
              <AlertRuleRow key={event} event={event} on={on} onToggle={toggle}>
                {rule.control === "none" ? null : (
                  <RuleControlField
                    control={rule.control}
                    props={props}
                    instance={instance}
                  />
                )}
              </AlertRuleRow>
            ))}
          </ul>
        </fieldset>
      ))}
    </div>
  );
}
