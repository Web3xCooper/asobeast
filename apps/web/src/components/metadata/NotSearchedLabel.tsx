import { useTranslations } from "next-intl";
import type { MetadataField } from "@asobeast/shared";
import { InfoTip } from "@/components/ui/info-tip";
import { METADATA_FIELD_LABELS } from "@/lib/metadata-display";

export function NotSearchedLabel({ field }: { field: MetadataField }) {
  const translate = useTranslations("metadata");
  return (
    <span className="inline-flex items-baseline gap-1">
      <span className="text-caption font-normal text-faint-foreground">
        {translate("notSearchedByTheStore")}
      </span>
      <InfoTip
        label={translate("notSearchedLabel.whyTheStoreDoesNot286", {
          value1: METADATA_FIELD_LABELS[field],
        })}
        title={translate("notSearchedByTheStore")}
        summary={translate("notSearchedLabel.theAppStoreDoesNot")}
      >
        <a
          href="https://docs.asobeast.com/concepts/stores#what-does-each-store-index"
          target="_blank"
          rel="noreferrer"
          className="font-medium text-foreground link-underline"
        >
          {translate("whatEachStoreSearches")}
        </a>
      </InfoTip>
    </span>
  );
}
