"use client";

import { useTranslations } from "next-intl";
import { Tabs, TabsList, TabsOption } from "@/components/ui/tabs";
import {
  RANKINGS_VIEWS,
  rankingsViewParser,
  type RankingsView,
} from "@/lib/search-params";

const VIEW_LABELS: Record<RankingsView, string> = {
  chart: "Chart",
  days: "By day",
  compare: "Compare",
};

export function PositionsViewTabs({
  value,
  onChange,
}: {
  value: RankingsView;
  onChange: (view: RankingsView | null) => void;
}) {
  const translate = useTranslations("storeAnalysis.rankings");
  return (
    <Tabs
      value={value}
      onValueChange={(next) => onChange(rankingsViewParser.parse(next))}
    >
      <TabsList
        aria-label={translate("positionsView")}
        className="print:hidden"
      >
        {RANKINGS_VIEWS.map((view) => (
          <TabsOption key={view} value={view}>
            {VIEW_LABELS[view]}
          </TabsOption>
        ))}
      </TabsList>
    </Tabs>
  );
}
