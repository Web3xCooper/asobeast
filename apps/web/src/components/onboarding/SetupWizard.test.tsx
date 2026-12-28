import { Suspense, type ReactNode } from "react";
import {
  APPTWEAK_BUDGET_DEFAULTS,
  SIMPLIFIED_CHINESE_LOCALE,
  SOURCE_LOCALE,
  type AppSetupState,
  type Locale,
} from "@asobeast/shared";
import { QueryClient, QueryClientProvider } from "@tanstack/react-query";
import { NextIntlClientProvider } from "next-intl";
import { renderToStaticMarkup } from "react-dom/server";
import { beforeEach, describe, expect, it, vi } from "vitest";
import english from "../../../messages/en/setup.json";
import chinese from "../../../messages/zh-CN/setup.json";
import commonEn from "../../../messages/en/common.json";
import commonZh from "../../../messages/zh-CN/common.json";
import apptweakEn from "../../../messages/en/apptweak.json";
import apptweakZh from "../../../messages/zh-CN/apptweak.json";
import { TooltipProvider } from "@/components/ui/tooltip";
import {
  appDetailOptions,
  appTweakBudgetOptions,
  appTweakConnectionOptions,
  appTweakDataOptions,
  competitorsOptions,
  firstRunOptions,
  keywordsOptions,
  marketSuggestionsOptions,
  setupKey,
} from "@/lib/queries";
import { SetupChecklist } from "./SetupChecklist";
import { setupCompletion } from "./setup-progress";
import { applySetupPatch, finishSetup } from "./setup-transitions";
import { stepStatusKey } from "./SetupProgress";

const view = vi.hoisted(() => ({
  step: null as string | null,
  paid: vi.fn(),
}));

vi.mock("next/navigation", () => ({
  useRouter: () => ({ push: vi.fn() }),
  usePathname: () => "/apps/app-1/setup",
}));
vi.mock("nuqs", async (original) => ({
  ...(await original<typeof import("nuqs")>()),
  useQueryState: () => [view.step, vi.fn()],
}));
vi.mock("@/components/auth/use-auth", () => ({
  useAuth: () => ({ isOwner: true, authenticated: true }),
}));
vi.mock("@/components/checklist/GoalPicker", () => ({
  GoalPicker: () => null,
}));
vi.mock("@/components/competitors/AddCompetitorForm", () => ({
  AddCompetitorForm: () => null,
}));
vi.mock("./DiscoveredApps", () => ({ DiscoveredApps: () => null }));
vi.mock("./FirstDiscoveries", () => ({ FirstDiscoveries: () => null }));
vi.mock("./KeywordPicker", () => ({ KeywordPicker: () => null }));
vi.mock("./SuggestedMarkets", () => ({
  SuggestedMarkets: () => null,
  MarketCostTip: () => null,
}));
vi.mock("@/components/CountrySelect", () => ({ CountrySelect: () => null }));
vi.mock("@/lib/api/apptweak", async (original) => {
  const actual = await original<typeof import("@/lib/api/apptweak")>();
  return {
    ...actual,
    appTweakApi: {
      ...actual.appTweakApi,
      estimate: view.paid,
      fetch: view.paid,
    },
  };
});

const initial: AppSetupState = {
  appId: "app-1",
  status: "in_progress",
  skipped: [],
  countriesReviewed: false,
  selectedMarkets: ["us"],
  completedAt: null,
  updatedAt: null,
};

function render({
  setup = {},
  locale = SIMPLIFIED_CHINESE_LOCALE as Locale,
  connected = false,
  competitors = 0,
  keywords = 0,
}: {
  setup?: Partial<AppSetupState>;
  locale?: Locale;
  connected?: boolean;
  competitors?: number;
  keywords?: number;
} = {}): string {
  const client = new QueryClient({
    defaultOptions: { queries: { retry: false, staleTime: Infinity } },
  });
  const seed = (key: readonly unknown[], data: unknown) =>
    client.setQueryData(key, data);
  seed(appDetailOptions("app-1").queryKey, {
    id: "app-1",
    name: "Focus Timer",
    store: "APP_STORE",
    country: "us",
    competitors: [],
  });
  seed(setupKey("app-1"), { ...initial, ...setup });
  seed(
    competitorsOptions("app-1").queryKey,
    Array.from({ length: competitors }, (_, index) => ({
      id: String(index),
      name: index === 0 ? null : "Rival",
      latestSnapshot: null,
    })),
  );
  seed(
    keywordsOptions("app-1", "us").queryKey,
    Array.from({ length: keywords }, (_, index) => ({
      keywordId: String(index),
      text: "keyword " + String(index),
      active: true,
    })),
  );
  seed(marketSuggestionsOptions("app-1").queryKey, {
    suggestions: [],
    languages: [],
  });
  seed(firstRunOptions("app-1").queryKey, { stages: [] });
  seed(appTweakConnectionOptions.queryKey, {
    available: true,
    connection: connected ? { id: "connection", status: "active" } : null,
  });
  seed(appTweakBudgetOptions.queryKey, {
    settings: { ...APPTWEAK_BUDGET_DEFAULTS },
    balance: null,
  });
  seed(
    appTweakDataOptions(
      { appId: "app-1", country: "us", limit: 15 },
      "connection",
    ).queryKey,
    { items: [] },
  );
  const zh = locale === SIMPLIFIED_CHINESE_LOCALE;
  const errors: unknown[] = [];
  const child: ReactNode = (
    <NextIntlClientProvider
      locale={locale}
      timeZone="UTC"
      messages={{
        common: (zh ? commonZh : commonEn) as typeof commonEn,
        setup: (zh ? chinese : english) as typeof english,
        apptweak: (zh ? apptweakZh : apptweakEn) as typeof apptweakEn,
      }}
      onError={(error) => errors.push(error)}
    >
      <QueryClientProvider client={client}>
        <TooltipProvider>
          <Suspense fallback={null}>
            <SetupChecklist id="app-1" />
          </Suspense>
        </TooltipProvider>
      </QueryClientProvider>
    </NextIntlClientProvider>
  );
  const html = renderToStaticMarkup(child);
  expect(errors).toEqual([]);
  client.clear();
  return html;
}

