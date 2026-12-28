"use client";

import { useTranslations } from "next-intl";
import { useQuery } from "@tanstack/react-query";
import { useMarket } from "@/components/app-detail/use-market";
import { LocalTime } from "@/components/layout/LocalTime";
import { LOCALIZATIONS_SECTION_ID } from "@/lib/app-localizations";
import { queryMarket } from "@/lib/market";
import { appListingOptions } from "@/lib/queries";

export function FieldsNote({
  id,
  keywordFields,
}: {
  id: string;
  keywordFields: boolean;
}) {
  const translate = useTranslations("metadata");
  const { market, home } = useMarket(id);
  const { data } = useQuery({
    ...appListingOptions(id, queryMarket(market, home)),
    retry: false,
  });
  const capturedAt = data?.latestSnapshot?.capturedAt ?? null;

  return (
    <p className="text-caption text-faint-foreground">
      {capturedAt ? (
        <span>
          {translate.rich("snapshotOfDate", {
            date: () => <LocalTime value={capturedAt} form="date" />,
          })}
        </span>
      ) : null}
      <span>{translate("aScratchPadNothingTypedHereIsSaved")}</span>
      {keywordFields ? (
        <span>
          {translate.rich("keywordFieldSavedUnder", {
            label: translate("appStoreLocalizations"),
            link: (text) => (
              <a
                href={`#${LOCALIZATIONS_SECTION_ID}`}
                className="text-foreground link-underline"
              >
                {text}
              </a>
            ),
          })}
        </span>
      ) : null}
    </p>
  );
}
