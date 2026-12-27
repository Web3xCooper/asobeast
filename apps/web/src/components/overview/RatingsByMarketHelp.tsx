import { useTranslations } from "next-intl";
import { InfoTip } from "@/components/ui/info-tip";
import { PRODUCT_NAME } from "@/lib/brand";

export const RATINGS_BY_MARKET_GUIDE =
  "https://docs.asobeast.com/guides/reviews#compare-ratings-across-markets";

export function RatingsByMarketHelp() {
  const t = useTranslations("appManagement.overview");
  return (
    <InfoTip
      label={t("ratingsHelp")}
      title={t("ratingsHelpTitle")}
      summary={t("ratingsSummary", { product: PRODUCT_NAME })}
    >
      <p className="text-muted-foreground">{t("ratingsWeights")}</p>
      <a
        href={RATINGS_BY_MARKET_GUIDE}
        target="_blank"
        rel="noreferrer"
        className="font-medium text-foreground link-underline"
      >
        {t("ratingsDocs")}
      </a>
    </InfoTip>
  );
}