beforeEach(() => {
  view.step = null;
  view.paid.mockClear();
});

describe("setup wizard", () => {
  it("shows three Chinese steps and focuses the first one", () => {
    const html = render({ setup: { skipped: ["keywords"] } });
    expect(html).toContain("设置 Focus Timer");
    expect(html).toContain("1. 竞品");
    expect(html).toContain("2. 关键词");
    expect(html).toContain("3. 国家/地区");
    expect(html).toContain("进行中");
    expect(html).toContain("已跳过");
    expect(html).toContain("下一步");
    expect(html).toContain("跳过此步");
    expect(html).toContain('href="/apps/app-1"');
    expect(html).toMatch(
      /<div class="min-w-0"><div[^>]*id="setup-competitors"/,
    );
    expect(html).toMatch(
      /<div class="min-w-0" hidden=""><div[^>]*id="setup-keywords"/,
    );
    expect(html).not.toContain("rail-steps");
    expect(html).not.toContain("AppTweak");
  });

  it("opens the first step automatically without a start screen", () => {
    const html = render({ setup: { status: "not_started" } });
    expect(html).toContain("正在加载设置向导");
    expect(html).not.toContain("开始设置此应用");
  });

  it("explains unfinished steps and offers to skip them on the last step", () => {
    view.step = "countries";
    const html = render();
    expect(html).toContain("美国");
    expect(html).toContain("完成设置前，还需完成或跳过");
    expect(html).toContain("跳过未完成步骤并完成");
    expect(html).toContain("完成并进入应用概览");
    expect(html).toContain("稍后再说 / 进入应用概览");
    expect(html).not.toContain("已确认国家或地区");
  });

  it("allows finishing with the default home country", () => {
    view.step = "countries";
    const counts = { competitors: 1, keywords: 10 };
    expect(setupCompletion(initial, counts)).toEqual({
      completable: true,
      remaining: [],
    });
    expect(finishSetup()(initial)).toEqual({
      status: "completed",
      countriesReviewed: true,
    });
    const html = render({
      locale: SOURCE_LOCALE,
      competitors: 1,
      keywords: 10,
    });
    expect(html).toContain("United States");
    expect(html).toContain("1 tracked: Unnamed app");
    expect(html).not.toContain("Skip remaining steps and finish");
  });

  it("skips only the remaining steps and keeps completed ones", () => {
    const state = { ...initial, skipped: ["keywords" as const] };
    const completion = setupCompletion(state, {
      competitors: 0,
      keywords: 2,
    });
    expect(completion.remaining).toEqual(["competitors"]);
    const patch = finishSetup(completion.remaining)(state);
    expect(patch).toEqual({
      status: "completed",
      countriesReviewed: true,
      skipped: ["competitors", "keywords"],
    });
    expect(
      applySetupPatch(state, patch!, new Date("2026-12-28T00:00:00Z")).status,
    ).toBe("completed");
    expect(finishSetup()({ ...initial, status: "completed" })).toBeNull();
    expect(stepStatusKey("countries", "open", false)).toBe(
      "stateDefaultCountry",
    );
  });

  it("sends a dismissed setup back to the app overview", () => {
    const html = render({ setup: { status: "dismissed" } });
    expect(html).toContain('href="/apps/app-1"');
    expect(html).toContain("进入应用概览");
  });

  it("offers free imports and a manual AppTweak quote only when connected", () => {
    const competitors = render({ connected: true });
    expect(competitors).toContain("从 AppTweak 免费导入竞品");
    expect(competitors).toContain("从 AppTweak 免费导入词表");
    expect(competitors).toContain("用 AppTweak 补充关键词");
    expect(view.paid).not.toHaveBeenCalled();
  });
});
