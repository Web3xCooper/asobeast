import { QueryClient, QueryClientProvider } from "@tanstack/react-query";
import type { Locale, WebhookEvent } from "@asobeast/shared";
import { NextIntlClientProvider } from "next-intl";
import { renderToStaticMarkup } from "react-dom/server";
import { describe, expect, it, vi } from "vitest";
import { messagesOf } from "@/i18n/messages";
import { alertsConfigKey } from "@/lib/queries";
import { ALERT_RULE_GROUPS, ALERT_RULES } from "../alert-rules";
import { AlertRules } from "./AlertRules";

async function renderRules(locale: Locale, events: WebhookEvent[]) {
  const client = new QueryClient();
  client.setQueryData(alertsConfigKey, { rankDropThreshold: 10 });
  return renderToStaticMarkup(
    <NextIntlClientProvider locale={locale} messages={await messagesOf(locale)}>
      <QueryClientProvider client={client}>
        <AlertRules
          events={events}
          stars={[1, 2]}
          ratingTenths={1}
          rankText="0"
          onEventsChange={vi.fn()}
          onStarsChange={vi.fn()}
          onRatingTenthsChange={vi.fn()}
          onRankTextChange={vi.fn()}
        />
      </QueryClientProvider>
    </NextIntlClientProvider>,
  );
}

function escaped(text: string) {
  return renderToStaticMarkup(<span>{text}</span>);
}

describe("AlertRules", () => {
  it("preserves the English titles, details, groups and singular count", async () => {
    const markup = await renderRules("en", ["rank.dropped", "rank.dropped"]);
    for (const { title, detail } of Object.values(ALERT_RULES)) {
      expect(markup).toContain(escaped(title).slice(6, -7));
      expect(markup).toContain(escaped(detail));
    }
    for (const group of ALERT_RULE_GROUPS) {
      expect(markup).toContain(escaped(group));
    }
    expect(markup).toContain("1 rule on");
    expect(markup).toContain("Leave empty to use the instance value, 10.");
    expect(markup).toContain("Enter a whole number from");
  });

  it("renders Chinese rules, controls and inline validation", async () => {
    const markup = await renderRules("zh-CN", [
      "rank.dropped",
      "rank.improved",
      "rating.dropped",
      "review.new",
    ]);
    expect(markup).toContain("已启用 4 条规则");
    expect(markup).toContain("关键词排名");
    expect(markup).toContain("排名下降");
    expect(markup).toContain("使用排名下降的阈值。");
    expect(markup).toContain("1 星");
    expect(markup).toContain("按文字评价数计算");
    expect(markup).toContain("留空则使用实例默认值 10。");
    expect(markup).toContain("请输入");
    expect(markup).toContain('aria-invalid="true"');
    expect(markup).not.toContain("Enter a whole number from");
  });
});
