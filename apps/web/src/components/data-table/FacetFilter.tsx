"use client";

import { useTranslations } from "next-intl";
import { Check } from "lucide-react";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import {
  Command,
  CommandEmpty,
  CommandGroup,
  CommandInput,
  CommandItem,
  CommandList,
  CommandSeparator,
} from "@/components/ui/command";
import {
  Popover,
  PopoverContent,
  PopoverTrigger,
} from "@/components/ui/popover";
import { cn } from "@/lib/utils";

interface FacetOption<T extends string> {
  value: T;
  label: string;
  swatch?: string;
}

export function FacetFilter<T extends string>({
  title,
  labels,
  options,
  selected,
  counts,
  onChange,
}: {
  title: string;
  labels?: {
    filter: string;
    selected: string;
    search: string;
    empty: string;
    clear?: string;
  };
  options: ReadonlyArray<FacetOption<T>>;
  selected: readonly T[];
  counts?: ReadonlyMap<unknown, number>;
  onChange: (next: T[]) => void;
}) {
  const workspaceText = useTranslations("workspace");
  const toggle = (value: T) =>
    onChange(
      selected.includes(value)
        ? selected.filter((entry) => entry !== value)
        : [...selected, value],
    );

  return (
    <Popover>
      <PopoverTrigger asChild>
        <Button
          variant="outline"
          size="sm"
          aria-label={
            selected.length > 0
              ? (labels?.selected ??
                workspaceText("alerts.filterSelected", {
                  title: title.toLowerCase(),
                  count: String(selected.length),
                }))
              : (labels?.filter ??
                workspaceText("alerts.filterBy", {
                  title: title.toLowerCase(),
                }))
          }
        >
          {title}
          {selected.length > 0 ? (
            <Badge variant="secondary" className="numeric">
              {selected.length}
            </Badge>
          ) : null}
        </Button>
      </PopoverTrigger>
      <PopoverContent
        align="start"
        aria-label={
          labels?.filter ??
          workspaceText("alerts.filterBy", { title: title.toLowerCase() })
        }
        className="w-60 p-0"
      >
        <Command>
          <CommandInput
            placeholder={title}
            aria-label={
              labels?.search ??
              workspaceText("alerts.filterSearch", {
                title: title.toLowerCase(),
              })
            }
          />
          <CommandList>
            <CommandEmpty>
              {labels?.empty ?? workspaceText("alerts.filterNoMatches")}
            </CommandEmpty>
            <CommandGroup>
              {options.map((option) => {
                const checked = selected.includes(option.value);
                return (
                  <CommandItem
                    key={option.value}
                    value={option.label}
                    aria-checked={checked}
                    onSelect={() => toggle(option.value)}
                  >
                    <span
                      aria-hidden
                      className={cn(
                        "flex size-4 items-center justify-center rounded-[4px] border border-input",
                        checked &&
                          "border-foreground bg-foreground text-background",
                      )}
                    >
                      {checked ? <Check className="size-3" /> : null}
                    </span>
                    {option.swatch ? (
                      <span
                        aria-hidden
                        className={cn("size-2 rounded-full", option.swatch)}
                      />
                    ) : null}
                    {option.label}
                    {counts ? (
                      <span className="ml-auto numeric text-label text-faint-foreground">
                        {counts.get(option.value) ?? 0}
                      </span>
                    ) : null}
                  </CommandItem>
                );
              })}
            </CommandGroup>
            {selected.length > 0 ? (
              <>
                <CommandSeparator />
                <CommandGroup>
                  <CommandItem
                    onSelect={() => onChange([])}
                    className="justify-center"
                  >
                    <span>
                      {labels?.clear ?? workspaceText("facetFilterClear")}
                    </span>
                  </CommandItem>
                </CommandGroup>
              </>
            ) : null}
          </CommandList>
        </Command>
      </PopoverContent>
    </Popover>
  );
}
