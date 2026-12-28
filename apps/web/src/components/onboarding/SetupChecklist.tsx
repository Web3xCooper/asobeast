"use client";

import {
  useSetupTranslations,
  type SetupTranslate,
} from "@/components/onboarding/setup-translate";

import { useLocale } from "next-intl";
import {
  useIsMutating,
  useQueries,
  useQuery,
  useSuspenseQuery,
} from "@tanstack/react-query";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { useQueryState } from "nuqs";
import { useEffect, useRef, useState } from "react";
import { ChevronDown } from "lucide-react";
import {
  SETUP_KEYWORD_TARGET,
  SETUP_STEPS,
  stepStates,
  type AppDetail,
  type AppSetupState,
  type SetupCounts,
  type SetupStep,
} from "@asobeast/shared";
import { GoalPicker } from "@/components/checklist/GoalPicker";
import { Button } from "@/components/ui/button";
import { armFocusHandoff, useFocusClaim } from "@/lib/focus-handoff";
import { formatList, formatNumber } from "@/lib/format";
import {
  appDetailOptions,
  keywordsOptions,
  marketSuggestionsOptions,
  setupKey,
} from "@/lib/queries";
import { setupStepParser } from "@/lib/search-params";
import { SetupActions } from "./SetupActions";
import { SetupChecklistSkeleton } from "./SetupChecklistSkeleton";
import { activeKeywordCount, setupCompletion } from "./setup-progress";
import { CompetitorsStep, CountriesStep, KeywordsStep } from "./setup-steps";
import { SetupProgress, SetupStepNav, STEP_TITLE_KEYS } from "./SetupProgress";
import { CompletedStatus } from "./SetupCompleted";
import { SetupStatusPanel } from "./SetupStatusPanel";
import {
  beginSetup,
  finishSetup,
  selectMarket,
  skipStep,
  type SetupTransition,
} from "./setup-transitions";
import { useFirstRunDiscovery } from "./use-first-run-discovery";
import { useSetup } from "./use-setup";
import { useSetupCounts } from "./use-setup-counts";

type Apply = (
  transition: SetupTransition,
  onSaved?: () => void,
  onFailed?: () => void,
) => void;
type LiveQuery = { data: unknown; isError: boolean; refetch: () => unknown };

const COLUMN = "mx-auto flex w-full min-w-0 max-w-[52rem] flex-col gap-6";

const SETUP_VIEW_FOCUS_KEY = "setup.view";

export function SetupChecklist({ id }: { id: string }) {
  return <SetupEntry key={id} id={id} />;
}

function GoalSection() {
  const t = useSetupTranslations();
  return (
    <details className="group rounded-lg border bg-card px-4 py-3">
      <summary className="flex items-center justify-between gap-2 rounded-sm text-dense font-medium outline-none focus-visible:ring-2 focus-visible:ring-ring">
        <span>{t("goalSection")}</span>
        <ChevronDown
          aria-hidden="true"
          className="size-4 text-muted-foreground group-open:rotate-180"
        />
      </summary>
      <div className="pt-4">
        <GoalPicker />
      </div>
    </details>
  );
}

function SetupEntry({ id }: { id: string }) {
  const { data: app } = useSuspenseQuery(appDetailOptions(id));
  const { setup, apply } = useSetup(id);
  const [, setStep] = useQueryState("step", setupStepParser);
  const attempted = useRef(false);
  const [startFailed, setStartFailed] = useState(false);

  useEffect(() => {
    if (setup.status !== "not_started" || attempted.current) return;
    attempted.current = true;
    const transition = beginSetup(app.country);
    if (transition(setup)) {
      apply(transition, undefined, () => setStartFailed(true));
    }
  }, [app.country, apply, setup]);

  const start = () => {
    attempted.current = true;
    setStartFailed(false);
    void setStep(null);
    armFocusHandoff(SETUP_VIEW_FOCUS_KEY);
    apply(beginSetup(app.country), undefined, () => setStartFailed(true));
  };

  if (setup.status === "in_progress") {
    return <ActiveSetup app={app} setup={setup} apply={apply} />;
  }
  if (setup.status === "not_started") {
    return startFailed || !beginSetup(app.country)(setup) ? (
      <div className={COLUMN}>
        <StartFailure app={app} onRetry={start} />
      </div>
    ) : (
      <SetupChecklistSkeleton />
    );
  }
  return (
    <div className={COLUMN}>
      <StatusPanel app={app} setup={setup} onStart={start} />
      <GoalSection />
    </div>
  );
}

