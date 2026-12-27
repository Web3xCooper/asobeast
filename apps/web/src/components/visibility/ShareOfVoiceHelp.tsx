import { useTranslations } from "next-intl";
import { InfoTip } from "@/components/ui/info-tip";
import { SHARE_EXAMPLE } from "./share-of-voice-help";
import { SHARE_OF_VOICE_GUIDE } from "./visibility-help";

export function ShareOfVoiceHelp() {
  const translate = useTranslations("appManagement");
  const [first, second] = SHARE_EXAMPLE.rivals;
  return (
    <InfoTip
      label={translate("shareHelpLabel")}
      title={translate("shareHelpTitle")}
      summary={translate("shareHelpSummary")}
    >
      <p className="text-muted-foreground">
        {`With a visibility of ${SHARE_EXAMPLE.you} against competitors at ${first} and ${second}, your share of voice is ${SHARE_EXAMPLE.share}; against the first alone it is ${SHARE_EXAMPLE.againstOne}.`}
      </p>
      <p className="text-muted-foreground">
        Only competitors checked that day count, so adding one does not rewrite
        earlier days. Non branded leaves out the keywords classed as your brand
        or a competitor&apos;s.
      </p>
      <a
        href={SHARE_OF_VOICE_GUIDE}
        target="_blank"
        rel="noreferrer"
        className="font-medium text-foreground link-underline"
      >
        Read how share of voice is counted
      </a>
    </InfoTip>
  );
}
