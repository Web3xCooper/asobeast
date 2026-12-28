"use client";

import { useSetupTranslations } from "@/components/onboarding/setup-translate";

import { useQuery } from "@tanstack/react-query";
import type { Store, TrackedKeywordItem } from "@asobeast/shared";
import { FreeImportButton } from "@/components/apptweak/FreeImport";
import { RefreshButton } from "@/components/apptweak/RefreshButton";
import { SavedData } from "@/components/apptweak/SavedData";
import { useAuth } from "@/components/auth/use-auth";
import { appTweakConnectionOptions, appTweakDataOptions } from "@/lib/queries";

const SUGGESTIONS = ["suggested_keywords"] as const;
const NO_KEYWORDS: readonly TrackedKeywordItem[] = [];

function SavedSuggestions({
  appId,
  country,
  connectionId,
  tracked,
}: {
  appId: string;
  country: string;
  connectionId: string;
  tracked: readonly TrackedKeywordItem[];
}) {
  const t = useSetupTranslations();
  const data = useQuery(
    appTweakDataOptions({ appId, country, limit: 15 }, connectionId),
  );
  if (!data.data?.items.length) return null;
  return (
    <details className="w-full">
      <summary className="w-fit rounded-sm text-dense text-foreground link-underline outline-none focus-visible:ring-2 focus-visible:ring-ring">
        <span>{t("apptweakSavedSuggestions")}</span>
      </summary>
      <div className="mt-3 max-h-80 overflow-y-auto">
        <SavedData appId={appId} country={country} keywords={tracked} />
      </div>
    </details>
  );
}

export function SetupAppTweak({
  appId,
  step,
  store,
  country,
  tracked = NO_KEYWORDS,
}: {
  appId: string;
  step: "competitors" | "keywords";
  store?: Store;
  country?: string;
  tracked?: readonly TrackedKeywordItem[];
}) {
  const t = useSetupTranslations();
  const { isOwner } = useAuth();
  const connection = useQuery({
    ...appTweakConnectionOptions,
    enabled: isOwner,
  });
  const current = connection.data?.connection;
  if (
    !isOwner ||
    !connection.data?.available ||
    !current ||
    current.status !== "active"
  ) {
    return null;
  }
  return (
    <section
      aria-label="AppTweak"
      className="flex flex-col gap-3 rounded-lg border bg-muted px-4 py-3 print:hidden"
    >
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div className="flex min-w-0 flex-1 basis-60 flex-col gap-1">
          <h4 className="text-dense font-medium">
            <span>AppTweak</span>
          </h4>
          <p className="text-caption text-muted-foreground">
            {t(
              step === "competitors"
                ? "apptweakCompetitorsHint"
                : "apptweakKeywordsHint",
            )}
          </p>
        </div>
        <div className="flex flex-wrap items-center gap-2">
          <FreeImportButton
            label={t(
              step === "competitors"
                ? "apptweakImportCompetitors"
                : "apptweakImportKeywords",
            )}
          />
          {step === "keywords" && store && country ? (
            <RefreshButton
              scopes={[
                {
                  appId,
                  keywords: tracked
                    .filter((keyword) => keyword.active)
                    .map((keyword) => keyword.text),
                },
              ]}
              store={store}
              country={country}
              allowed={SUGGESTIONS}
              customLabel={t("apptweakSuggestKeywords")}
            />
          ) : null}
        </div>
      </div>
      {step === "keywords" && country ? (
        <SavedSuggestions
          appId={appId}
          country={country}
          connectionId={current.id}
          tracked={tracked}
        />
      ) : null}
    </section>
  );
}
