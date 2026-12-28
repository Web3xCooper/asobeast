import { englishAdmin } from "./admin-text";
import type {
  AdminConversion,
  AdminConversionWindow,
  AdminFunnelStepKey,
  AdminMedianDays,
  AdminTrialRate,
} from "@asobeast/shared";
import { formatDayMonth } from "./format";

export const CONVERSION_TAB_WINDOW: AdminConversionWindow = 90;

export interface FunnelRow {
  key: AdminFunnelStepKey;
  label: string;
  count: number;
  ofPrevious: number | null;
  ofFirst: number | null;
}

const shareOf = (part: number, whole: number) =>
  whole === 0 ? null : part / whole;

const ENTRY_ORDER: readonly AdminFunnelStepKey[] = [
  "signed-up",
  "confirmed-email",
  "trial-started",
  "first-app",
  "ranked-within-a-day",
  "paid",
];

const inEntryOrder = (funnel: AdminConversion["funnel"]) =>
  [...funnel].sort(
    (a, b) => ENTRY_ORDER.indexOf(a.key) - ENTRY_ORDER.indexOf(b.key),
  );

export function funnelRows(
  funnel: AdminConversion["funnel"],
  { t } = englishAdmin,
): FunnelRow[] {
  const steps = inEntryOrder(funnel);
  const first = steps[0]?.count ?? 0;
  return steps.map((step, index) => ({
    key: step.key,
    label: t.has(`step.${step.key}`) ? t(`step.${step.key}`) : step.key,
    count: step.count,
    ofPrevious:
      index === 0 ? null : shareOf(step.count, steps[index - 1].count),
    ofFirst: shareOf(step.count, first),
  }));
}

export function formatShare(share: number): string {
  return `${Math.round(share * 100)}%`;
}

export function trialRate(rate: AdminTrialRate): number | null {
  return rate.ended === 0 ? null : rate.paid / rate.ended;
}

export function rateChange(
  current: AdminTrialRate,
  previous: AdminTrialRate,
): number | null {
  const now = trialRate(current);
  const before = trialRate(previous);
  return now === null || before === null
    ? null
    : Math.round((now - before) * 100);
}

export function medianLine(
  medians: AdminMedianDays,
  { t, count } = englishAdmin,
): string | null {
  const { signupToFirstApp, signupToTrial, trialToPaid } = medians;
  const parts = [
    signupToFirstApp != null
      ? t("median.first", count(signupToFirstApp))
      : null,
    signupToTrial != null ? t("median.trial", count(signupToTrial)) : null,
    trialToPaid != null ? t("median.paid", count(trialToPaid)) : null,
  ].filter((part) => part !== null);
  return parts.length === 0
    ? null
    : t("median.title", { values: parts.join(" · ") });
}

export function unrecordedNote(
  recordedSince: string | null,
  windowDays: number,
  generatedAt: string,
  { t, locale } = englishAdmin,
): string | null {
  if (recordedSince === null) return null;
  const windowStart =
    new Date(generatedAt).getTime() - windowDays * 24 * 60 * 60_000;
  if (new Date(recordedSince).getTime() <= windowStart) return null;
  return t("median.note", { day: formatDayMonth(recordedSince, locale) });
}

export function departuresTitle(
  windowDays: number,
  { t, count } = englishAdmin,
): string {
  return t("departuresTitle", count(windowDays));
}
