import { SIMPLIFIED_CHINESE_LOCALE, SOURCE_LOCALE } from "@asobeast/shared";
import { expect, it, vi } from "vitest";
import { authFieldError } from "@/components/auth/field-error";
import { ApiError } from "./client";
import { localizeError } from "./localize-error";

vi.mock("@/i18n/current-locale", async () => {
  const { SIMPLIFIED_CHINESE_LOCALE } = await import("@asobeast/shared");
  return { currentLocale: () => SIMPLIFIED_CHINESE_LOCALE };
});

it("localizes known errors and preserves unknown and English messages", () => {
  expect(
    localizeError("App com.example.app not found", SIMPLIFIED_CHINESE_LOCALE),
  ).toBe("找不到应用 com.example.app");
  expect(localizeError("Invalid current password", SOURCE_LOCALE)).toBe(
    "Invalid current password",
  );
  expect(
    localizeError("Already localized 未知错误", SIMPLIFIED_CHINESE_LOCALE),
  ).toBe("Already localized 未知错误");
});

it("keeps the original error for diagnostics and field selection", () => {
  const envelope = {
    statusCode: 401,
    message: "Invalid current password",
    error: "Unauthorized",
    path: "/auth/password",
    timestamp: "2000-01-01T00:00:00Z",
  };
  const error = new ApiError(envelope);
  expect(error.message).toBe(envelope.message);
  expect(error.envelope.message).toBe("当前密码不正确");
  expect(authFieldError(error, "fallback")).toEqual({
    field: "current",
    message: "当前密码不正确",
  });
});
