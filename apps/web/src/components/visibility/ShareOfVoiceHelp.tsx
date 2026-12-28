import { useTranslations } from "next-intl";
import { InfoTip } from "@/components/ui/info-tip";
import { SHARE_EXAMPLE } from "./share-of-voice-help";
import { SHARE_OF_VOICE_GUIDE } from "./visibility-help";

export function ShareOfVoiceHelp() {
  const workspaceText = useTranslations("workspace");
  const translate = useTranslations("appManagement");
  const [first, second] = SHARE_EXAMPLE.rivals;
  return (
    <InfoTip
      label={translate("shareHelpLabel")}
      title={translate("shareHelpTitle")}
      summary={translate("shareHelpSummary")}
    >
      <p className="text-muted-foreground">
        {workspaceText("shareOfVoiceHelpWithAVisibilityOfYouAgainst", {
          you: String(SHARE_EXAMPLE.you),
          first: String(first),
          second: String(second),
          share: SHARE_EXAMPLE.share,
          againstOne: SHARE_EXAMPLE.againstOne,
        })}
      </p>
      <p className="text-muted-foreground">
        {workspaceText("shareOfVoiceHelpOnlyCompetitorsCheckedThatDayCount")}
      </p>
      <a
        href={SHARE_OF_VOICE_GUIDE}
        target="_blank"
        rel="noreferrer"
        className="font-medium text-foreground link-underline"
      >
        {workspaceText("shareOfVoiceHelpReadHowShareOfVoiceIs")}
      </a>
    </InfoTip>
  );
}
