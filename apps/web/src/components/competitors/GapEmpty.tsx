import { useTranslations } from "next-intl";
import { GAP_TOP } from "@asobeast/shared";
import { EmptyState } from "@/components/ui/empty-state";
import { formatCountry } from "@/lib/format";
import type { GapEmpty as GapEmptyKind, GapTab } from "@/lib/gap-lists";
import { SECTION_EMPTY } from "./section-layout";

const TAB_EMPTY: Record<GapTab, { title: string; body?: string }> = {
  gaps: {
    title: "No keyword gaps right now.",
    body: `A competitor ranks in the top ${GAP_TOP} for none of the keywords you are missing.`,
  },
  winnable: { title: "No winnable gaps right now." },
  threats: { title: "No threats right now." },
  lead: { title: "You do not lead on any keyword yet." },
};

function notCompared(country: string): string {
  return country === ""
    ? "Your competitors have not been checked yet."
    : `Your competitors have not been checked in ${formatCountry(country)} yet.`;
}

export function GapEmpty({
  kind,
  tab,
  country,
}: {
  kind: GapEmptyKind;
  tab: GapTab;
  country: string;
}) {
  const translateCopy = useTranslations("storeAnalysis.gapEmptyCopy");
  const translate = useTranslations("storeAnalysis.competitors");
  if (kind === "noCompetitors") {
    return (
      <EmptyState
        className={SECTION_EMPTY}
        title={translate("addACompetitorToSeeGaps")}
        body={translateCopy("oneSearchServesEveryAppSoThis")}
        action={
          <a
            href="#competitor-search"
            className="text-dense font-medium link-underline"
          >
            {translate("addACompetitor")}
          </a>
        }
      />
    );
  }
  if (kind === "allDelisted") {
    return (
      <EmptyState
        className={SECTION_EMPTY}
        title={translate("everyCompetitorYouTrackIsDelisted")}
        body={translateCopy("thereIsNothingToCompareAgainstUntil")}
      />
    );
  }
  if (kind === "notCompared") {
    return (
      <EmptyState
        className={SECTION_EMPTY}
        title={notCompared(country)}
        body={translateCopy("theyAreComparedFromTheNextDaily")}
      />
    );
  }
  return <EmptyState className={SECTION_EMPTY} {...TAB_EMPTY[tab]} />;
}
