import {
  ON_DEMAND_ACTIONS,
  SUPPORT_REASON_MAX_LENGTH,
  SUPPORT_REASON_MIN_LENGTH,
  type OnDemandRules,
  type PlanLimit,
  type PlanLimits,
  type SupportAction,
  type SupportActionRequest,
  type SupportOutcome,
  type SupportWorkspaceSummary,
} from "@asobeast/shared";
import { englishAdmin, type AdminText } from "./admin-text";

export interface LabelledValue {
  label: string;
  value: string;
}

type LimitKey = Exclude<keyof PlanLimits, "onDemand">;

const LIMIT_KEYS: readonly LimitKey[] = [
  "apps",
  "keywordMarkets",
  "competitorsPerApp",
  "chartFollows",
  "aiCallsPerMonth",
  "apiRequestsPerMinute",
  "apiWritesPerMinute",
  "apiRequestsPerDay",
  "apiConcurrentRequests",
  "mcpRequestsPerMinute",
];

const WINDOW_UNITS = [
  { seconds: 7 * 86_400, unit: "week" },
  { seconds: 86_400, unit: "day" },
  { seconds: 3_600, unit: "hour" },
  { seconds: 60, unit: "minute" },
] as const;

type WorkspaceUsage = Pick<
  SupportWorkspaceSummary,
  "members" | "apps" | "competitors" | "keywordMarkets"
>;

export function usageLine(
  used: number,
  limit: PlanLimit,
  { t, n } = englishAdmin,
) {
  return limit === null
    ? t("limits.noLimit", { used: n(used) })
    : t("limits.usage", { used: n(used), limit: n(limit) });
}

function limitValue(
  key: LimitKey,
  limit: PlanLimit,
  usage: WorkspaceUsage,
  text: AdminText,
) {
  const { t, n } = text;
  if (key === "apps" || key === "keywordMarkets")
    return usageLine(usage[key], limit, text);
  if (key === "competitorsPerApp") {
    const used = n(usage.competitors);
    return limit === null
      ? t("limits.all", { used })
      : t("limits.competitors", { used, limit: n(limit) });
  }
  return limit === null ? t("limits.unlimited") : n(limit);
}

export function usageRows(
  limits: PlanLimits,
  usage: WorkspaceUsage,
  text = englishAdmin,
): LabelledValue[] {
  return [
    { label: text.t("table.members"), value: text.n(usage.members) },
    ...LIMIT_KEYS.map((key) => ({
      label: text.t(`limits.${key}`),
      value: limitValue(key, limits[key], usage, text),
    })),
  ];
}

export function onDemandRows(
  rules: OnDemandRules | null,
  { t, n } = englishAdmin,
): LabelledValue[] {
  if (!rules) return [];
  return ON_DEMAND_ACTIONS.map((action) => {
    const { limit, windowSeconds } = rules[action];
    const { unit, seconds } = WINDOW_UNITS.find(
      (entry) => windowSeconds % entry.seconds === 0,
    ) ?? { unit: "second" as const, seconds: 1 };
    const count = windowSeconds / seconds;
    return {
      label: t(`demand.${action}`),
      value:
        count === 1
          ? t(`window.${unit}`, { limit: n(limit) })
          : t(`window.${unit}s`, { limit: n(limit), count: n(count) }),
    };
  });
}

export function supportActionLabel(
  action: SupportAction,
  { t } = englishAdmin,
) {
  const key = `log.${action}` as const;
  return t.has(key) ? t(key) : action;
}

export function supportOutcomeLabel(
  outcome: SupportOutcome,
  { t } = englishAdmin,
) {
  const key = `outcome.${outcome}` as const;
  return t.has(key) ? t(key) : outcome;
}

const QUEUE_LABELS: Record<string, string> = {
  appstore: "App Store",
  gplay: "Google Play",
};

export function queueLabel(queue: string): string {
  return QUEUE_LABELS[queue] ?? queue;
}

const SURROGATE_PAIR = /[\uD800-\uDBFF][\uDC00-\uDFFF]/g;

const PRESENTATION_SEQUENCE = /[^\uFE0F\uFE0E][\uFE0F\uFE0E]/g;

export function supportReasonLength(text: string): number {
  const pairs = text.match(SURROGATE_PAIR)?.length ?? 0;
  const sequences = text.match(PRESENTATION_SEQUENCE)?.length ?? 0;
  return text.length - pairs - sequences;
}

export function supportReasonReady(text: string): boolean {
  const length = supportReasonLength(text.trim());
  return (
    length >= SUPPORT_REASON_MIN_LENGTH && length <= SUPPORT_REASON_MAX_LENGTH
  );
}

function clampSupportReason(text: string): string {
  const points = Array.from(text);
  let fits = 0;
  let over = points.length;
  while (fits < over) {
    const middle = Math.ceil((fits + over) / 2);
    if (
      supportReasonLength(points.slice(0, middle).join("")) <=
      SUPPORT_REASON_MAX_LENGTH
    ) {
      fits = middle;
    } else {
      over = middle - 1;
    }
  }
  return points.slice(0, fits).join("");
}

export function nextSupportReason(current: string, typed: string): string {
  if (supportReasonLength(typed) <= SUPPORT_REASON_MAX_LENGTH) return typed;
  return supportReasonLength(current) >= SUPPORT_REASON_MAX_LENGTH
    ? current
    : clampSupportReason(typed);
}

export function supportActionRequest(text: string): SupportActionRequest {
  return { confirm: true, reason: text.trim() };
}

export type WorkspaceAction = "run-daily" | "reconcile" | "suspend" | "restore";

type ActionSubject = Pick<
  SupportWorkspaceSummary,
  "operatorWorkspace" | "suspendedAt"
>;

function actionsFor(
  suspended: boolean,
  operatorWorkspace: boolean,
  billing: boolean,
): WorkspaceAction[] {
  const offered: [WorkspaceAction, boolean][] = [
    ["run-daily", !suspended],
    ["reconcile", billing],
    ["suspend", !suspended && !operatorWorkspace],
    ["restore", suspended],
  ];
  return offered.filter(([, shown]) => shown).map(([action]) => action);
}

export function availableActions(
  workspace: ActionSubject,
  { billing }: { billing: boolean },
): WorkspaceAction[] {
  return actionsFor(
    workspace.suspendedAt !== null,
    workspace.operatorWorkspace === true,
    billing,
  );
}

const REPLACED_BY: Partial<Record<WorkspaceAction, WorkspaceAction>> = {
  suspend: "restore",
  restore: "suspend",
};

export function focusAfter(
  action: WorkspaceAction,
  workspace: ActionSubject,
  { billing }: { billing: boolean },
): WorkspaceAction | null {
  const replacement = REPLACED_BY[action];
  if (!replacement) return null;
  const next = actionsFor(
    action === "suspend",
    workspace.operatorWorkspace === true,
    billing,
  );
  return next.includes(replacement) ? replacement : (next[0] ?? null);
}

export function focusAfterConflict(
  action: WorkspaceAction,
  workspace: ActionSubject,
  options: { billing: boolean },
): WorkspaceAction | null {
  const stateFound = action === "run-daily" ? "suspend" : action;
  return focusAfter(stateFound, workspace, options);
}

export function dailyRunDone(
  name: string,
  detail: string,
  { t } = englishAdmin,
): string {
  const counts = detail.match(/\d+/g) ?? [];
  const nothingQueued =
    counts.length > 0 && counts.every((count) => Number(count) === 0);
  return nothingQueued
    ? t("actions.none", { name })
    : t("actions.run-daily.done", { name });
}
