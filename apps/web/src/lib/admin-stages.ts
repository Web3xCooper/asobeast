import { englishAdmin, type AdminText } from "./admin-text";
import {
  PLANS,
  TRIAL_ENDING_SOON_DAYS,
  paidPlanOf,
  type AdminDepartureReason,
  type BillingInterval,
  type PaidPlanName,
  type PlanName,
  type SupportWorkspaceSummary,
  type WorkspaceStage,
} from "@asobeast/shared";
import { adminHref } from "./admin-sections";
import {
  ADMIN_WORKSPACE_FLAGS,
  type AdminWorkspaceFlag,
} from "./search-params";

export function stageName(stage: WorkspaceStage, { t }: AdminText) {
  const key = `stage.${stage}` as const;
  return t.has(key) ? t(key) : stage;
}

export function planLabel(plan: PlanName, { t }: AdminText) {
  return plan === "free" || plan === "trial"
    ? t(`plan.${plan}`)
    : (PLANS[plan]?.displayName ?? plan);
}

export function stageLabel(
  stage: WorkspaceStage | undefined,
  plan: PlanName,
  text = englishAdmin,
): string {
  return stage ? stageName(stage, text) : planLabel(plan, text);
}

export function departureReason(
  reason: AdminDepartureReason,
  { t }: AdminText,
) {
  const key = `reason.${reason}` as const;
  return t.has(key) ? t(key) : reason;
}

export function heldPlanLabel(plan: PlanName): string | null {
  const paid = paidPlanOf(plan);
  return paid ? PLANS[paid].displayName : null;
}

export function payingPlanLabel(
  plan: PaidPlanName,
  interval: BillingInterval | null,
  text = englishAdmin,
): string {
  const renews =
    interval && !text.t.has(`interval.${interval}`)
      ? interval
      : text.t(`interval.${interval ?? "unrecorded"}`);
  return `${planLabel(plan, text)} · ${renews}`;
}

const DAY_MS = 24 * 60 * 60_000;

export const TRIAL_ENDING_SOON_MS = TRIAL_ENDING_SOON_DAYS * DAY_MS;

export function flagLabel(flag: AdminWorkspaceFlag, { t, n }: AdminText) {
  return flag === "ending-soon"
    ? t("flag.ending-soon", { days: n(TRIAL_ENDING_SOON_DAYS) })
    : t(`flag.${flag}`);
}

const endsSoon = (moment: string | null, now: number) =>
  moment !== null &&
  new Date(moment).getTime() > now &&
  new Date(moment).getTime() <= now + TRIAL_ENDING_SOON_MS;

const FLAG_TEST: Record<
  AdminWorkspaceFlag,
  (workspace: SupportWorkspaceSummary, now: number) => boolean
> = {
  "ending-soon": (workspace, now) =>
    workspace.stage === "trialing" && endsSoon(workspace.trialEndsAt, now),
  canceling: (workspace) =>
    workspace.cancelAtPeriodEnd === true &&
    (workspace.stage === "trialing" ||
      workspace.stage === "paying" ||
      workspace.stage === "payment-failed"),
  deleting: (workspace) => Boolean(workspace.deletionDueAt),
  suspended: (workspace) => workspace.suspendedAt !== null,
};

export function workspaceFlags(
  workspace: SupportWorkspaceSummary,
  now: number,
): AdminWorkspaceFlag[] {
  return ADMIN_WORKSPACE_FLAGS.filter((flag) =>
    FLAG_TEST[flag](workspace, now),
  );
}

export function matchesStanding(
  workspace: SupportWorkspaceSummary,
  filter: {
    stage: readonly WorkspaceStage[];
    flag: readonly AdminWorkspaceFlag[];
  },
  now: number,
): boolean {
  const flags = workspaceFlags(workspace, now);
  return (
    (filter.stage.length === 0 ||
      (workspace.stage !== undefined &&
        filter.stage.includes(workspace.stage))) &&
    filter.flag.every((flag) => flags.includes(flag))
  );
}

export const stageHref = (stage: WorkspaceStage) =>
  `${adminHref("workspaces")}?stage=${stage}`;

export const flagHref = (flag: AdminWorkspaceFlag) =>
  `${adminHref("workspaces")}?flag=${flag}`;

export const countOf = <K extends string>(
  rows: readonly { key: K; count: number }[] | undefined,
  key: K,
): number => rows?.find((row) => row.key === key)?.count ?? 0;