function StartFailure({
  app,
  onRetry,
}: {
  app: AppDetail;
  onRetry: () => void;
}) {
  const t = useSetupTranslations();
  return (
    <SetupStatusPanel
      title={t("startSetupForThisApp")}
      sentence={t("startFailed")}
      actions={
        <>
          <Button onClick={onRetry}>{t("retry")}</Button>
          <Button asChild variant="outline">
            <Link href={`/apps/${app.id}`}>{t("overviewLink")}</Link>
          </Button>
        </>
      }
    />
  );
}

function StatusPanel({
  app,
  setup,
  onStart,
}: {
  app: AppDetail;
  setup: AppSetupState;
  onStart: () => void;
}) {
  const t = useSetupTranslations();
  if (setup.status === "completed") {
    return <CompletedStatus app={app} setup={setup} onRestart={onStart} />;
  }
  return (
    <SetupStatusPanel
      title={t("setupDismissed")}
      sentence={t("dismissedDescription")}
      actions={
        <>
          <RestartButton onRestart={onStart} />
          <Button asChild variant="outline">
            <Link href={`/apps/${app.id}`}>{t("overviewLink")}</Link>
          </Button>
        </>
      }
    />
  );
}

function RestartButton({ onRestart }: { onRestart: () => void }) {
  const t = useSetupTranslations();
  const claimFocus = useFocusClaim(SETUP_VIEW_FOCUS_KEY);
  return (
    <Button ref={claimFocus} onClick={onRestart}>
      {t("restartSetup")}
    </Button>
  );
}

