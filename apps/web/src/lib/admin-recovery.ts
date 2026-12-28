import { SOURCE_LOCALE } from "@asobeast/shared";
import { answerOf, ApiError } from "./api";
import { isLostRequest, recoveryFor } from "./error-recovery";
import type { AdminText } from "./admin-text";
import { supportDetail } from "./admin-detail";
import { formatRelativeTime } from "./format";

function adminStatusMessage(statusCode: number, t: AdminText["t"]) {
  switch (statusCode) {
    case 401:
      return t("errors.unauthorized");
    case 402:
      return t("errors.payment");
    case 403:
      return t("errors.forbidden");
    case 404:
      return t("errors.closed");
    case 504:
      return t("errors.timeout");
  }
}

function adminErrorBody(error: Error, text: AdminText) {
  const { t, locale } = text;
  const digest = answerOf(error);
  if (digest) {
    const { statusCode, retryAfterSeconds, planRefusal } = digest;
    const message = adminStatusMessage(statusCode, t);
    if (message) return message;
    if (statusCode === 429 && retryAfterSeconds === null)
      return t(planRefusal ? "errors.budget" : "errors.rate");
    if (
      (statusCode === 429 || statusCode === 503) &&
      retryAfterSeconds !== null
    ) {
      const now = Date.now();
      const when = formatRelativeTime(
        new Date(now + retryAfterSeconds * 1000).toISOString(),
        now,
        locale,
      );
      if (statusCode === 503) return t("errors.busy", { when });
      return t(planRefusal ? "errors.budgetWait" : "errors.rateWait", { when });
    }
  }
  if (error instanceof ApiError)
    return supportDetail(error.envelope.message, text);
  return t(isLostRequest(error) ? "errors.lost" : "errors.generic");
}

export function adminRecovery(error: Error, text: AdminText) {
  const recovery = recoveryFor(error, "admin");
  if (text.locale === SOURCE_LOCALE) return recovery;
  const { action } = recovery;
  const labels = new Map([
    ["/login", text.t("errors.login")],
    ["/settings", text.t("errors.settings")],
    ["/upgrade", text.t("errors.plans")],
    ["/", text.t("errors.apps")],
  ]);
  return {
    ...recovery,
    body: adminErrorBody(error, text),
    action:
      action.kind === "link"
        ? { ...action, label: labels.get(action.href) ?? action.label }
        : action,
  };
}
