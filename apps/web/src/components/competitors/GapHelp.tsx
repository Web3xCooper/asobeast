import { useTranslations } from "next-intl";
import {
  GAP_TOP,
  GAP_YOU_BELOW,
  THREAT_WINDOW_DAYS,
  THREAT_WITHIN,
  WINNABLE_COMPETITOR_FROM,
} from "@asobeast/shared";
import { InfoTip } from "@/components/ui/info-tip";

export function GapHelp() {
  const t = useTranslations("storeAnalysis.competitors");
  const rules = [
    [
      t("helpGap"),
      t("helpGapRule", { top: String(GAP_TOP), below: String(GAP_YOU_BELOW) }),
    ],
    [
      t("helpWinnable"),
      t("helpWinnableRule", { from: String(WINNABLE_COMPETITOR_FROM) }),
    ],
    [
      t("helpThreat"),
      t("helpThreatRule", {
        top: String(GAP_TOP),
        within: String(THREAT_WITHIN),
        days: String(THREAT_WINDOW_DAYS),
      }),
    ],
    [t("helpLead"), t("helpLeadRule")],
  ];
  return (
    <InfoTip
      label={t("helpLabel")}
      title={t("gapHelpTitle")}
      summary={t("helpSummary")}
    >
      <ul className="list-disc space-y-1 pl-4 text-muted-foreground">
        {rules.map(([name, rule]) => (
          <li key={name}>
            <strong className="text-foreground">{name}</strong>{" "}
            <span>{rule}</span>
          </li>
        ))}
      </ul>
      <p className="text-muted-foreground">{t("helpBadge")}</p>
      <a
        href="https://docs.asobeast.com/guides/competitors#gap-analysis"
        target="_blank"
        rel="noreferrer"
        className="font-medium text-foreground link-underline"
      >
        {t("helpGuide")}
      </a>
    </InfoTip>
  );
}