function ActiveSetup({
  app,
  setup,
  apply,
}: {
  app: AppDetail;
  setup: AppSetupState;
  apply: Apply;
}) {
  const t = useSetupTranslations();
  const locale = useLocale();
  const router = useRouter();
  const claimFocus = useFocusClaim(SETUP_VIEW_FOCUS_KEY);
  const top = useRef<HTMLDivElement>(null);
  const { competitors, homeKeywords, counts } = useSetupCounts(app);
  const collecting = useFirstRunDiscovery(app.id);
  const saving = useIsMutating({ mutationKey: setupKey(app.id) }) > 0;
  const [requested, setRequested] = useQueryState("step", setupStepParser);
  const suggestions = useQuery({
    ...marketSuggestionsOptions(app.id),
    retry: false,
  });
  const keywordQueries = useQueries({
    queries: setup.selectedMarkets.map((market) =>
      keywordsOptions(app.id, market),
    ),
  });
  const countQueries: LiveQuery[] = [competitors, homeKeywords];
  const keywordCounts = setup.selectedMarkets.map((market, index) => {
    const keywords = keywordQueries[index]?.data;
    return {
      market,
      active: keywords ? activeKeywordCount(keywords) : null,
      error: keywordQueries[index]?.isError ?? false,
    };
  });
  const ready = countQueries.every((query) => query.data !== undefined);
  const failed = countQueries.some((query) => query.isError);
  const states = stepStates(setup, counts);
  const current: SetupStep = requested ?? "competitors";
  const index = SETUP_STEPS.indexOf(current);
  const completion = setupCompletion(setup, counts);

  const go = (step: SetupStep) => {
    void setRequested(step, { history: "replace" });
    requestAnimationFrame(() => {
      document.getElementById(`setup-${step}`)?.focus({ preventScroll: true });
      const element = top.current;
      if (element && element.getBoundingClientRect().top < 0) {
        element.scrollIntoView({ block: "start" });
      }
    });
  };
  const next = SETUP_STEPS[index + 1];
  const previous = SETUP_STEPS[index - 1];
  const openOverview = () => router.push(`/apps/${app.id}`);

  const finish = (remaining: readonly SetupStep[] = []) => {
    if (saving) return;
    apply(finishSetup(remaining), openOverview);
  };

  const skip = () => {
    if (saving) return;
    if (next) {
      apply(skipStep(current, true), () => go(next));
      return;
    }
    if (completion.remaining.every((step) => step === "countries")) {
      finish(["countries"]);
    } else {
      apply(skipStep("countries", true));
    }
  };

  const step = (name: SetupStep) => ({
    state: states[name],
    onSkip: (skipped: boolean) => apply(skipStep(name, skipped)),
  });

  const hint = wizardHint({
    current,
    states,
    counts,
    completion,
    hasMarkets: setup.selectedMarkets.length > 0,
    t,
    locale,
  });

  return (
    <div className="@container/setup">
      <div ref={top} className={`${COLUMN} scroll-mt-20`}>
        <SetupProgress name={app.name} headingRef={claimFocus} />
        <SetupStepNav
          states={states}
          current={current}
          hasMarkets={setup.selectedMarkets.length > 0}
          onSelect={go}
        />
        <div className="min-w-0" hidden={current !== "competitors"}>
          <CompetitorsStep
            {...step("competitors")}
            appId={app.id}
            competitors={competitors.data ?? null}
            error={competitors.isError}
            collecting={collecting}
          />
        </div>
        <div className="min-w-0" hidden={current !== "keywords"}>
          <KeywordsStep
            {...step("keywords")}
            appId={app.id}
            store={app.store}
            homeMarket={app.country}
            tracked={homeKeywords.data ?? null}
            error={homeKeywords.isError}
          />
        </div>
        <div className="min-w-0" hidden={current !== "countries"}>
          <CountriesStep
            {...step("countries")}
            appId={app.id}
            store={app.store}
            homeMarket={app.country}
            counts={keywordCounts}
            suggestions={suggestions.data ?? null}
            onSelect={(market, selected) =>
              apply(selectMarket(market, selected))
            }
          />
        </div>
        <SetupActions
          appId={app.id}
          current={current}
          canSkip={states[current] === "open"}
          ready={ready}
          failed={failed}
          completable={ready && completion.completable}
          canSkipRemaining={
            setup.selectedMarkets.length > 0 &&
            !completion.completable &&
            (ready || failed)
          }
          saving={saving}
          hint={hint}
          onRetry={() => {
            for (const query of countQueries.concat(keywordQueries)) {
              if (query.isError) void query.refetch();
            }
          }}
          onPrevious={() => {
            if (previous) go(previous);
          }}
          onSkip={skip}
          onNext={() => {
            if (next) go(next);
          }}
          onComplete={() => finish()}
          onSkipRemaining={() => finish(completion.remaining)}
        />
        <GoalSection />
      </div>
    </div>
  );
}

function wizardHint({
  current,
  states,
  counts,
  completion,
  hasMarkets,
  t,
  locale,
}: {
  current: SetupStep;
  states: ReturnType<typeof stepStates>;
  counts: SetupCounts;
  completion: ReturnType<typeof setupCompletion>;
  hasMarkets: boolean;
  t: SetupTranslate;
  locale: string;
}): string {
  if (current === "countries") {
    if (!hasMarkets) return t("hintNoMarkets");
    if (completion.completable) return t("hintCountries");
    return t("hintFinishMissing", {
      steps: formatList(
        completion.remaining.map((step) => t(STEP_TITLE_KEYS[step])),
        locale,
      ),
    });
  }
  const state = states[current];
  if (state === "done" || state === "skipped") return t("hintNextReady");
  if (state === "loading") return t("stateLoading");
  if (current === "competitors") return t("hintCompetitors");
  return t("hintKeywords", {
    count: formatNumber(
      Math.max(0, SETUP_KEYWORD_TARGET - (counts.keywords ?? 0)),
      locale,
    ),
    target: formatNumber(SETUP_KEYWORD_TARGET, locale),
  });
}
