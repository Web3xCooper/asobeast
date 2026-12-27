import { createTranslator } from "next-intl";
import { describe, expect, it } from "vitest";
import en from "../../../messages/en/dashboard.json";
import zh from "../../../messages/zh-CN/dashboard.json";
import { portfolioColumns } from "./portfolio-columns";

describe("portfolio copy", () => {
  const english = createTranslator({
    locale: "en",
    messages: en,
    timeZone: "UTC",
    namespace: "portfolio",
  });
  const chinese = createTranslator({
    locale: "zh-CN",
    messages: zh,
    timeZone: "UTC",
    namespace: "portfolio",
  });

  it("keeps column identifiers while localizing the column menu", () => {
    const source = portfolioColumns(english, "en");
    const localized = portfolioColumns(chinese, "zh-CN");
    expect(localized.map((column) => column.id)).toEqual(
      source.map((column) => column.id),
    );
    expect(source.map((column) => column.meta?.label)).toContain(
      "Last collected",
    );
    expect(localized.map((column) => column.meta?.label)).toContain("最近采集");
  });

  it("words the run and range separately without changing English", () => {
    expect(english("moversLargestRun", { count: "12" })).toBe(
      "The largest of 12 position changes in the last run",
    );
    expect(chinese("moverDownRange", { count: "1,200", days: "30" })).toBe(
      "30 天内下降 1,200 位",
    );
    expect(chinese("moversQuietWaiting", { days: "7" })).toBe(
      "每日采集满 7 天后将显示排名变化。",
    );
  });
});
