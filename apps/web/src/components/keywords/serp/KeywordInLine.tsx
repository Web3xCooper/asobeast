import { useTranslations } from "next-intl";
import type { SerpEntryItem, Store } from "@asobeast/shared";
import { Badge } from "@/components/ui/badge";
import { isOutlier, keywordInLabel } from "./placement-labels";
import type { SerpRole } from "./serp-csv";

export function KeywordInLine({
  entry,
  store,
  role,
}: {
  entry: SerpEntryItem;
  store: Store;
  role: SerpRole;
}) {
  const translate = useTranslations("keywords.research");
  const { label, note } = keywordInLabel(entry, store);
  return (
    <p className="text-caption text-muted-foreground">
      {translate.rich("keywordPlacement", {
        label,
        field: (text) => <span className="text-foreground">{text}</span>,
      })}
      {note === null ? null : <span>{`, ${note}`}</span>}
      {isOutlier(entry, role) ? (
        <Badge variant="outline" className="ml-2 align-middle">
          {translate("outlier")}
        </Badge>
      ) : null}
    </p>
  );
}
