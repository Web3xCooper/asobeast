import { useTranslations } from "next-intl";
import { InfoTip } from "@/components/ui/info-tip";
import { PEER_COMPARISON_GUIDE } from "./visibility-help";

export function PeerComparisonHelp() {
  const workspaceText = useTranslations("workspace");
  return (
    <InfoTip
      label={workspaceText("peerComparisonHelpAboutThePeerComparison")}
      title={workspaceText("peerComparisonHelpHowThePeerComparisonIsDrawn")}
      summary={workspaceText("peerComparisonHelpTheShareOfYourKeywordsIn")}
    >
      <p className="text-muted-foreground">
        {workspaceText("peerComparisonHelpBothLinesAreDrawnBackFrom")}
      </p>
      <p className="text-muted-foreground">
        {workspaceText("peerComparisonHelpWhenYourLineFallsAndThe")}
      </p>
      <a
        href={PEER_COMPARISON_GUIDE}
        target="_blank"
        rel="noreferrer"
        className="font-medium text-foreground link-underline"
      >
        {workspaceText("peerComparisonHelpReadHowThePeerComparisonIs")}
      </a>
    </InfoTip>
  );
}
