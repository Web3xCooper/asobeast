import {
  DEVELOPMENT_LOCALES,
  LOCALE_COOKIE,
  pseudoMessage,
} from "@asobeast/shared";
import type { BrowserContext, Page } from "@playwright/test";
import { expect, test } from "./session.mts";

const [PSEUDO_LOCALE] = DEVELOPMENT_LOCALES;

async function choose(context: BrowserContext, locale: string): Promise<void> {
  await context.addCookies([
    { name: LOCALE_COOKIE, value: locale, domain: "localhost", path: "/" },
  ]);
}

async function signOutItem(
  page: Page,
  name: string,
  accountName = "Account menu",
) {
  await page.goto("/");
  await page.getByRole("button", { name: accountName }).click();
  return page.getByRole("menuitem", { name });
}

test("the account menu speaks english to a person who chose no language", async ({
  page,
}) => {
  await expect(await signOutItem(page, "Sign out")).toBeVisible();
  await expect(page.locator("html")).toHaveAttribute("lang", "en");
});

test("a production build speaks the development language", async ({
  context,
  page,
}) => {
  await choose(context, PSEUDO_LOCALE);

  await expect(
    await signOutItem(
      page,
      pseudoMessage("Sign out"),
      pseudoMessage("Account menu"),
    ),
  ).toBeVisible();
  await expect(page.locator("html")).toHaveAttribute("lang", PSEUDO_LOCALE);
});

test("a language nobody speaks falls back to english", async ({
  context,
  page,
}) => {
  await choose(context, "xx");

  await expect(await signOutItem(page, "Sign out")).toBeVisible();
  await expect(page.locator("html")).toHaveAttribute("lang", "en");
});

test("a signed in language choice survives reload and server rendering", async ({
  page,
}) => {
  await page.goto("/settings");
  await page.getByLabel("Interface language").selectOption("zh-CN");

  await expect(page.locator("html")).toHaveAttribute("lang", "zh-CN");
  await page.reload();
  await expect(
    page.getByRole("heading", { level: 1, name: "设置", exact: true }),
  ).toBeVisible();

  for (const [route, heading] of [
    ["/charts", "排行榜"],
    ["/alerts", "提醒"],
    ["/reviews", "评论"],
  ] as const) {
    const response = await page.goto(route);
    expect(response?.status()).toBe(200);
    await expect(
      page.getByRole("heading", { level: 1, name: heading, exact: true }),
    ).toBeVisible();
    const html = await response?.text();
    expect(html).toMatch(new RegExp(`<h1\\b[^>]*>[^<]*${heading}</h1>`));
  }
});
