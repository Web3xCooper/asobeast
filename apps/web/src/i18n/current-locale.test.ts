import { AsyncLocalStorage } from "node:async_hooks";
import { SIMPLIFIED_CHINESE_LOCALE, SOURCE_LOCALE } from "@asobeast/shared";
import { expect, it } from "vitest";
import { formatCountry } from "@/lib/format";
import { currentLocale } from "./current-locale";

it("reads the locale in each concurrent request and falls back outside requests", async () => {
  const key = Symbol.for("@next/work-unit-async-storage@16.4.6");
  const previous = Reflect.get(globalThis, key);
  const storage = new AsyncLocalStorage();
  Reflect.set(globalThis, key, storage);
  try {
    const render = (value: string) =>
      storage.run({ cookies: { get: () => ({ value }) } }, async () => {
        await Promise.resolve();
        return [currentLocale(), formatCountry("US"), formatCountry("zz")];
      });
    expect(
      await Promise.all([
        render(SIMPLIFIED_CHINESE_LOCALE),
        render(SOURCE_LOCALE),
      ]),
    ).toEqual([
      [SIMPLIFIED_CHINESE_LOCALE, "美国", "ZZ"],
      [SOURCE_LOCALE, "United States", "ZZ"],
    ]);
    expect(currentLocale()).toBe(SOURCE_LOCALE);
  } finally {
    if (previous === undefined) Reflect.deleteProperty(globalThis, key);
    else Reflect.set(globalThis, key, previous);
  }
});
