import type { WebMessages } from "@/i18n/english";
import type { SupportWorkspaceSummary } from "@asobeast/shared";
import { englishAdmin, type AdminText } from "@/lib/admin-text";
import { heldPlanLabel, stageLabel } from "@/lib/admin-stages";
import type { LabelledValue } from "@/lib/admin-support";

export function standingOf(
  workspace: SupportWorkspaceSummary,
  text = englishAdmin,
): string {
  const stage = stageLabel(workspace.stage, workspace.plan, text);
  const held = workspace.stage ? heldPlanLabel(workspace.plan) : null;
  return held ? `${stage} · ${held}` : stage;
}

function subscriptionLine(
  status: string,
  workspace: SupportWorkspaceSummary,
  { t }: AdminText,
) {
  const key =
    `status.${status}` as `status.${keyof WebMessages["admin"]["status"]}`;
  const words = t.has(key) ? t(key) : status.replaceAll("_", " ");
  const interval = workspace.billingInterval;
  if (interval !== "month" && interval !== "year") return words;
  return workspace.cancelAtPeriodEnd
    ? t(`sheet.${interval}Bill`, { status: words })
    : t(`sheet.${interval}Renew`, { status: words });
}

const fact = (label: string, value: string | null | undefined) =>
  value ? [{ label, value }] : [];

export function workspaceFacts(
  workspace: SupportWorkspaceSummary,
  text = englishAdmin,
): LabelledValue[] {
  const { t, date, instant } = text;
  const stored =
    `stored.${workspace.storedPlan}` as `stored.${keyof WebMessages["admin"]["stored"]}`;
  const { storedPlan, plan, subscriptionStatus, planExpiresAt } = workspace;
  return [
    { label: t("sheet.stage"), value: standingOf(workspace, text) },
    ...fact(
      t("sheet.stored"),
      storedPlan !== plan ? (t.has(stored) ? t(stored) : storedPlan) : null,
    ),
    { label: t("sheet.created"), value: date(workspace.createdAt) },
    ...fact(
      t("sheet.started"),
      workspace.trialStartedAt && date(workspace.trialStartedAt),
    ),
    ...fact(
      t("sheet.end"),
      workspace.trialEndsAt && date(workspace.trialEndsAt),
    ),
    ...fact(
      t("sheet.paid"),
      workspace.firstPaidAt && date(workspace.firstPaidAt),
    ),
    ...fact(
      t("sheet.subscription"),
      subscriptionStatus &&
        subscriptionLine(subscriptionStatus, workspace, text),
    ),
    ...fact(
      workspace.cancelAtPeriodEnd ? t("sheet.cancel") : t("sheet.period"),
      planExpiresAt && date(planExpiresAt),
    ),
    ...fact(
      t("sheet.suspended"),
      workspace.suspendedAt && instant(workspace.suspendedAt),
    ),
    ...fact(
      t("sheet.deletes"),
      workspace.deletionDueAt && date(workspace.deletionDueAt),
    ),
    ...fact(
      t("sheet.requested"),
      workspace.deletionRequestedBy &&
        (workspace.deletionRequestedAt
          ? t("sheet.request", {
              by: workspace.deletionRequestedBy,
              day: date(workspace.deletionRequestedAt),
            })
          : workspace.deletionRequestedBy),
    ),
  ];
}
