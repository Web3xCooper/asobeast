import { LOCALE_COOKIE, SOURCE_LOCALE, type Locale } from "@asobeast/shared";
import { interfaceLocale } from "./interface-locale";

interface RequestStorage {
  getStore():
    | { cookies?: { get(name: string): { value: string } | undefined } }
    | undefined;
}

const requestStorageKey = Symbol.for("@next/work-unit-async-storage@16.4.6");

export function currentLocale(): Locale {
  if (typeof document !== "undefined") {
    return interfaceLocale(document.documentElement.lang);
  }

  const storage = Reflect.get(globalThis, requestStorageKey) as
    RequestStorage | undefined;
  const store = storage?.getStore();
  return store?.cookies
    ? interfaceLocale(store.cookies.get(LOCALE_COOKIE)?.value)
    : SOURCE_LOCALE;
}
