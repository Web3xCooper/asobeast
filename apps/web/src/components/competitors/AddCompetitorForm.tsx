"use client";

import {
  useSetupTranslations,
  type SetupTranslate,
} from "@/components/onboarding/setup-translate";

import { useLocale } from "next-intl";

import { useTranslations } from "next-intl";
import { useState } from "react";
import type { ComponentProps, FormEvent } from "react";
import {
  useMutation,
  useQueryClient,
  useSuspenseQuery,
} from "@tanstack/react-query";
import { Loader2, Plus } from "lucide-react";
import { toast } from "sonner";
import {
  SOURCE_LOCALE,
  type Store,
  type StoreSearchResult,
} from "@asobeast/shared";
import { StoreSearchField } from "@/components/apps/StoreSearchField";
import { useFieldOutcome } from "@/components/apps/useFieldOutcome";
import { useStoreSearch } from "@/components/apps/useStoreSearch";
import { Button } from "@/components/ui/button";
import { addCompetitor, answerOf } from "@/lib/api";
import { storeLabel } from "@/lib/format";
import { appDetailOptions, invalidateCompetitorMutation } from "@/lib/queries";
import { busyRetry, noteWhileBusy } from "@/lib/query-retry";
import { useSingleFlight } from "@/lib/single-flight";

const STORE_URL_EXAMPLES: Record<Store, string> = {
  APP_STORE: "Focus Timer or https://apps.apple.com/us/app/name/id123456789",
  GOOGLE_PLAY:
    "Focus Timer or https://play.google.com/store/apps/details?id=com.example.app",
};

function localizedBusyNote(
  mutation: Parameters<typeof noteWhileBusy>[0],
  note: string | null,
  t: SetupTranslate,
  locale: string,
): string | null {
  if (
    locale === SOURCE_LOCALE ||
    !mutation.isPending ||
    mutation.failureCount === 0
  ) {
    return noteWhileBusy(mutation, note);
  }
  const wait = answerOf(mutation.failureReason)?.retryAfterSeconds ?? 0;
  return wait > 10 ? t("busyRetry", { count: wait }) : t("busyRetrySoon");
}

export function AddCompetitorForm({
  id,
  submitVariant = "default",
  showDisabledReason = false,
}: {
  id: string;
  submitVariant?: ComponentProps<typeof Button>["variant"];
  showDisabledReason?: boolean;
}) {
  const translateCopy = useTranslations("storeAnalysis.addCompetitorFormCopy");
  const t = useSetupTranslations();
  const locale = useLocale();
  const queryClient = useQueryClient();
  const { data: detail } = useSuspenseQuery(appDetailOptions(id));
  const [url, setUrl] = useState("");
  const outcome = useFieldOutcome(t("competitorApiUnreachable"));
  const search = useStoreSearch(detail.store, detail.country, url);

  const mutation = useMutation({
    ...busyRetry,
    mutationFn: (value: string) => addCompetitor(id, value),
    onSuccess: (competitor) => {
      invalidateCompetitorMutation(queryClient, id);
      setUrl("");
      toast.success(
        translateCopy("addedCompetitor", {
          name: competitor.name ?? t("genericCompetitor"),
        }),
      );
    },
    onError: outcome.fail,
  });
  const addOnce = useSingleFlight(mutation);
  const inert = mutation.isPending || url.trim() === "";

  function changeUrl(next: string) {
    outcome.clear();
    setUrl(next);
  }

  function add(value: string) {
    outcome.clear();
    addOnce(value);
  }

  function pick(result: StoreSearchResult) {
    add(result.storeAppId);
  }

  function submit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    if (inert) return;
    outcome.clear();
    const { input } = search;
    if (input.kind === "url") return add(url);
    if (input.kind === "invalid") return outcome.setError(input.message);
    const message = search.enterName(pick);
    if (message) outcome.setError(message);
  }

  return (
    <form onSubmit={submit}>
      <StoreSearchField
        id="competitor-search"
        label={translateCopy("competitorSearch", {
          store: storeLabel(detail.store),
        })}
        hint={translateCopy("typeANameToSearchOrPaste")}
        placeholder={
          locale === SOURCE_LOCALE
            ? STORE_URL_EXAMPLES[detail.store]
            : t(
                detail.store === "APP_STORE"
                  ? "competitorSearchPlaceholderAppStore"
                  : "competitorSearchPlaceholderGooglePlay",
              )
        }
        store={detail.store}
        country={detail.country}
        value={url}
        onChange={changeUrl}
        onPick={pick}
        search={search}
        error={outcome.error}
        note={localizedBusyNote(mutation, outcome.note, t, locale)}
      >
        <Button
          type="submit"
          variant={submitVariant}
          aria-disabled={inert || undefined}
        >
          {mutation.isPending ? <Loader2 className="animate-spin" /> : <Plus />}
          {mutation.isPending
            ? translateCopy("adding")
            : translateCopy("addCompetitor")}
        </Button>
      </StoreSearchField>
      {showDisabledReason && inert ? (
        <p className="mt-1 text-caption text-muted-foreground">
          {t(
            mutation.isPending ? "addingInProgress" : "competitorInputRequired",
          )}
        </p>
      ) : null}
    </form>
  );
}
