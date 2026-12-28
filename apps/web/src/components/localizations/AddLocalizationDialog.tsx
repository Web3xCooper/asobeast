"use client";

import { useTranslations } from "next-intl";
import { useState } from "react";
import { Plus } from "lucide-react";
import type { AppLocalizationsResult } from "@asobeast/shared";
import { Button } from "@/components/ui/button";
import {
  Command,
  CommandEmpty,
  CommandGroup,
  CommandInput,
  CommandItem,
  CommandList,
} from "@/components/ui/command";
import {
  Dialog,
  DialogBody,
  DialogContent,
  DialogDescription,
  DialogHeader,
  DialogTitle,
  DialogTrigger,
} from "@/components/ui/dialog";
import {
  addableGroups,
  type AddableLocalization,
} from "@/lib/app-localizations";
import { localizationName } from "@/lib/localizations";
import { apiErrorMessage } from "@/lib/api";
import { useAddLocalization } from "./useAddLocalization";

export function AddLocalizationDialog({
  id,
  result,
}: {
  id: string;
  result: AppLocalizationsResult;
}) {
  const translate = useTranslations("metadata");
  const [open, setOpen] = useState(false);
  const { add, pending, error, reset } = useAddLocalization(id, () =>
    setOpen(false),
  );
  const groups = addableGroups(result.localizations, result.markets);
  const message = error
    ? apiErrorMessage(error, "Could not add the localization")
    : null;

  function onOpenChange(next: boolean) {
    if (pending) return;
    setOpen(next);
    if (!next) reset();
  }

  const option = ({ localization, readIn }: AddableLocalization) => (
    <CommandItem
      key={localization}
      value={`${localizationName(localization)} ${localization}`}
      disabled={pending}
      onSelect={() => add(localization)}
    >
      <span className="flex min-w-0 flex-1 items-baseline justify-between gap-2">
        <span>{localizationName(localization)}</span>
        {readIn.length > 0 ? (
          <span className="text-caption text-muted-foreground">
            {translate("addLocalizationDialog.readIn")}{" "}
            {readIn.map((country) => country.toUpperCase()).join(", ")}
          </span>
        ) : null}
      </span>
    </CommandItem>
  );

  return (
    <Dialog open={open} onOpenChange={onOpenChange}>
      <DialogTrigger asChild>
        <Button variant="outline" size="sm">
          <Plus aria-hidden />
          {translate("addLocalizationDialog.addLocalization")}
        </Button>
      </DialogTrigger>
      <DialogContent size="md">
        <DialogHeader>
          <DialogTitle>
            {translate("addLocalizationDialog.addALocalization")}
          </DialogTitle>
          <DialogDescription>
            {translate("addLocalizationDialog.pickALanguageYouShip")}
          </DialogDescription>
        </DialogHeader>
        <DialogBody>
          <Command>
            <CommandInput
              placeholder={translate("addLocalizationDialog.searchLanguages")}
              autoFocus
            />
            <CommandList>
              <CommandEmpty>
                {translate("addLocalizationDialog.noLanguageFound")}
              </CommandEmpty>
              {groups.read.length > 0 ? (
                <CommandGroup
                  heading={translate("addLocalizationDialog.readInYourMarkets")}
                >
                  {groups.read.map(option)}
                </CommandGroup>
              ) : null}
              {groups.other.length > 0 ? (
                <CommandGroup
                  heading={translate("addLocalizationDialog.otherLanguages")}
                >
                  {groups.other.map(option)}
                </CommandGroup>
              ) : null}
            </CommandList>
          </Command>
          {message ? (
            <p role="alert" className="text-dense text-destructive">
              {message}
            </p>
          ) : null}
        </DialogBody>
      </DialogContent>
    </Dialog>
  );
}
