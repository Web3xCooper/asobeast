import { englishSetup, type SetupTranslate } from "./setup-translate";
import {
  canCompleteSetup,
  stepStates,
  type AppSetupState,
  type SetupCounts,
  SETUP_KEYWORD_TARGET,
  SETUP_STEPS,
  SOURCE_LOCALE,
  type AppSetupSummary,
  type PortfolioApp,
  type SetupStep,
  type SetupStepProgress,
  type SetupStepState,
  type Store,
} from "@asobeast/shared";
import { formatCountryForLocale, formatList, formatNumber } from "@/lib/format";
import { currentLocale } from "@/i18n/current-locale";
import { momentPart, type Phrase } from "@/lib/moment-phrase";

export const STEP_TITLES: Record<SetupStep, string> = {
  competitors: "Pick competitors",
  keywords: "Track keywords",
  countries: "Add countries",
};

const TITLE_KEYS = {
  competitors: "titleCompetitors",
  keywords: "titleKeywords",
  countries: "titleCountries",
} as const;

export const keywordsStepDescription = (
  store: Store,
  t: SetupTranslate = englishSetup,
): string =>
  t(
    store === "APP_STORE"
      ? "keywordsDescriptionAppStore"
      : "keywordsDescriptionGooglePlay",
    { target: SETUP_KEYWORD_TARGET },
  );

export const nextLabel = (step: SetupStep): string =>
  STEP_TITLES[step].toLowerCase();

export function progressSentence(
  name: string | null,
  progress: SetupStepProgress,
  t: SetupTranslate = englishSetup,
  locale?: string,
): string {
  const values = {
    name: name ?? t("thisApp"),
    done: progress.done,
    total: progress.total,
  };
  if (progress.next === null) return t("bannerProgressReady", values);
  return t("bannerProgressNext", {
    ...values,
    next:
      locale === undefined || locale === SOURCE_LOCALE
        ? nextLabel(progress.next)
        : t(TITLE_KEYS[progress.next]),
  });
}

export const progressPercent = ({ done, total }: SetupStepProgress): number =>
  total === 0 ? 0 : (done / total) * 100;

export const progressValueLabel = (
  { done, total }: SetupStepProgress,
  t: SetupTranslate = englishSetup,
) => t("progressValue", { done, total });

const isUnsettled = (state: SetupStepState): boolean =>
  state === "open" || state === "loading";

export function completionHint(
  states: Record<SetupStep, SetupStepState>,
  t: SetupTranslate = englishSetup,
  locale?: string,
): string | null {
  const left = SETUP_STEPS.filter((step) => isUnsettled(states[step]));
  const english = locale === undefined || locale === SOURCE_LOCALE;
  return left.length === 0
    ? null
    : t("finishOrSkip", {
        steps: formatList(
          left.map((step) => (english ? nextLabel(step) : t(TITLE_KEYS[step]))),
          locale,
        ),
      });
}

export function completedFacts(
  {
    competitors,
    keywords,
    home,
    markets,
    completedAt,
  }: {
    competitors: number | null;
    keywords: number | null;
    home: string;
    markets: number;
    completedAt: string | null;
  },
  t: SetupTranslate = englishSetup,
  locale?: string,
): Phrase[] {
  const facts: (Phrase | null)[] = [
    competitors === null
      ? null
      : [
          t("factCompetitors", {
            count: competitors,
            value: formatNumber(competitors, locale),
          }),
        ],
    keywords === null
      ? null
      : [
          t("factKeywords", {
            count: keywords,
            value: formatNumber(keywords, locale),
            market: formatCountryForLocale(home, locale ?? currentLocale()),
          }),
        ],
    [
      t("factMarkets", {
        count: markets,
        value: formatNumber(markets, locale),
      }),
    ],
    completedAt === null
      ? null
      : [t("completedPrefix"), momentPart(completedAt, "dayMonth")],
  ];
  return facts.filter((fact) => fact !== null);
}

export function setupCompletion(
  setup: Pick<
    AppSetupState,
    "status" | "selectedMarkets" | "skipped" | "countriesReviewed"
  >,
  counts: SetupCounts,
): { completable: boolean; remaining: SetupStep[] } {
  const reviewed = {
    ...setup,
    countriesReviewed:
      setup.countriesReviewed || setup.selectedMarkets.length > 0,
  };
  const states = stepStates(reviewed, counts);
  return {
    completable: canCompleteSetup(reviewed, counts),
    remaining: SETUP_STEPS.filter(
      (step) => states[step] === "open" || states[step] === "loading",
    ),
  };
}

export const activeKeywordCount = (
  keywords: readonly { active: boolean }[],
): number => keywords.filter((keyword) => keyword.active).length;

export type AppInSetup = PortfolioApp & { setup: AppSetupSummary };

const isInSetup = (app: PortfolioApp): app is AppInSetup =>
  app.setup?.status === "in_progress";

const touchedAt = (app: AppInSetup): number => {
  const time = Date.parse(app.setup.updatedAt ?? "");
  return Number.isNaN(time) ? 0 : time;
};

const byLastTouched = (left: AppInSetup, right: AppInSetup): number => {
  const [first, second] = [touchedAt(left), touchedAt(right)];
  if (first === second) return 0;
  return first > second ? -1 : 1;
};

export function bannerApps(
  apps: readonly PortfolioApp[],
): { app: AppInSetup; more: number } | null {
  const [app, ...rest] = apps.filter(isInSetup).sort(byLastTouched);
  return app ? { app, more: rest.length } : null;
}
