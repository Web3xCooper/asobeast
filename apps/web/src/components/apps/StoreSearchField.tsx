"use client";

import {
  useSetupTranslations,
  type SetupTranslate,
} from "@/components/onboarding/setup-translate";

import { useLocale, useTranslations } from "next-intl";
import { useId, type ReactNode, type Ref } from "react";
import { Info } from "lucide-react";
import type { Store, StoreSearchResult } from "@asobeast/shared";
import { AppIcon } from "@/components/AppIcon";
import { Alert, AlertDescription } from "@/components/ui/alert";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Skeleton } from "@/components/ui/skeleton";
import {
  formatCountryForLocale,
  formatNumber,
  formatRating,
  storeLabel,
} from "@/lib/format";
import { ApiError } from "@/lib/api";
import { SOURCE_LOCALE } from "@asobeast/shared";
import { searchErrorText, searchRetryable } from "./store-search";

function localizedSearchError(
  error: unknown,
  t: SetupTranslate,
  locale: string,
): string {
  if (locale === SOURCE_LOCALE) return searchErrorText(error);
  if (error instanceof ApiError) {
    if (error.envelope.statusCode === 429) return error.envelope.message;
    if (error.envelope.statusCode === 502) return t("searchStoreUnavailable");
    if (error.envelope.statusCode === 400) return t("searchBadName");
  }
  return t("searchFailed");
}
import type { StoreSearch } from "./useStoreSearch";

const SKELETON_ROWS = 4;
const ICON_SIZE = 32;

function ResultRow({
  result,
  onPick,
  buttonRef,
}: {
  result: StoreSearchResult;
  onPick: (result: StoreSearchResult) => void;
  buttonRef?: Ref<HTMLButtonElement>;
}) {
  const t = useSetupTranslations();
  const locale = useLocale();
  const average =
    result.ratingAvg === null ? null : formatRating(result.ratingAvg);
  const rating =
    average === null || result.ratingCount === null
      ? average
      : t("searchRatings", {
          rating: average,
          count: formatNumber(result.ratingCount, locale),
        });
  return (
    <li>
      <button
        ref={buttonRef}
        type="button"
        onClick={() => onPick(result)}
        className="flex w-full min-w-0 items-center gap-3 rounded-md px-2 py-1.5 text-left outline-none transition-colors duration-150 hover:bg-muted/40 focus-visible:ring-2 focus-visible:ring-ring"
      >
        <AppIcon src={result.iconUrl} size={ICON_SIZE} />
        <span className="flex min-w-0 flex-col">
          <span className="truncate text-body font-medium">{result.title}</span>
          {result.developer ? (
            <span className="truncate text-caption text-muted-foreground">
              {result.developer}
            </span>
          ) : null}
        </span>
        {rating ? (
          <span className="numeric ml-auto shrink-0 text-caption text-muted-foreground">
            {rating}
          </span>
        ) : null}
      </button>
    </li>
  );
}

function StoreSearchResults({
  listId,
  store,
  country,
  search,
  onPick,
}: {
  listId: string;
  store: Store;
  country: string;
  search: StoreSearch;
  onPick: (result: StoreSearchResult) => void;
}) {
  const translateCopy = useTranslations("appManagement.storeSearchFieldCopy");
  const translate = useTranslations("appManagement");
  const t = useSetupTranslations();
  const locale = useLocale();
  if (search.error) {
    return (
      <div className="flex items-center justify-between gap-3">
        <p role="alert" className="text-body text-destructive">
          {localizedSearchError(search.error, t, locale)}
        </p>
        {searchRetryable(search.error) ? (
          <Button
            type="button"
            variant="outline"
            size="sm"
            onClick={search.retry}
          >
            {translate("retry")}
          </Button>
        ) : null}
      </div>
    );
  }
  if (!search.results) {
    return search.pending ? (
      <div aria-hidden className="flex flex-col gap-2">
        {Array.from({ length: SKELETON_ROWS }, (_, index) => (
          <Skeleton key={index} className="h-10" />
        ))}
      </div>
    ) : null;
  }
  if (search.settled && search.results.length === 0) {
    return (
      <p role="status" className="text-body text-muted-foreground">
        {translateCopy("noListing", {
          query: search.q,
          market: formatCountryForLocale(country, locale),
        })}
      </p>
    );
  }
  return (
    <ul
      id={listId}
      role="list"
      aria-label={translateCopy("results", {
        store: storeLabel(store),
        market: formatCountryForLocale(country, locale),
      })}
      aria-busy={search.pending}
      className="flex max-h-64 flex-col gap-1 overflow-y-auto"
    >
      {search.results.map((result, index) => (
        <ResultRow
          key={result.storeAppId}
          result={result}
          onPick={onPick}
          buttonRef={index === 0 ? search.firstResultRef : undefined}
        />
      ))}
    </ul>
  );
}

export function StoreSearchField({
  id,
  label,
  hint,
  placeholder,
  store,
  country,
  value,
  onChange,
  onPick,
  search,
  error,
  note,
  autoFocus,
  children,
}: {
  id: string;
  label: string;
  hint: string;
  placeholder: string;
  store: Store;
  country: string;
  value: string;
  onChange: (value: string) => void;
  onPick: (result: StoreSearchResult) => void;
  search: StoreSearch;
  error: string | null;
  note: string | null;
  autoFocus?: boolean;
  children?: ReactNode;
}) {
  const listId = useId();
  const hintId = `${id}-hint`;
  const errorId = `${id}-error`;
  const shownError = error ?? search.problem;
  const listed =
    !search.error && search.results !== undefined && search.results.length > 0;
  return (
    <div className="flex flex-col gap-2">
      <Label htmlFor={id}>{label}</Label>
      <div className="flex flex-col gap-2 sm:flex-row">
        <Input
          id={id}
          type="text"
          inputMode="search"
          autoComplete="off"
          autoCapitalize="none"
          spellCheck={false}
          value={value}
          onChange={(event) => onChange(event.target.value)}
          placeholder={placeholder}
          autoFocus={autoFocus}
          aria-invalid={shownError !== null}
          aria-describedby={shownError ? `${errorId} ${hintId}` : hintId}
          aria-controls={listed ? listId : undefined}
        />
        {children}
      </div>
      <p id={hintId} className="text-caption text-muted-foreground">
        {hint}
      </p>
      {shownError ? (
        <p
          id={errorId}
          role="alert"
          className="text-body text-destructive wrap-anywhere"
        >
          {shownError}
        </p>
      ) : null}
      {note ? (
        <Alert>
          <Info />
          <AlertDescription>{note}</AlertDescription>
        </Alert>
      ) : null}
      {search.q === "" ? null : (
        <StoreSearchResults
          listId={listId}
          store={store}
          country={country}
          search={search}
          onPick={onPick}
        />
      )}
    </div>
  );
}
