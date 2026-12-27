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

test("renders Chinese competitor, ranking and action controls", async ({
  context,
  page,
}) => {
  await choose(context, "zh-CN");

  await page.goto("/apps/app-1/competitors");
  await expect(
    page.getByRole("button", { name: "你与各竞品的排名对比" }),
  ).toBeVisible();
  await expect(page.getByRole("switch", { name: "仅显示差距" })).toBeVisible();

  await expect(page.getByText("尚未追踪的应用", { exact: true })).toBeVisible();
  const discoveryTable = page.getByRole("table", { name: /尚未追踪的/ });
  await expect(
    discoveryTable.getByRole("columnheader", { name: "出现次数" }),
  ).toBeVisible();
  await expect(
    discoveryTable.getByRole("button", { name: "追踪", exact: true }).first(),
  ).toBeVisible();
  await expect(
    page
      .getByRole("table", { name: /比较你的应用/ })
      .getByRole("columnheader", { name: "关键词" }),
  ).toBeVisible();
  await expect(
    page.getByText(/领先 \d+ 个，落后 \d+ 个/).first(),
  ).toBeAttached();
  await page.getByRole("button", { name: "关于差距分析" }).click();
  await expect(
    page.getByRole("dialog", { name: "如何选出差距列表" }),
  ).toContainText("竞品位列前 30 名");
  await page.keyboard.press("Escape");
  const result = page.getByRole("combobox", { name: "按结果筛选" });
  await expect(result).toHaveText("所有结果");
  await result.click();
  await page.getByRole("option", { name: "领先" }).click();
  await expect(result).toHaveText("领先");

  await page.goto("/apps/app-1/rankings?view=compare");
  await expect(
    page.getByRole("button", { name: "对比如何读取每日数据" }),
  ).toBeVisible();

  await expect(page.getByText("平均排名", { exact: true })).toBeVisible();
  await expect(page.getByText("31.2", { exact: true })).toBeVisible();
  await expect(
    page.getByRole("tab", { name: "进入前 10 名 · 3" }),
  ).toBeVisible();
  await expect(
    page.getByRole("link", { name: /focus timer.*14 → 3/ }),
  ).toBeVisible();
  await expect(page.getByText("未进入排名", { exact: true })).toBeVisible();
  await expect(page.getByText(/^对比 .+ 与 .+$/)).toBeVisible();

  await expect(
    page.getByRole("link", { name: /deep work.*新增.*9/ }),
  ).toBeVisible();
  await page.getByRole("tab", { name: /^跌出排名/ }).click();
  await expect(
    page.getByRole("link", { name: /productivity app.*55.*无应用/ }),
  ).toBeVisible();

  await page.goto("/actions?action=act-drop");
  await expect(
    page.getByRole("dialog").getByText(/你在 .*修改了.*个已追踪关键词排名下降/),
  ).toBeVisible();

  await page.goto("/actions?action=act-uncovered");
  const evidence = page.getByRole("dialog");
  await expect(evidence.getByText("机会分数", { exact: true })).toBeVisible();
  await expect(evidence.getByText("66.5", { exact: true })).toBeVisible();
  await expect(
    evidence.getByText(
      /^机会分数为 66\.5，搜索量为 .+，所有已索引字段均未包含该关键词。$/,
    ),
  ).toBeVisible();
  await page.keyboard.press("Escape");
  const tabs = page.getByRole("tablist", { name: "行动状态" });
  await expect(tabs.getByRole("tab", { name: /^待办/ })).toHaveAttribute(
    "aria-selected",
    "true",
  );
  await tabs.getByRole("tab", { name: /^已完成/ }).click();
  await expect(tabs.getByRole("tab", { name: /^已完成/ })).toHaveAttribute(
    "aria-selected",
    "true",
  );
});
