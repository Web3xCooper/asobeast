"use client";

import {
  useSetupTranslations,
  type SetupTranslate,
} from "@/components/onboarding/setup-translate";

import { useLocale } from "next-intl";

import { useRef, type RefObject } from "react";
import { useQuery } from "@tanstack/react-query";
import {
  countMaxLengthChars,
  SOURCE_LOCALE,
  STORE_SEARCH_QUERY_MAX_LENGTH,
  type Store,
  type StoreSearchResult,
} from "@asobeast/shared";
import { marketError } from "@/lib/countries";
import { storeSearchOptions } from "@/lib/queries";
import { useDebouncedValue } from "@/lib/use-debounced-value";
import {
  APP_LINK_MESSAGE,
  classifyInput,
  enterAction,
  isSearchable,
  nameTooLongText,
  STORE_SEARCH_DEBOUNCE_MS,
  STORE_SEARCH_MIN_CHARS,
  type StoreInput,
} from "./store-search";

export interface StoreSearch {
  input: StoreInput;
  problem: string | null;
  q: string;
  results: StoreSearchResult[] | undefined;
  pending: boolean;
  settled: boolean;
  error: unknown;
  retry: () => void;
  firstResultRef: RefObject<HTMLButtonElement | null>;
  enterName: (pick: (result: StoreSearchResult) => void) => string | null;
}

const SHORT_NAME = `Type at least ${STORE_SEARCH_MIN_CHARS} characters to search.`;

function localizedInput(
  input: StoreInput,
  t: SetupTranslate,
  locale: string,
): StoreInput {
  if (input.kind !== "invalid" || locale === SOURCE_LOCALE) return input;
  return {
    kind: "invalid",
    message:
      input.message === APP_LINK_MESSAGE
        ? t("searchAppLink")
        : t("searchInvalidUrl"),
  };
}

function localizedProblem(
  input: StoreInput,
  t: SetupTranslate,
  locale: string,
): string | null {
  const problem = nameTooLongText(input);
  if (problem && input.kind === "name" && locale !== SOURCE_LOCALE) {
    return t("searchTooLong", {
      max: STORE_SEARCH_QUERY_MAX_LENGTH,
      count: countMaxLengthChars(input.q),
    });
  }
  return problem;
}

export function useStoreSearch(
  store: Store,
  country: string,
  value: string,
): StoreSearch {
  const t = useSetupTranslations();
  const locale = useLocale();
  const input = localizedInput(classifyInput(value), t, locale);
  const problem = localizedProblem(input, t, locale);
  const q =
    isSearchable(input) && marketError(store, country) === null ? input.q : "";
  const [term, settleTerm] = useDebouncedValue(q, STORE_SEARCH_DEBOUNCE_MS);
  const firstResultRef = useRef<HTMLButtonElement>(null);

  const query = useQuery({
    ...storeSearchOptions(store, country, term),
    enabled: q !== "" && term === q,
    placeholderData: (previous, previousQuery) =>
      previousQuery?.queryKey[1] === store &&
      previousQuery.queryKey[2] === country
        ? previous
        : undefined,
  });

  const current = q !== "" && term === q;
  const settled = current && query.isSuccess && !query.isPlaceholderData;
  const results = q === "" ? undefined : query.data;

  function enterName(pick: (result: StoreSearchResult) => void) {
    if (input.kind !== "name") return null;
    if (problem) return problem;
    if (!isSearchable(input)) {
      return locale === SOURCE_LOCALE
        ? SHORT_NAME
        : t("searchShort", { count: STORE_SEARCH_MIN_CHARS });
    }
    const enter = enterAction(results, settled);
    if (enter.kind === "pick") pick(enter.result);
    if (enter.kind === "focus") firstResultRef.current?.focus();
    if (enter.kind === "none") settleTerm();
    return null;
  }

  return {
    input,
    problem,
    q,
    results,
    pending: q !== "" && !settled && !(current && query.isError),
    settled,
    error: current ? query.error : null,
    retry: () => {
      if (current) void query.refetch();
    },
    firstResultRef,
    enterName,
  };
}
