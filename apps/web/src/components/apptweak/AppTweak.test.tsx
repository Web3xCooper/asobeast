import {
  APPTWEAK_BUDGET_DEFAULTS,
  APPTWEAK_ERROR_STATUS,
  SIMPLIFIED_CHINESE_LOCALE,
  type AppTweakConnectionState,
  type AppTweakFetchEstimateResponse,
  type AppTweakFetchResponse,
  type AppTweakFusedValue,
} from "@asobeast/shared";
import { QueryClient, QueryClientProvider } from "@tanstack/react-query";
import { NextIntlClientProvider } from "next-intl";
import { renderToStaticMarkup } from "react-dom/server";
import { describe, expect, it, vi } from "vitest";
import english from "../../../messages/en/apptweak.json";
import chinese from "../../../messages/zh-CN/apptweak.json";
import { TooltipProvider } from "@/components/ui/tooltip";
import {
  appTweakBudgetOptions,
  appTweakConnectionOptions,
} from "@/lib/queries";
import { refreshTargets } from "./refresh-targets";
import { FusedValue } from "./FusedValue";
import { RefreshButton } from "./RefreshButton";
import { RefreshDetails } from "./RefreshDetails";
import {
  confirmation,
  disabledReason,
  enabledMetrics,
  initialMetrics,
  marketsFor,
} from "./model";

vi.mock("@/components/auth/use-auth", () => ({
  useAuth: () => ({ isOwner: true }),
}));

const connection: AppTweakConnectionState = {
  available: true,
  connection: {
    id: "connection",
    status: "active",
    credentialFingerprint: "fingerprint",
    createdAt: "2026-12-28T00:00:00Z",
    verifiedAt: "2026-12-28T00:00:00Z",
    lastSyncedAt: null,
    lastErrorCode: null,
  },
};
const settings = { ...APPTWEAK_BUDGET_DEFAULTS, volumeEnabled: true };
const period = {
  usedCredits: "0",
  reservedCredits: "0",
  remainingCredits: "50",
  resetsAt: "2026-12-29T00:00:00Z",
} as const;
const estimate: AppTweakFetchEstimateResponse = {
  status: "ready",
  mode: "missing_only",
  forceRefresh: false,
  estimateId: "quote",
  expiresAt: "2026-12-28T00:05:00Z",
  blockedBy: [],
  lines: [],
  selectedObjectCount: 2,
  skippedNativeObjectCount: 1,
  cacheHitObjectCount: 0,
  upstreamObjectCount: 1,
  upstreamRequestCount: 1,
  estimatedCredits: "0.125",
  forceRefreshExtraCredits: "0",
  balance: null,
  todayRemainingAfterCredits: "49.875",
  monthRemainingAfterCredits: "499.875",
  dailyWarning: false,
};
const now = Date.parse("2026-12-28T00:00:00Z");

function render(
  child: React.ReactNode,
  workspace = connection,
  budget = settings,
) {
  const client = new QueryClient();
  client.setQueryData(appTweakConnectionOptions.queryKey, workspace);
  client.setQueryData(appTweakBudgetOptions.queryKey, {
    settings: budget,
    balance: null,
    today: period,
    month: period,
  });
  return renderToStaticMarkup(
    <NextIntlClientProvider
      locale={SIMPLIFIED_CHINESE_LOCALE}
      timeZone="UTC"
      messages={{ apptweak: chinese as typeof english }}
    >
      <QueryClientProvider client={client}>
        <TooltipProvider>{child}</TooltipProvider>
      </QueryClientProvider>
    </NextIntlClientProvider>,
  );
}

const button = (
  <RefreshButton
    scopes={[{ appId: "app", keywords: ["habit"] }]}
    store="APP_STORE"
    country="us"
  />
);

