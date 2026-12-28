import {
  SIMPLIFIED_CHINESE_LOCALE,
  SOURCE_LOCALE,
  type Locale,
} from "@asobeast/shared";
import { createTranslator } from "next-intl";
import { describe, expect, it } from "vitest";
import { clientMessagesOf } from "./client-messages";
import { messagesOf } from "./messages";

const cases: {
  locale: Locale;
  integrations: string;
  refresh: string;
  connect: string | null;
}[] = [
  {
    locale: SIMPLIFIED_CHINESE_LOCALE,
    integrations: "集成",
    refresh: "用 AppTweak 手动刷新",
    connect: "免费验证并连接",
  },
  {
    locale: SOURCE_LOCALE,
    integrations: "Integrations",
    refresh: "Refresh manually with AppTweak",
    connect: null,
  },
];
describe.each(cases)("client messages for $locale", (expected) => {
  it("provides integration and AppTweak translations to client components", async () => {
    const messages = await messagesOf(expected.locale);
    const client = clientMessagesOf(messages);
    const errors: string[] = [];
    const t = createTranslator({
      locale: expected.locale,
      messages: client,
      onError: (error) => {
        errors.push(error.message);
      },
    });
    expect(t("navigation.integrations")).toBe(expected.integrations);
    expect(t("apptweak.refresh")).toBe(expected.refresh);
    expect(t("apptweak.connect")).toBe(
      expected.connect ?? messages.apptweak.connect,
    );
    expect(client.apptweak).toEqual(messages.apptweak);
    expect(client.setup).toEqual(messages.setup);
    expect(t("setup.finishSetup")).toBe(messages.setup.finishSetup);
    expect(client.workspace.integrations).toEqual(
      messages.workspace.integrations,
    );
    expect(errors).toEqual([]);
  });
});
