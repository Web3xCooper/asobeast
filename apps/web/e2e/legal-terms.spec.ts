import type { Locator } from "@playwright/test";
import {
  LOCALE_COOKIE,
  SIMPLIFIED_CHINESE_LOCALE,
  SUPPORT_EMAIL,
} from "@asobeast/shared";
import { expect, test } from "./reporting.mts";
import { fulfillJson, seedSession } from "./plan-helpers.mts";
import { OFFERED_PLAN, openBilling, openRegistration } from "./trial-plans.mts";
import { seedViewer } from "./viewer.mts";
import { TERMS_OF_SERVICE_URL, PRIVACY_POLICY_URL } from "../src/lib/legal";
import { TRIAL_REFUSED } from "../src/lib/plan-choice";

const CONSENT = /By creating an account you agree to the/;

test.use({ timezoneId: "UTC" });

test.describe("public legal documents", () => {
  for (const [locale, termsTitle, privacyTitle] of [
    ["en", "Terms of Service", "Privacy Policy"],
    [SIMPLIFIED_CHINESE_LOCALE, "服务条款", "隐私政策"],
  ]) {
    test(`sign in opens both legal documents in ${locale}`, async ({
      baseURL,
      context,
      page,
    }) => {
      await context.addCookies([
        { name: LOCALE_COOKIE, value: locale, url: baseURL! },
      ]);
      await page.goto("/login");

      for (const [title, path] of [
        [termsTitle, TERMS_OF_SERVICE_URL],
        [privacyTitle, PRIVACY_POLICY_URL],
      ]) {
        const [document] = await Promise.all([
          page.waitForEvent("popup"),
          page.getByRole("link", { name: title, exact: true }).click(),
        ]);
        await expect(document).toHaveURL(new URL(path, baseURL).href);
        await expect(
          document.getByRole("heading", { level: 1, name: title }),
        ).toBeVisible();
        await document.close();
      }
    });
  }

  for (const [
    path,
    englishTitle,
    chineseTitle,
    englishSection,
    chineseSection,
  ] of [
    [
      "/terms",
      "Terms of Service",
      "服务条款",
      "5. Changes and availability",
      "5. 变更与可用性",
    ],
    [
      "/privacy",
      "Privacy Policy",
      "隐私政策",
      "6. Retention, export and deletion",
      "6. 保留、导出和删除",
    ],
  ]) {
    test(`${path} serves the English and Chinese body without a session`, async ({
      page,
      context,
    }) => {
      const response = await page.goto(path);
      expect(response?.status()).toBe(200);
      expect(response?.request().redirectedFrom()).toBeNull();
      await expect(
        page.getByRole("heading", { level: 1, name: englishTitle }),
      ).toBeVisible();
      await expect(
        page.getByRole("heading", { level: 2, name: englishSection }),
      ).toBeVisible();
      const article = page.locator("article");
      const expectedFields = [
        [process.env.ASOBEAST_LEGAL_OPERATOR_NAME, "Operator", "运营者"],
        [
          process.env.ASOBEAST_LEGAL_EFFECTIVE_DATE,
          "Effective date",
          "生效日期",
        ],
        ...(path === "/terms"
          ? [
              [
                process.env.ASOBEAST_LEGAL_GOVERNING_LAW,
                "Governing law",
                "适用法律",
              ],
              [
                process.env.ASOBEAST_LEGAL_JURISDICTION,
                "Jurisdiction",
                "管辖法院",
              ],
            ]
          : [
              [
                process.env.ASOBEAST_LEGAL_DPA,
                "Data protection authority",
                "数据保护监管机构",
              ],
            ]),
      ];
      const email =
        process.env.ASOBEAST_LEGAL_CONTACT_EMAIL?.trim() || SUPPORT_EMAIL;
      await expect(
        article.getByRole("link", { name: email, exact: true }),
      ).toHaveAttribute("href", `mailto:${email}`);
      expect(response?.headers()["x-robots-tag"] ?? "").not.toMatch(/noindex/i);
      await expect(
        page.locator('meta[name="robots"][content*="noindex" i]'),
      ).toHaveCount(0);
      await expect(article).not.toContainText(
        "Draft for review. Not yet in effect.",
      );
      for (const [value, label] of expectedFields) {
        await expect(article).toContainText(
          value?.trim() || `[${label} not configured]`,
        );
      }

      const base = new URL(page.url());
      await context.addCookies([
        {
          name: LOCALE_COOKIE,
          value: SIMPLIFIED_CHINESE_LOCALE,
          url: base.origin,
        },
      ]);
      const localized = await page.reload();
      expect(localized?.status()).toBe(200);
      expect(localized?.request().redirectedFrom()).toBeNull();
      await expect(
        page.getByRole("heading", { level: 1, name: chineseTitle }),
      ).toBeVisible();
      await expect(
        page.getByRole("heading", { level: 2, name: chineseSection }),
      ).toBeVisible();
      expect(localized?.headers()["x-robots-tag"] ?? "").not.toMatch(
        /noindex/i,
      );
      await expect(
        page.locator('meta[name="robots"][content*="noindex" i]'),
      ).toHaveCount(0);
      await expect(article).not.toContainText("审核草稿，尚未生效。");
      await expect(
        article.getByRole("link", { name: email, exact: true }),
      ).toHaveAttribute("href", `mailto:${email}`);
      for (const [value, , label] of expectedFields) {
        await expect(article).toContainText(
          value?.trim() || `[${label}未配置]`,
        );
      }
      await expect(article).toHaveAttribute("lang", SIMPLIFIED_CHINESE_LOCALE);
    });
  }
});