const completed: AppTweakFetchResponse = {
  refreshId: "refresh",
  status: "completed",
  estimatedCredits: "1",
  reservedCredits: "0",
  actualCredits: "1",
  cacheHitCount: 0,
  snapshotIds: ["snapshot"],
  errorCode: null,
  freshSnapshotCount: 1,
  requests: [
    {
      id: "request",
      endpoint: "keyword_metrics",
      status: "completed",
      cacheHit: false,
      actualCredits: "1",
      startedAt: "2026-12-28T00:00:00Z",
      settledAt: "2026-12-28T00:00:01Z",
      errorCode: null,
      upstream: null,
      unknownCostReason: null,
    },
  ],
};

it("shows the three outcomes of a completed refresh", () => {
  const html = render(<RefreshDetails run={completed} />);
  expect(html).toContain("已发起 AppTweak 请求：1 次");
  expect(html).toContain("已保存新快照：1 条");
  expect(html).toContain("实际积分");
});

it("shows an actionable reason, code and optional sanitized diagnostics", () => {
  const html = render(
    <RefreshDetails
      run={{
        ...completed,
        status: "failed",
        actualCredits: "0",
        errorCode: "CREDENTIAL_REJECTED",
        freshSnapshotCount: 0,
        requests: [
          {
            ...completed.requests![0],
            status: "failed",
            actualCredits: "0",
            errorCode: "CREDENTIAL_REJECTED",
            upstream: {
              status: 401,
              type: "UnknownTokenError",
              code: null,
              message: null,
            },
          },
        ],
      }}
    />,
  );
  expect(html).toContain(chinese.CREDENTIAL_REJECTED);
  expect(html).toContain("CREDENTIAL_REJECTED");
  expect(html).toContain("AppTweak HTTP 状态：401");
  expect(html).toContain("UnknownTokenError");
  expect(html).toContain("本次刷新未保存新快照。");
});

