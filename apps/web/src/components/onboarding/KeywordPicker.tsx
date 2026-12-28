"use client";

import { useSetupTranslations } from "@/components/onboarding/setup-translate";

import { useState } from "react";
import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import { Loader2, Plus } from "lucide-react";
import { toast } from "sonner";
import {
  SETUP_KEYWORD_TARGET,
  type TrackedKeywordItem,
} from "@asobeast/shared";
import {
  SuggestionList,
  suggestionListState,
} from "@/components/keywords/SuggestionList";
import {
  NOTHING_TICKED,
  withTick,
} from "@/components/keywords/suggestion-selection";
import { Button } from "@/components/ui/button";
import { Tabs, TabsList, TabsOption } from "@/components/ui/tabs";
import { addKeywords, ApiError } from "@/lib/api";
import {
  invalidateKeywordMutation,
  pickerSuggestionsOptions,
} from "@/lib/queries";
import { useSingleFlight } from "@/lib/single-flight";
import { activeKeywordCount } from "./setup-progress";
import {
  isPickerStrategy,
  PICKER_STRATEGIES,
  remainingToTarget,
  type PickerStrategy,
} from "./keyword-picker";

export function KeywordPicker({
  appId,
  country,
  tracked,
}: {
  appId: string;
  country: string;
  tracked: TrackedKeywordItem[];
}) {
  const t = useSetupTranslations();
  const queryClient = useQueryClient();
  const [strategy, setStrategy] = useState<PickerStrategy>("metadata");
  const [selected, setSelected] = useState(NOTHING_TICKED);
  const suggestions = useQuery(
    pickerSuggestionsOptions(appId, strategy, country),
  );
  const track = useMutation({
    mutationFn: (texts: string[]) => addKeywords(appId, texts, country),
    onSuccess: (_items, texts) => {
      invalidateKeywordMutation(queryClient, appId);
      setSelected(NOTHING_TICKED);
      toast.success(t("trackingSelected", { count: texts.length }));
    },
    onError: (error) =>
      toast.error(
        error instanceof ApiError
          ? error.envelope.message
          : t("trackSelectedFailed"),
      ),
  });
  const trackOnce = useSingleFlight(track);
  const trackedTexts = new Set(tracked.map((keyword) => keyword.text));
  const remaining = remainingToTarget(
    activeKeywordCount(tracked),
    SETUP_KEYWORD_TARGET,
  );
  const toggle = (text: string, on: boolean) =>
    setSelected((current) => withTick(current, text, on));

  return (
    <div className="flex flex-col gap-3">
      <Tabs
        value={strategy}
        onValueChange={(value) => {
          if (!isPickerStrategy(value)) return;
          setStrategy(value);
          setSelected(NOTHING_TICKED);
        }}
      >
        <TabsList scrollable>
          {PICKER_STRATEGIES.map((value) => (
            <TabsOption key={value} value={value}>
              {t(value === "metadata" ? "pickerMetadata" : "pickerSearch")}
            </TabsOption>
          ))}
        </TabsList>
      </Tabs>
      <SuggestionList
        strategy={strategy}
        state={suggestionListState(suggestions)}
        trackedTexts={trackedTexts}
        action={{ kind: "select", selected, onToggle: toggle }}
        onRetry={() => void suggestions.refetch()}
      />
      <div className="flex flex-wrap items-center gap-3">
        <Button
          variant="outline"
          aria-disabled={selected.size === 0 || track.isPending || undefined}
          onClick={() => {
            if (selected.size > 0 && !track.isPending) trackOnce([...selected]);
          }}
        >
          {track.isPending ? <Loader2 className="animate-spin" /> : <Plus />}
          {selected.size === 0
            ? t("trackSelected")
            : t("trackSelectedCount", { count: selected.size })}
        </Button>
        {remaining > 0 ? (
          <span className="text-caption text-muted-foreground">
            {t("remainingKeywords", {
              count: remaining,
              target: SETUP_KEYWORD_TARGET,
            })}
          </span>
        ) : null}
        {selected.size === 0 || track.isPending ? (
          <span className="basis-full text-caption text-muted-foreground">
            {t(track.isPending ? "trackingInProgress" : "selectKeywordsHint")}
          </span>
        ) : null}
      </div>
    </div>
  );
}
