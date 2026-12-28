"use client";

import { useTranslations } from "next-intl";
import { Suspense, useMemo } from "react";
import { useQuery } from "@tanstack/react-query";
import { ChevronDown } from "lucide-react";
import { useQueryState, useQueryStates } from "nuqs";
import type { Store } from "@asobeast/shared";
import { Button } from "@/components/ui/button";
import {
  Card,
  CardContent,
  CardAction,
  CardHeader,
  CardTitle,
} from "@/components/ui/card";
import { InfoTip } from "@/components/ui/info-tip";
import {
  PANEL_ACTION,
  SECTION_CHEVRON,
  SECTION_TOGGLE,
} from "@/components/layout/panel-classes";
import { formatCountry } from "@/lib/format";
import { buildCombinations } from "@/lib/keyword-combinations";
import {
  appDetailOptions,
  keywordFieldOptions,
  keywordsOptions,
} from "@/lib/queries";
import {
  COMBINATION_URL_KEYS,
  combinationParsers,
  countryParser,
} from "@/lib/search-params";
import { cn } from "@/lib/utils";
import { CombinationsTable } from "./CombinationsTable";
import { KeywordCombinationsSkeleton } from "./skeletons";

const TITLE_ID = "keyword-combinations-title";

function UntrackedCount({
  id,
  store,
  homeCountry,
}: {
  id: string;
  store: Store;
  homeCountry: string;
}) {
  const translateKeywords = useTranslations("keywords");
  const { data: app } = useQuery(appDetailOptions(id));
  const { data: tracked } = useQuery(keywordsOptions(id, homeCountry));
  const { data: field } = useQuery({
    ...keywordFieldOptions(id),
    enabled: store === "APP_STORE",
  });
  const untracked = useMemo(() => {
    if (!app || !tracked || (store === "APP_STORE" && !field)) return null;
    const { combinations, truncated } = buildCombinations({
      listing: {
        store,
        snapshot: app.latestSnapshot,
        keywordField: field?.tracked.map((keyword) => keyword.text) ?? [],
      },
      tracked,
      market: homeCountry,
    });
    const count = combinations.filter(
      ({ status }) => status === "untracked",
    ).length;
    return { count, truncated };
  }, [app, tracked, field, store, homeCountry]);
  if (untracked === null) return null;
  return (
    <span className="numeric">
      {translateKeywords(
        untracked.truncated
          ? "atLeastUntrackedCombinations"
          : "untrackedCombinations",
        { quantity: untracked.count, count: String(untracked.count) },
      )}
    </span>
  );
}

export function KeywordCombinations({
  id,
  store,
  homeCountry,
  market,
  countUntracked,
}: {
  id: string;
  store: Store;
  homeCountry: string;
  market: string;
  countUntracked: boolean;
}) {
  const translateKeywords = useTranslations("keywords");
  const translate = useTranslations("keywords");
  const [params, setParams] = useQueryStates(combinationParsers, {
    urlKeys: COMBINATION_URL_KEYS,
  });
  const [, setCountry] = useQueryState("country", countryParser);
  const home = formatCountry(homeCountry);

  return (
    <Card>
      <CardHeader>
        <CardTitle asChild>
          <h2 id={TITLE_ID}>
            <button
              type="button"
              aria-expanded={params.open}
              onClick={() => void setParams({ open: !params.open })}
              className={SECTION_TOGGLE}
            >
              {translate("keywordCombinations")}
              <ChevronDown
                aria-hidden
                className={cn(SECTION_CHEVRON, !params.open && "-rotate-90")}
              />
            </button>
          </h2>
        </CardTitle>
        <CardAction className={PANEL_ACTION}>
          <InfoTip
            label={translate("aboutKeywordCombinations")}
            title={translate("keywordCombinations")}
            summary={translate("everyPhraseOfOneToThree")}
          />
        </CardAction>
      </CardHeader>
      {params.open ? (
        <CardContent
          role="region"
          aria-labelledby={TITLE_ID}
          className="flex flex-col gap-4"
        >
          <p className="text-body text-muted-foreground">
            {countUntracked && market === homeCountry ? (
              <UntrackedCount id={id} store={store} homeCountry={homeCountry} />
            ) : null}
            <span>
              {translateKeywords("listingCombinationDescription", {
                fields: translateKeywords(
                  store === "APP_STORE"
                    ? "iosCombinationFields"
                    : "playCombinationFields",
                ),
              })}
            </span>
          </p>
          {market === homeCountry ? (
            <Suspense fallback={<KeywordCombinationsSkeleton />}>
              <CombinationsTable
                id={id}
                store={store}
                homeCountry={homeCountry}
                params={params}
                setParams={setParams}
              />
            </Suspense>
          ) : (
            <div className="flex flex-wrap items-center justify-between gap-3">
              <p className="text-body text-muted-foreground">
                {translateKeywords("combinationHomeMarket", { home })}
              </p>
              <Button
                variant="outline"
                size="sm"
                onClick={() => void setCountry(null)}
              >
                {translateKeywords("switchCombinationMarket", { home })}
              </Button>
            </div>
          )}
        </CardContent>
      ) : null}
    </Card>
  );
}
