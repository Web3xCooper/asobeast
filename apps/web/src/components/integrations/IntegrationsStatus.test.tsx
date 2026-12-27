import { QueryClient, QueryClientProvider } from "@tanstack/react-query";
import { renderToStaticMarkup } from "react-dom/server";
import { NextIntlClientProvider } from "next-intl";
import { describe, expect, it } from "vitest";
import { SIMPLIFIED_CHINESE_LOCALE } from "@asobeast/shared";
import { CONNECT_GUIDES } from "@/lib/store-connection-copy";
import { messagesOf } from "@/i18n/messages";
import { storeConnectionsOptions } from "@/lib/queries";
import workspace from "../../../messages/zh-CN/workspace.json";
import { GuideLink } from "./GuideLink";
import { IntegrationsStatus } from "./IntegrationsStatus";

describe("localized store connections", () => {
  it("renders store status and the guide's accessible name in Chinese", async () => {
    const messages = await messagesOf(
      SIMPLIFIED_CHINESE_LOCALE,
      async (_locale, namespace) =>
        namespace === "workspace" ? workspace : {},
    );
    const queryClient = new QueryClient();
    queryClient.setQueryData(storeConnectionsOptions.queryKey, {
      available: true,
      connections: [],
    });

    const html = renderToStaticMarkup(
      <NextIntlClientProvider
        locale={SIMPLIFIED_CHINESE_LOCALE}
        timeZone="UTC"
        messages={messages}
      >
        <QueryClientProvider client={queryClient}>
          <IntegrationsStatus />
          <GuideLink href={CONNECT_GUIDES.appStore} subject="App Store Connect">
            分步指南
          </GuideLink>
        </QueryClientProvider>
      </NextIntlClientProvider>,
    );

    expect(html).toContain(
      "尚未连接商店。连接后，即可在排名旁查看商店转化漏斗。",
    );
    expect(html).toContain(`aria-label="分步指南（App Store Connect）"`);
    expect(html).toContain(`href="${CONNECT_GUIDES.appStore}"`);
  });
});
