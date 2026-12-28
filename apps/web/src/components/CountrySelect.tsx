"use client";

import { useSetupTranslations } from "@/components/onboarding/setup-translate";

import { useLocale, useTranslations } from "next-intl";
import { useId } from "react";
import { COUNTRY_PATTERN, SOURCE_LOCALE, type Store } from "@asobeast/shared";
import { Input } from "@/components/ui/input";
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from "@/components/ui/select";
import { COUNTRY_OPTIONS, OTHER, marketError } from "@/lib/countries";
import { formatCountryForLocale, storeLabel } from "@/lib/format";

const countryLabel = (code: string, locale: string) =>
  `${code.toUpperCase()} · ${formatCountryForLocale(code, locale)}`;

export function CountrySelect({
  id,
  store,
  value,
  onChange,
  ariaLabel,
}: {
  id?: string;
  store: Store;
  value: string;
  onChange: (code: string) => void;
  ariaLabel?: string;
}) {
  const workspaceText = useTranslations("workspace");
  const t = useSetupTranslations();
  const locale = useLocale();
  const errorId = useId();
  const other = value === "" || !COUNTRY_OPTIONS.includes(value);
  const error = other && value.length === 2 ? marketError(store, value) : null;

  return (
    <div className="flex flex-col gap-2">
      <Select
        value={other ? OTHER : value}
        onValueChange={(next) => onChange(next === OTHER ? "" : next)}
      >
        <SelectTrigger id={id} aria-label={ariaLabel} className="w-[220px]">
          <SelectValue>
            {other
              ? workspaceText("countrySelectOther")
              : countryLabel(value, locale)}
          </SelectValue>
        </SelectTrigger>
        <SelectContent>
          {COUNTRY_OPTIONS.map((code) => (
            <SelectItem key={code} value={code}>
              {countryLabel(code, locale)}
            </SelectItem>
          ))}
          <SelectItem value={OTHER}>
            {workspaceText("countrySelectOther")}
          </SelectItem>
        </SelectContent>
      </Select>
      {other ? (
        <Input
          aria-label={workspaceText("countrySelectStorefrontCountryCode")}
          value={value}
          onChange={(event) => onChange(event.target.value.toLowerCase())}
          placeholder={workspaceText("countrySelectTwoLetterCodeEGSe")}
          maxLength={2}
          className="w-[220px]"
          aria-invalid={error !== null}
          aria-describedby={error ? errorId : undefined}
        />
      ) : null}
      {error ? (
        <p id={errorId} className="text-caption text-destructive">
          {locale === SOURCE_LOCALE
            ? error
            : COUNTRY_PATTERN.test(value)
              ? t("unsupportedCountry", {
                  market: formatCountryForLocale(value, locale),
                  store: storeLabel(store),
                })
              : t("invalidCountryCode")}
        </p>
      ) : null}
    </div>
  );
}
