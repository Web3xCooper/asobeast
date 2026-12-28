import {
  SOURCE_LOCALE,
  SIMPLIFIED_CHINESE_LOCALE,
  type AppTweakCsvPreview,
} from "@asobeast/shared";
import { QueryClient, QueryClientProvider } from "@tanstack/react-query";
import { NextIntlClientProvider } from "next-intl";
import { renderToStaticMarkup } from "react-dom/server";
import { expect, it, vi } from "vitest";
import { messagesOf } from "@/i18n/messages";
import { appTweakConnectionOptions } from "@/lib/queries";
import { CsvImportDialog, CsvSummary } from "./CsvImportDialog";

const auth = vi.hoisted(() => ({ isOwner: true }));
vi.mock("@/components/auth/use-auth", () => ({ useAuth: () => auth }));

const counts = { metrics: 2, rankings: 3, suggestions: 1, newKeywords: 1 };
const preview: AppTweakCsvPreview = {
  ...counts,
  estimatedCredits: "0",
  overQuota: 1,
  appId: "app",
  storeAppId: "123",
  previewId: "preview",
  files: [
    {
      ...counts,
      name: "keywords.csv",
      category: "condensed_keywords_v4",
      skipped: false,
      ignoredRows: 1,
      ignoredColumns: ["App Name"],
      markets: [
        {
          store: "APP_STORE",
          country: "us",
          language: "en-US",
          device: "iphone",
        },
      ],
    },
    {
      metrics: 0,
      rankings: 0,
      suggestions: 0,
      newKeywords: 0,
      name: "analytics.csv",
      category: "analytics",
      skipped: true,
      ignoredRows: 0,
      ignoredColumns: [],
      markets: [],
    },
  ],
};

async function render(child: React.ReactNode, locale = SOURCE_LOCALE) {
  const client = new QueryClient();
  client.setQueryData(appTweakConnectionOptions.queryKey, {
    available: false,
    connection: null,
  });
  return renderToStaticMarkup(
    <NextIntlClientProvider
      locale={locale}
      timeZone="UTC"
      messages={await messagesOf(locale)}
    >
      <QueryClientProvider client={client}>{child}</QueryClientProvider>
    </NextIntlClientProvider>,
  );
}

it("offers an enabled import dialog to the owner without an API connection", async () => {
  auth.isOwner = true;
  const html = await render(<CsvImportDialog appId="app" />);
  expect(html).toContain("CSV import");
  expect(html).toContain('aria-haspopup="dialog"');
  expect(html).not.toMatch(/\s(?:aria-)?disabled[=\s>]/);
});

it("does not offer CSV import to a non-owner", async () => {
  auth.isOwner = false;
  expect(await render(<CsvImportDialog appId="app" />)).toBe("");
});

it("words matched rows, ignored columns, skipped files and quota notices in English and Chinese", async () => {
  const en = await render(<CsvSummary preview={preview} />);
  expect(en).toContain(
    "App 123 · Metric values: 2 · Daily ranks: 3 · Suggested keywords: 1 · Credits: 0",
  );
  expect(en).toContain("Automatically skipped (not imported)");
  expect(en).toContain("Columns ignored: 1");
  expect(en).toContain("App Name");
  expect(en).toContain("United States · en-US · iPhone");
  expect(en).toContain("Keywords above your tracking allowance: 1");
  const zh = await render(
    <CsvSummary preview={preview} />,
    SIMPLIFIED_CHINESE_LOCALE,
  );
  expect(zh).toContain("已自动跳过（暂不导入）");
  expect(zh).toContain("共 0 积分");
  expect(zh).toContain("已忽略 1 列");
});
