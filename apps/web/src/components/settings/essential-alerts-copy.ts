import type { EssentialAlertsNeed } from "@asobeast/shared";

export const HTTPS_VARIABLE = "WEB_PUBLIC_URL";

export interface EssentialNeedCopy {
  smtp: () => string;
  https: (url: string) => string;
}

export function essentialNeedCopy(
  need: EssentialAlertsNeed | null | undefined,
  copy: EssentialNeedCopy,
): string | null {
  if (!need) return null;
  return need === "smtp" ? copy.smtp() : copy.https(HTTPS_VARIABLE);
}
