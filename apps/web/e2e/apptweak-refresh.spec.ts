import {
  APPTWEAK_BUDGET_DEFAULTS,
  type AppTweakBudgetResponse,
  type AppTweakConnectionState,
  type AppTweakFetchEstimateResponse,
  type AppTweakFetchResponse,
} from "@asobeast/shared";
import { APP_TARGETS_FOCUS_ID } from "./fixtures.mts";
import { holdRequest, pressFromKeyboard } from "./held-request.mts";
import { hydrated } from "./hydrated.mts";
import { expect, test } from "./session.mts";

const time = "2026-12-30T12:00:00.000Z";
const connection: AppTweakConnectionState = {
  available: true,
  connection: {
    id: "connection",
    status: "active",
    credentialFingerprint: "test-fingerprint",
    createdAt: time,
    verifiedAt: time,
    lastSyncedAt: null,
    lastErrorCode: null,
  },
};
const period = {
  usedCredits: "0",
  reservedCredits: "0",
  remainingCredits: "50",
  resetsAt: time,
} as const;
const budget: AppTweakBudgetResponse = {
  settings: { ...APPTWEAK_BUDGET_DEFAULTS, keywordSuggestionsEnabled: true },
  today: period,
  month: period,
  balance: null,
};
const uncertain: AppTweakFetchResponse = {
  refreshId: "refresh-1",
  status: "reconciliation_required",
  estimatedCredits: "1",
  reservedCredits: "1",
  actualCredits: null,
  cacheHitCount: 0,
  snapshotIds: ["snapshot-1"],
  freshSnapshotCount: 1,
  lastSyncedAt: time,
  errorCode: "APPTWEAK_CHARGE_UNKNOWN",
  requests: [
    {
      id: "request-1",
      endpoint: "keyword_suggestions",
      status: "reconciliation_required",
      cacheHit: false,
      startedAt: time,
      settledAt: time,
      actualCredits: null,
      errorCode: "APPTWEAK_CHARGE_UNKNOWN",
      upstream: { status: 200, type: null, code: null, message: null },
      unknownCostReason: "missing_charge",
    },
  ],
};

test("keeps focus while rechecking an unknown AppTweak charge without another paid refresh", async ({
  page,
}, info) => {
  const quote: AppTweakFetchEstimateResponse = {
    status: "ready",
    mode: "missing_only",
    forceRefresh: false,
    estimateId: "estimate-1",
    expiresAt: new Date(Date.now() + 300_000).toISOString(),
    blockedBy: [],
    lines: [],
    selectedObjectCount: 1,
    skippedNativeObjectCount: 0,
    cacheHitObjectCount: 0,
    upstreamObjectCount: 1,
    upstreamRequestCount: 1,
    estimatedCredits: "1",
    forceRefreshExtraCredits: "0",
    balance: null,
    todayRemainingAfterCredits: "49",
    monthRemainingAfterCredits: "49",
    dailyWarning: false,
  };
  let paid = 0;
  let checks = 0;
  await page.route("**/api/backend/integrations/apptweak/connection", (route) =>
    route.fulfill({ json: connection }),
  );
  await page.route("**/api/backend/integrations/apptweak/budget", (route) =>
    route.fulfill({ json: budget }),
  );
  await page.route(
    "**/api/backend/integrations/apptweak/fetch/estimate",
    (route) => route.fulfill({ json: quote }),
  );
  await page.route("**/api/backend/integrations/apptweak/fetch", (route) => {
    paid++;
    return route.fulfill({
      status: 202,
      json: { ...uncertain, status: "queued", requests: [] },
    });
  });
  await page.route(
    "**/api/backend/integrations/apptweak/fetch/refresh-1",
    (route) => route.fulfill({ json: uncertain }),
  );
  const held = await holdRequest(
    page,
    /\/api\/backend\/integrations\/apptweak\/fetch\/refresh-1\/recheck$/,
    "POST",
    (route) => {
      checks++;
      return route.fulfill({
        json: { ...uncertain, reservedCredits: "0", balanceCheck: "refreshed" },
      });
    },
  );
  await page.goto(`/apps/${APP_TARGETS_FOCUS_ID}`);
  await (
    await hydrated(
      page.getByRole("button", {
        name: "Refresh manually with AppTweak",
        exact: true,
      }),
    )
  ).click();
  const dialog = page.getByRole("dialog", { name: "Review AppTweak costs" });
  await dialog
    .getByRole("button", { name: "Confirm 1 credits and fetch" })
    .click();
  await expect(
    dialog.getByText("Cost pending reconciliation", { exact: true }).first(),
  ).toBeVisible();
  await expect(dialog.getByText("New snapshots saved: 1")).toBeVisible();
  await expect(dialog.getByText("Actual credits", { exact: true })).toHaveCount(
    0,
  );
  await dialog.getByText("Request and AppTweak details").click();
  await expect(dialog.getByText("AppTweak HTTP status: 200")).toBeVisible();
  const recheck = dialog.getByRole("button", { name: /Recheck(ing)? charge/ });
  await pressFromKeyboard(recheck);
  await expect(recheck).toHaveAttribute("aria-disabled", "true");
  await expect(recheck).toBeFocused();
  await page.keyboard.press("Enter");
  held.release();
  await expect(
    dialog.getByText(/cannot confirm this individual charge/),
  ).toBeVisible();
  await expect(recheck).toBeFocused();
  expect(paid).toBe(1);
  expect(checks).toBe(1);
  await info.attach("apptweak-refresh", {
    body: await dialog.screenshot(),
    contentType: "image/png",
  });
});
