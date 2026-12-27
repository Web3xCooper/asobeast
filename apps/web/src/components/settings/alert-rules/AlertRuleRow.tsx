"use client";

import { useTranslations } from "next-intl";
import { useId, type ReactNode } from "react";
import type { WebhookEvent } from "@asobeast/shared";
import { Label } from "@/components/ui/label";
import { Switch } from "@/components/ui/switch";

export function AlertRuleRow({
  event,
  on,
  onToggle,
  children,
}: {
  event: WebhookEvent;
  on: boolean;
  onToggle: (event: WebhookEvent) => void;
  children?: ReactNode;
}) {
  const translate = useTranslations("workspace.settings.alertRuleEvents");
  const switchId = useId();
  const titleId = useId();
  const detailId = useId();

  return (
    <li className="py-3">
      <div className="flex items-start gap-3">
        <Switch
          id={switchId}
          checked={on}
          aria-labelledby={titleId}
          aria-describedby={detailId}
          className="mt-0.5"
          onCheckedChange={() => onToggle(event)}
        />
        <div className="flex min-w-0 flex-col gap-1">
          <Label id={titleId} htmlFor={switchId}>
            {translate(`${event}.title`)}
          </Label>
          <p id={detailId} className="text-dense text-muted-foreground">
            <span>{translate(`${event}.detail`)}</span>
          </p>
          {on && children ? <div className="pt-2">{children}</div> : null}
        </div>
      </div>
    </li>
  );
}
