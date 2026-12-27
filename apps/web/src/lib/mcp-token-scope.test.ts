import { createTranslator } from "next-intl";
import { ENGLISH } from "@/i18n/english";
import { describe, expect, it } from "vitest";
import { mcpTokenNoticeKey, mcpTokenScope } from "./mcp-token-scope";

const translate = createTranslator({
  locale: "en",
  messages: ENGLISH,
  namespace: "workspace.integrations",
});

describe("mcpTokenScope", () => {
  it("mints a read only token unless changes are allowed", () => {
    expect(mcpTokenScope(false)).toBe("read");
  });

  it("mints a write token when changes are allowed", () => {
    expect(mcpTokenScope(true)).toBe("write");
  });
});

describe("mcpTokenNoticeKey", () => {
  it("tells the owner a read only token cannot change anything", () => {
    expect(translate(mcpTokenNoticeKey("read"))).toBe(
      "The token is read-only and is shown once. Copy what you need before closing.",
    );
  });

  it("tells the owner a write token can change things and must stay private", () => {
    expect(translate(mcpTokenNoticeKey("write"))).toBe(
      "The token can make changes and is shown once. Copy what you need before closing, and keep it private.",
    );
  });
});