describe("AppTweak manual refresh", () => {
  it("keeps the non-connected control clickable and does not open a quote", () => {
    const html = render(button, { available: true, connection: null });
    expect(html).toContain('aria-haspopup="dialog"');
    expect(html).not.toMatch(/\sdisabled(?:=|\s|>)/);
    expect(html).toContain("用 AppTweak 手动刷新");
    expect(html).not.toContain("核对 AppTweak 费用");
  });

  it("enables configured targets without any native result and defaults to allowed keyword metrics", () => {
    const html = render(button);
    expect(html).not.toContain('aria-disabled="true"');
    expect(
      initialMetrics(
        enabledMetrics({
          ...settings,
          difficultyEnabled: true,
          keywordRankingsEnabled: true,
        }),
      ),
    ).toEqual(["volume", "difficulty"]);
    expect(
      marketsFor("APP_STORE", "us").some(
        (market) => market.device === "iphone",
      ),
    ).toBe(true);
    expect(
      marketsFor("GOOGLE_PLAY", "us").every(
        (market) => market.device === "android",
      ),
    ).toBe(true);
  });

  it("quotes tracked keywords without a native capture and does not widen a filtered selection", () => {
    const market = marketsFor("APP_STORE", "us")[0];
    const scope = { appId: "app", keywords: ["habit"], narrowed: true };
    const options = {
      market,
      mode: "missing_only",
      choices: {},
      metrics: ["volume"],
    } as const;
    expect(refreshTargets([scope], options)).toEqual([
      { appId: "app", market, keywords: ["habit"] },
    ]);
    expect(refreshTargets([{ ...scope, narrowed: false }], options)).toEqual([
      { appId: "app", market },
    ]);
    expect(
      refreshTargets([scope], {
        ...options,
        mode: "selected",
        choices: { app: ["removed"] },
      }),
    ).toEqual([]);
    expect(
      refreshTargets([{ appId: "app", keywords: [] }], {
        ...options,
        mode: "selected",
        choices: { app: [] },
        metrics: ["suggested_keywords"],
      }),
    ).toEqual([{ appId: "app", market }]);
  });

  it("refuses members, the emergency pause and capabilities left off by default", () => {
    expect(disabledReason(false, connection, settings, ["volume"], true)).toBe(
      "owner",
    );
    expect(
      disabledReason(
        true,
        connection,
        { ...settings, paidCallsPaused: true },
        ["volume"],
        true,
      ),
    ).toBe("paused");
    expect(
      disabledReason(
        true,
        connection,
        APPTWEAK_BUDGET_DEFAULTS,
        enabledMetrics(APPTWEAK_BUDGET_DEFAULTS),
        true,
      ),
    ).toBe("capabilityOff");
  });

  it("only confirms the exact current estimate, with a separate opt-in for extra charges", () => {
    expect(confirmation(estimate, false, now)).toEqual({
      estimateId: "quote",
      confirmCredits: true,
      confirmedCredits: "0.125",
    });
    const forced = {
      ...estimate,
      forceRefresh: true,
      forceRefreshExtraCredits: "0.125",
    } as const;
    expect(confirmation(forced, false, now)).toBeUndefined();
    expect(confirmation(forced, true, now)).toMatchObject({
      confirmForceRefresh: true,
    });
    expect(
      confirmation(estimate, false, Date.parse(estimate.expiresAt)),
    ).toBeUndefined();
    expect(
      confirmation(
        {
          ...estimate,
          status: "blocked",
          estimateId: null,
          expiresAt: null,
          blockedBy: ["DAILY_BUDGET_EXCEEDED"],
        },
        true,
        now,
      ),
    ).toBeUndefined();
  });

  it("labels the effective value separately when the two sources disagree", () => {
    const value: AppTweakFusedValue<number> = {
      value: 15,
      nativeMissing: false,
      source: "native",
      dataDate: null,
      stale: false,
      nativeValue: 15,
      nativeDataDate: null,
      appTweakValue: 72,
      appTweakDataDate: null,
      appTweakStale: false,
      appTweakSnapshotId: "snapshot",
      override: null,
    };
    const comparison = render(<FusedValue value={value} />);
    expect(comparison).toMatch(/当前生效值<\/span>: <span[^>]*>15</);
    expect(comparison).toContain(">72<");
    expect(
      render(
        <FusedValue
          value={{ ...value, value: 72, source: "apptweak_override" }}
        />,
      ),
    ).toMatch(/当前生效值<\/span>: <span[^>]*>72</);
  });

  it("shows a missing native value and keeps expired AppTweak data visible", () => {
    const value: AppTweakFusedValue<number> = {
      value: 23,
      nativeMissing: true,
      source: "apptweak_gap_fill",
      dataDate: "2026-12-28",
      stale: true,
      nativeValue: null,
      nativeDataDate: null,
      appTweakValue: 23,
      appTweakDataDate: "2026-12-28",
      appTweakStale: true,
      appTweakSnapshotId: "snapshot",
      override: null,
    };
    const html = render(<FusedValue value={value} />);
    expect(html).toContain("暂无");
    expect(html).toContain(">23<");
    expect(html).not.toContain(">0<");
    expect(html).toContain("原生缺失");
    expect(html).toContain("AppTweak 补齐");
    expect(html).toContain("已过期");
  });
});

it("supplies all typed AppTweak error messages in both web catalogs", () => {
  for (const code of Object.keys(APPTWEAK_ERROR_STATUS)) {
    expect(english).toHaveProperty(code, expect.any(String));
    expect(chinese).toHaveProperty(code, expect.any(String));
  }
});

it("keeps the refresh entry clickable when paid capabilities are off", () => {
  const html = render(button, connection, {
    ...settings,
    volumeEnabled: false,
  });
  expect(html).toContain('aria-haspopup="dialog"');
  expect(html).not.toMatch(/sdisabled(?:=|s|>)/);
  expect(html).toContain("用 AppTweak 手动刷新");
  expect(html).not.toContain("核对 AppTweak 费用");
});
