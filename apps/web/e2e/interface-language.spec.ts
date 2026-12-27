import { LOCALE_COOKIE } from "@asobeast/shared";
import { expect, test } from "@playwright/test";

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
