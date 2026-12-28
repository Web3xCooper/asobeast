import { useTranslations } from "next-intl";
import { InfoTip } from "@/components/ui/info-tip";
import type { FieldCut } from "@/lib/store-preview/cut-sentence";

function EstimateTip() {
  const translate = useTranslations("metadata");
  return (
    <InfoTip
      label={translate("cutNotes.aboutTheEstimate")}
      title={translate("cutNotes.whereTheStoreCutsText")}
      summary={translate("cutNotes.measuredWithTheStoreS")}
    >
      <a
        href="https://docs.asobeast.com/guides/metadata-workbench#preview-the-listing-in-the-store"
        target="_blank"
        rel="noreferrer"
        className="font-medium text-foreground link-underline"
      >
        {translate("cutNotes.readHowThePreviewMeasures")}
      </a>
    </InfoTip>
  );
}

export function CutNotes({ cuts }: { cuts: readonly FieldCut[] }) {
  const translate = useTranslations("metadata");
  if (cuts.length === 0) return null;
  return (
    <div data-slot="store-preview-cuts" className="flex items-start gap-3">
      <div className="flex min-w-0 flex-1 flex-col gap-1 text-dense">
        {cuts.map((cut) => (
          <p key={cut.field}>
            <span>{cut.lead}</span>
            <bdi>{cut.words}</bdi>
            <span>{cut.rest}</span>
          </p>
        ))}
      </div>
      <span className="flex shrink-0 items-center gap-1 text-caption text-muted-foreground">
        <span>{translate("cutNotes.estimate")}</span>
        <EstimateTip />
      </span>
    </div>
  );
}
