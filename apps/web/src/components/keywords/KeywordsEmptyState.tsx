import type { ReactNode } from "react";
import { useLocale, useTranslations } from "next-intl";
import { Button } from "@/components/ui/button";
import { EmptyState } from "@/components/ui/empty-state";
import { formatCountryForLocale } from "@/lib/format";

export function KeywordsEmptyState({
  country,
  onFindKeywords,
  extraAction,
}: {
  country: string;
  extraAction?: ReactNode;
  onFindKeywords?: (leaving: HTMLElement) => void;
}) {
  const t = useTranslations("keywords");
  const locale = useLocale();
  return (
    <EmptyState
      title={t("trackedEmpty", {
        market: formatCountryForLocale(country, locale),
      })}
      body={t("trackedEmptyBody")}
      action={
        <div className="flex flex-wrap justify-center gap-3">
          {onFindKeywords ? (
            <Button
              variant="outline"
              size="sm"
              onClick={(event) => onFindKeywords(event.currentTarget)}
            >
              {t("findKeywordsToTrack")}
            </Button>
          ) : null}
          {extraAction}
        </div>
      }
    />
  );
}
