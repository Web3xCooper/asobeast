import { useTranslations } from "next-intl";
import type { Store } from "@asobeast/shared";
import { InfoTip } from "@/components/ui/info-tip";

export const STORE_FUNNEL_GUIDE =
  "https://docs.asobeast.com/guides/store-funnel";

export function FunnelHelp({ store }: { store: Store }) {
  const t = useTranslations("appManagement.overview");
  const apple = store === "APP_STORE";
  return (
    <InfoTip
      label={t("funnelHelp")}
      title={t("funnelTitle")}
      summary={t(apple ? "appleFunnelSummary" : "playFunnelSummary")}
    >
      <p className="text-muted-foreground">
        {t(apple ? "appleFunnelDetail" : "playFunnelDetail")}
      </p>
      <a
        href={STORE_FUNNEL_GUIDE}
        target="_blank"
        rel="noreferrer"
        className="font-medium text-foreground link-underline"
      >
        {t("funnelDocs")}
      </a>
    </InfoTip>
  );
}
