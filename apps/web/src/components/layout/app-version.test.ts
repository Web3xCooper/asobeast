import { afterEach, describe, expect, it, vi } from "vitest";
import nextConfig from "../../../next.config";
import { version } from "../../../package.json";
import {
  appVersion,
  appVersionLabel,
  releaseNotesUrl,
  sourceCodeUrl,
} from "./app-version";

afterEach(() => {
  vi.unstubAllEnvs();
});

describe("appVersion", () => {
  it("reads the version the build inlined", () => {
    vi.stubEnv("NEXT_PUBLIC_APP_VERSION", "1.2.0");

    expect(appVersion()).toBe("1.2.0");
  });

  it.each([undefined, ""])("is null without a version (%o)", (missing) => {
    vi.stubEnv("NEXT_PUBLIC_APP_VERSION", missing);

    expect(appVersion()).toBeNull();
  });
});

describe("appVersionLabel", () => {
  it("labels the version the build inlined", () => {
    vi.stubEnv("NEXT_PUBLIC_APP_VERSION", "1.2.0");

    expect(appVersionLabel()).toBe("v1.2.0");
  });

  it.each([undefined, ""])(
    "stays silent rather than label a missing version (%o)",
    (missing) => {
      vi.stubEnv("NEXT_PUBLIC_APP_VERSION", missing);

      expect(appVersionLabel()).toBeNull();
    },
  );

  it("is inlined from the version Release Please bumps", () => {
    expect(nextConfig.env?.NEXT_PUBLIC_APP_VERSION).toBe(version);
  });
});

describe("releaseNotesUrl", () => {
  it("opens the release Release Please tagged with the label", () => {
    expect(releaseNotesUrl("v1.11.0")).toBe(
      "https://github.com/Web3xCooper/ASOSage/releases/tag/v1.11.0",
    );
  });
});

describe("sourceCodeUrl", () => {
  it("opens the source tree matching the running version", () => {
    expect(sourceCodeUrl("v0.0.1")).toBe(
      "https://github.com/Web3xCooper/ASOSage/tree/v0.0.1",
    );
    expect(sourceCodeUrl("0.0.2")).toBe(
      "https://github.com/Web3xCooper/ASOSage/tree/v0.0.2",
    );
    expect(sourceCodeUrl("0.0.3")).toBe(
      "https://github.com/Web3xCooper/ASOSage/tree/v0.0.3",
    );
  });

  it("defaults to the packaged source tag when build metadata is absent", () => {
    expect(sourceCodeUrl(null)).toBe(
      `https://github.com/Web3xCooper/ASOSage/tree/v${version}`,
    );
  });
});
