import {
  ADMIN_APP_BULK_LIMIT,
  ADMIN_APP_NAME_MAX,
  REVIEW_REPLY_GUIDELINES_MAX,
} from "@asobeast/shared";
import { describe, expect, it } from "vitest";
import { appChanges, appPage, toggleApp } from "./app-bulk";

describe("admin app bulk selection", () => {
  it("toggles one ID without changing other selections or the original set", () => {
    const initial = new Set(["a"]);
    const both = toggleApp(initial, "b");
    expect([...both]).toEqual(["a", "b"]);
    expect([...toggleApp(both, "a")]).toEqual(["b"]);
    expect([...initial]).toEqual(["a"]);
  });

  it("limits the current page to the bulk request cap", () => {
    expect(appPage(ADMIN_APP_BULK_LIMIT + 1, 1)).toEqual({
      page: 1,
      pages: 2,
      start: 0,
      end: ADMIN_APP_BULK_LIMIT,
    });
  });

  it("clamps the page when deletion or filtering leaves fewer rows", () => {
    expect(appPage(ADMIN_APP_BULK_LIMIT + 1, 9)).toEqual({
      page: 2,
      pages: 2,
      start: ADMIN_APP_BULK_LIMIT,
      end: 2 * ADMIN_APP_BULK_LIMIT,
    });
    expect(appPage(0, 2)).toMatchObject({ page: 1, pages: 1, start: 0 });
  });
});

describe("admin app bulk edit draft", () => {
  it("trims changed fields without sending unchecked fields", () => {
    expect(appChanges({ name: "  My app  " })).toEqual({ name: "My app" });
    expect(appChanges({ replyGuidelines: "  Be concise.  " })).toEqual({
      replyGuidelines: "Be concise.",
    });
  });

  it("distinguishes clearing guidelines from not making an edit", () => {
    expect(appChanges({})).toBeNull();
    expect(appChanges({ replyGuidelines: "   " })).toEqual({
      replyGuidelines: "",
    });
  });

  it("rejects empty names and overlong values even when another field is valid", () => {
    expect(appChanges({ name: " ", replyGuidelines: "OK" })).toBeNull();
    expect(
      appChanges({ name: "😀".repeat(ADMIN_APP_NAME_MAX) }),
    ).not.toBeNull();
    expect(
      appChanges({ name: "😀".repeat(ADMIN_APP_NAME_MAX + 1) }),
    ).toBeNull();
    expect(
      appChanges({
        name: "My app",
        replyGuidelines: "x".repeat(REVIEW_REPLY_GUIDELINES_MAX + 1),
      }),
    ).toBeNull();
  });
});