test.describe("the terms on a billing instance", () => {
  test("sign up names and links the terms and the age", async ({ page }) => {
    await openRegistration(page);
    await openBilling(page);

    await page.goto("/register");

    const consent = page.getByText(CONSENT);
    await expect(consent).toContainText("and confirm you are 18 or over.");
    await expect(
      consent.getByRole("link", { name: "Terms of Service" }),
    ).toHaveAttribute("href", "/terms");
    await expect(
      consent.getByRole("link", { name: "Privacy Policy" }),
    ).toHaveAttribute("href", "/privacy");
  });

  test("an invitation names the terms too", async ({ page }) => {
    await openBilling(page);

    await page.goto("/invite?token=invitation-token-value");

    await expect(page.getByText(CONSENT)).toBeVisible();
  });

  test("the sidebar and the wall link both pages", async ({
    page,
    context,
  }) => {
    await seedViewer(context, "checkout-pending");
    await seedSession(page);
    await openBilling(page);

    await page.goto("/upgrade");
    await expect(
      page.getByRole("link", { name: "Terms of Service" }),
    ).toHaveAttribute("href", TERMS_OF_SERVICE_URL);
    await expect(
      page.getByRole("link", { name: "Privacy Policy" }),
    ).toHaveAttribute("href", PRIVACY_POLICY_URL);
  });

  test("the sidebar links both pages for a signed in viewer", async ({
    page,
  }) => {
    await seedSession(page);
    await page
      .context()
      .addCookies([
        { name: "e2e_billing", value: "1", domain: "localhost", path: "/" },
      ]);

    await page.goto("/settings");

    const sidebar = page.getByRole("navigation", { name: "Main" });
    await expect(
      sidebar.getByRole("link", { name: "Terms of Service" }),
    ).toHaveAttribute("href", TERMS_OF_SERVICE_URL);
    await expect(
      sidebar.getByRole("link", { name: "Privacy Policy" }),
    ).toHaveAttribute("href", PRIVACY_POLICY_URL);
  });

  test("returning from a refused trial lands on the wall with the reason", async ({
    page,
    context,
  }) => {
    await seedViewer(context, "checkout-pending");
    await seedSession(page);
    await openBilling(page, {
      ...OFFERED_PLAN,
      trialOffer: null,
      trialRefused: true,
    });
    await page.route("**/api/backend/billing/reconcile", async (route) => {
      await page.waitForTimeout(1_500);
      await route.fulfill(
        fulfillJson(200, {
          checked: 1,
          corrected: 0,
          orphanSubscriptions: [],
          unreconciled: [],
        }),
      );
    });

    await page.goto("/?checkout=complete&session_id=cs_test_refused");

    await expect(page).toHaveURL(/\/upgrade$/);
    await expect(page.getByText(TRIAL_REFUSED)).toBeVisible();
  });

  test("a refused trial is told why and offered a normal checkout", async ({
    page,
    context,
  }) => {
    await seedViewer(context, "checkout-pending");
    await seedSession(page);
    await openBilling(page, {
      ...OFFERED_PLAN,
      trialOffer: null,
      trialRefused: true,
    });

    await page.goto("/upgrade");

    await expect(page.getByText(TRIAL_REFUSED)).toBeVisible();
    await expect(
      page.getByRole("heading", { level: 1, name: /free trial/ }),
    ).toHaveCount(0);
    await expect(
      page.getByRole("region", { name: "Order summary" }),
    ).toContainText(
      "Then $10 per month plus any VAT or sales tax, renewing monthly until you cancel.",
    );
  });
});

async function expectLegalLinks(container: Locator) {
  const terms = container.getByRole("link", { name: "Terms of Service" });
  const privacy = container.getByRole("link", { name: "Privacy Policy" });
  await expect(terms).toBeVisible();
  await expect(terms).toHaveAttribute("href", TERMS_OF_SERVICE_URL);
  await expect(privacy).toBeVisible();
  await expect(privacy).toHaveAttribute("href", PRIVACY_POLICY_URL);
}

test.describe("without billing", () => {
  test("sign up and the sidebar show legal links", async ({ page }) => {
    await openRegistration(page);

    await page.goto("/register");
    await expect(
      page.getByRole("button", { name: "Create account" }),
    ).toBeVisible();
    await expectLegalLinks(page.getByText(CONSENT));

    await seedSession(page);
    await page.goto("/settings");
    await expect(
      page.getByRole("navigation", { name: "Main" }).getByRole("link", {
        name: "Documentation",
      }),
    ).toBeVisible();
    await expectLegalLinks(page.getByRole("navigation", { name: "Main" }));
  });

  test("an invitation shows legal links", async ({ page }) => {
    await page.goto("/invite?token=invitation-token-value");

    await expect(
      page.getByRole("button", { name: "Accept invitation" }),
    ).toBeVisible();
    await expectLegalLinks(page.getByText(CONSENT));
  });
});
