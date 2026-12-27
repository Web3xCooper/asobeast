const UTILIZATION_WARN = 0.6;
const UTILIZATION_DANGER = 0.85;

const FULL = 1;
const PERCENT_MAX = 100;

export type UtilizationLevel = "ok" | "warn" | "danger";

export function utilizationLevel(utilization: number): UtilizationLevel {
  if (utilization > UTILIZATION_DANGER) return "danger";
  if (utilization > UTILIZATION_WARN) return "warn";
  return "ok";
}

export type UtilizationStatusKey =
  | "utilizationOverCapacity"
  | "utilizationNearCapacity"
  | "utilizationHigh"
  | "utilizationHealthy";

const STATUS_WORDS: Record<UtilizationStatusKey, string> = {
  utilizationOverCapacity: "Over capacity",
  utilizationNearCapacity: "Near capacity",
  utilizationHigh: "High",
  utilizationHealthy: "Healthy",
};

export function utilizationStatusKey(
  utilization: number,
): UtilizationStatusKey {
  if (utilization > FULL) return "utilizationOverCapacity";
  const level = utilizationLevel(utilization);
  if (level === "danger") return "utilizationNearCapacity";
  return level === "warn" ? "utilizationHigh" : "utilizationHealthy";
}

export function utilizationStatus(utilization: number): string {
  return STATUS_WORDS[utilizationStatusKey(utilization)];
}

export function utilizationPercent(utilization: number): number {
  return Math.round(utilization * 100);
}

export function meterValue(utilization: number): { now: number; text: string } {
  const percent = utilizationPercent(utilization);
  return { now: Math.min(PERCENT_MAX, percent), text: `${percent}%` };
}
