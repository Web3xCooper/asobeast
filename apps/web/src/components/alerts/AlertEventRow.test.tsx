import { NextIntlClientProvider } from "next-intl";
import type { ReactNode } from "react";
import { ENGLISH } from "@/i18n/english";
import { renderToStaticMarkup } from "react-dom/server";
import { describe, expect, it } from "vitest";
import {
  SIMPLIFIED_CHINESE_LOCALE,
  type AlertEventItem,
} from "@asobeast/shared";
import { messagesOf } from "@/i18n/messages";
import workspace from "../../../messages/zh-CN/workspace.json";
import { ViewerZoneProvider } from "@/lib/use-viewer-zone";
import { AlertEventRow } from "./AlertEventRow";

const renderEnglish = (children: ReactNode) =>
  renderToStaticMarkup(
    <NextIntlClientProvider locale="en" timeZone="UTC" messages={ENGLISH}>
      {children}
    </NextIntlClientProvider>,
  );

const OCCURRED_AT = "2026-07-04T04:00:00.000Z";
const FOCUS_TIMER = {
  id: "app-1",
  name: "Focus Timer",
  iconUrl: null,
  store: "APP_STORE" as const,
  country: "de",
};

const item: AlertEventItem = {
  id: "evt-gain-de",
  event: "rank.improved",
  occurredAt: OCCURRED_AT,
  sentence: 'Focus Timer climbed from #20 to #7 for "pomodoro" in DE',
  appId: FOCUS_TIMER.id,
  appName: FOCUS_TIMER.name,
  iconUrl: null,
  store: "APP_STORE",
  country: "de",
  primaryAppId: FOCUS_TIMER.id,
  payload: {
    event: "rank.improved",
    occurredAt: OCCURRED_AT,
    app: FOCUS_TIMER,
    keyword: {
      id: "kw-de-1",
      text: "pomodoro",
      store: "APP_STORE",
      country: "de",
    },
    from: 20,
    to: 7,
    fromDepth: 200,
    toDepth: 200,
    threshold: 5,
  },
};

describe("AlertEventRow", () => {
  it("shows a bare clock and names the full moment once", () => {
    const markup = renderEnglish(
      <ViewerZoneProvider clock="12h" zone="America/Los_Angeles">
        <ul>
          <AlertEventRow item={item} isNew={false} />
        </ul>
      </ViewerZoneProvider>,
    );

    expect(markup).toContain(
      'title="Jul 3, 2026, 9:00 PM UTC-7 (Jul 4, 2026, 4:00 AM UTC)"',
    );
    expect(markup).toContain('<span aria-hidden="true">9:00 PM</span>');
    expect(markup).toContain(
      '<span class="sr-only">Jul 3, 2026, 9:00 PM UTC-7 (Jul 4, 2026, 4:00 AM UTC)</span>',
    );
    expect(markup.match(/<time[^>]*>/)?.[0]).not.toContain("aria-label");
  });

  it("localizes the alert labels and displays the supplied sentence as-is", async () => {
    const messages = await messagesOf(
      SIMPLIFIED_CHINESE_LOCALE,
      async (_locale, namespace) =>
        namespace === "workspace" ? workspace : {},
    );
    const sentence = "Focus Timer 的排名从第 20 位升至第 7 位";
    const markup = renderToStaticMarkup(
      <NextIntlClientProvider
        locale={SIMPLIFIED_CHINESE_LOCALE}
        timeZone="UTC"
        messages={messages}
      >
        <ViewerZoneProvider clock="12h" zone="America/Los_Angeles">
          <ul>
            <AlertEventRow item={{ ...item, sentence }} isNew />
          </ul>
        </ViewerZoneProvider>
      </NextIntlClientProvider>,
    );

    expect(markup).toContain(sentence);
    expect(markup).toContain("App Store · 德国");
    expect(markup).not.toContain("Germany");
    expect(markup).toContain("排名上升：");
    expect(markup).toContain('aria-label="上升 13 位"');
    expect(markup).toContain("新消息");
  });

  it("shows a dash for a time it cannot read and keeps the row", () => {
    const markup = renderEnglish(
      <ViewerZoneProvider clock="12h" zone="America/Los_Angeles">
        <ul>
          <AlertEventRow item={{ ...item, occurredAt: "" }} isNew={false} />
        </ul>
      </ViewerZoneProvider>,
    );

    expect(markup).toContain("—");
    expect(markup).toContain("climbed from #20 to #7");
  });
});
