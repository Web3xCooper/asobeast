import { describe, expect, it } from "vitest";
import { ENGLISH } from "@/i18n/english";
import { essentialNeedCopy } from "./essential-alerts-copy";

const copy = {
  smtp: () => ENGLISH.workspace.settings.essentialNeedSmtp,
  https: (url: string) =>
    ENGLISH.workspace.settings.essentialNeedHttps.replace("{url}", url),
};

describe("essentialNeedCopy", () => {
  it("says what turns the essential alerts on", () => {
    expect(essentialNeedCopy("smtp", copy)).toBe(
      "Once email works, AsoBeast turns on the essential alerts for a new workspace after its first daily run.",
    );
    expect(essentialNeedCopy("https", copy)).toBe(
      "AsoBeast turns on the essential alerts after your first daily run once WEB_PUBLIC_URL is an https address.",
    );
  });

  it("says nothing when nothing is missing", () => {
    expect(essentialNeedCopy(null, copy)).toBeNull();
    expect(essentialNeedCopy(undefined, copy)).toBeNull();
  });
});
