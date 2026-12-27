import { LOCALE_COOKIE } from "@asobeast/shared";
import { expect, test } from "@playwright/test";
import { seedSession } from "./plan-helpers.mts";

test("selects Simplified Chinese and keeps it after reload", async ({
  page,
  context,
}) => {
  await page.goto("/login");
  await expect(page.locator("html")).toHaveAttribute("lang", "en");
  await expect(page.getByRole("heading", { name: "Sign in" })).toBeVisible();

  await page
    .getByLabel("Interface language")
    .selectOption({ label: "简体中文" });
  await expect(page.locator("html")).toHaveAttribute("lang", "zh-CN");
  await expect(page.getByRole("heading", { name: "登录" })).toBeVisible();
  expect(await context.cookies()).toEqual(
    expect.arrayContaining([
      expect.objectContaining({
        name: LOCALE_COOKIE,
        value: "zh-CN",
        path: "/",
      }),
    ]),
  );

  await page.reload();
  await expect(page.getByLabel("界面语言")).toHaveValue("zh-CN");
  await page.getByLabel("界面语言").selectOption({ label: "English" });
  await expect(page.locator("html")).toHaveAttribute("lang", "en");
});

test("falls back to English for an unsupported locale cookie", async ({
  page,
  context,
  baseURL,
}) => {
  await context.addCookies([
    { name: LOCALE_COOKIE, value: "zh-TW", url: baseURL! },
  ]);
  await page.goto("/login");
  await expect(page.locator("html")).toHaveAttribute("lang", "en");
  await expect(page.getByLabel("Interface language")).toHaveValue("en");
});

test("switches the signed-in shell and serves Chinese on reload", async ({
  page,
}) => {
  await seedSession(page);
  const hydrationErrors: string[] = [];
  page.on("console", (message) => {
    if (
      message.type() === "error" &&
      /hydration|React error #418/i.test(message.text())
    ) {
      hydrationErrors.push(message.text());
    }
  });
  await page.goto("/settings");
  await expect(
    page.getByRole("heading", { name: "Settings", exact: true }),
  ).toBeVisible();
  const saved = page.waitForResponse(
    (response) =>
      response.url().endsWith("/auth/me/preferences") &&
      response.request().method() === "PATCH",
  );
  await page.getByLabel("Interface language").selectOption("zh-CN");
  expect((await saved).ok()).toBe(true);
  await expect(
    page.getByRole("heading", { name: "设置", exact: true }),
  ).toBeVisible();
  await expect(
    page.getByRole("link", { name: "仪表盘", exact: true }),
  ).toBeVisible();
  const response = await page.reload();
  expect(await response?.text()).toContain('lang="zh-CN"');
  await expect(page.getByLabel("界面语言")).toHaveValue("zh-CN");
  expect(hydrationErrors).toEqual([]);
});
