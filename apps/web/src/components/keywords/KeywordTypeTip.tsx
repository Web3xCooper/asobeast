import { useTranslations } from "next-intl";
import { InfoTip } from "@/components/ui/info-tip";

const KEYWORD_TYPES_GUIDE = "https://docs.asobeast.com/concepts/keyword-types";

export function KeywordTypeTip() {
  const translate = useTranslations("keywords");
  return (
    <InfoTip
      label={translate("aboutKeywordTypes")}
      title={translate("keywordTypes")}
      summary={translate("ownBrandTheKeywordHoldsThe")}
    >
      <a
        href={KEYWORD_TYPES_GUIDE}
        target="_blank"
        rel="noreferrer"
        className="link-underline"
      >
        {translate("readAboutKeywordTypes")}
      </a>
    </InfoTip>
  );
}
