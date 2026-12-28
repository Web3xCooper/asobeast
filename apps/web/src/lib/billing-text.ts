import { createTranslator, type useTranslations } from "next-intl";
import {
  SOURCE_LOCALE,
  PLANS,
  paidPlanOf,
  type AccountPlan,
} from "@asobeast/shared";
import billing from "../../messages/en/billing.json";

export type BillingTranslation = ReturnType<typeof useTranslations<"billing">>;

export const englishBilling = createTranslator({
  locale: SOURCE_LOCALE,
  timeZone: "UTC",
  messages: { billing },
  namespace: "billing",
});

export function trialPriceLabel(
  plan: AccountPlan,
  t: BillingTranslation = englishBilling,
): string | null {
  const paid = paidPlanOf(plan.plan);
  const interval = plan.billingInterval;
  if (!paid || !interval) return null;
  const { monthlyUsd, annualUsd } = PLANS[paid].prices;
  const amount = interval === "month" ? monthlyUsd : annualUsd;
  return t(interval, { amount: `$${amount ?? 0}` });
}
