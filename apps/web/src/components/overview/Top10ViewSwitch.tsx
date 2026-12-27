"use client";

import { useTranslations } from "next-intl";
import { useQueryState } from "nuqs";
import { Tabs, TabsList, TabsOption } from "@/components/ui/tabs";
import {
  TOP10_VIEWS,
  top10ViewParser,
  type Top10View,
} from "@/lib/search-params";

const TOP10_VIEW_LABELS = {
  bands: "peerBands",
  peers: "peerAgainst",
} as const satisfies Record<Top10View, string>;

export function Top10ViewSwitch() {
  const t = useTranslations("appManagement.overview");
  const [view, setView] = useQueryState("top10", top10ViewParser);
  return (
    <Tabs
      value={view}
      onValueChange={(next) => {
        const chosen = TOP10_VIEWS.find((option) => option === next);
        if (chosen !== undefined) void setView(chosen);
      }}
    >
      <TabsList aria-label={t("peerChartTabs")} className="print:hidden">
        {TOP10_VIEWS.map((option) => (
          <TabsOption key={option} value={option}>
            {t(TOP10_VIEW_LABELS[option])}
          </TabsOption>
        ))}
      </TabsList>
    </Tabs>
  );
}
