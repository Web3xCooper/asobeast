"use client";

import { useTranslations } from "next-intl";
import { useId, useState } from "react";
import { Tag } from "lucide-react";
import {
  isKeywordTag,
  KEYWORD_TAGS_MAX,
  normalizeKeywordTag,
  type KeywordTagAction,
  type TrackedKeywordItem,
} from "@asobeast/shared";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import {
  Popover,
  PopoverContent,
  PopoverTrigger,
} from "@/components/ui/popover";
import { bulkTagTargets, tagSuggestions } from "@/lib/keyword-tags";

export function BulkTagPopover({
  keywords,
  marketTags,
  disabled,
  onApply,
}: {
  keywords: readonly TrackedKeywordItem[];
  marketTags: readonly string[];
  disabled: boolean;
  onApply: (
    action: KeywordTagAction,
    keywordIds: string[],
    tag: string,
  ) => void;
}) {
  const translate = useTranslations("keywords");
  const inputId = useId();
  const [open, setOpen] = useState(false);
  const [input, setInput] = useState("");
  const tag = normalizeKeywordTag(input);
  const valid = isKeywordTag(tag);
  const { taggable, tagged, atLimit } = bulkTagTargets(keywords, tag);

  function apply(action: KeywordTagAction, keywordIds: string[]) {
    onApply(action, keywordIds, tag);
    setOpen(false);
  }

  return (
    <Popover
      open={open}
      onOpenChange={(next) => {
        if (next && disabled) return;
        setOpen(next);
      }}
    >
      <PopoverTrigger asChild>
        <Button
          variant="outline"
          size="sm"
          aria-disabled={disabled || undefined}
        >
          <Tag />
          {translate("tag")}
        </Button>
      </PopoverTrigger>
      <PopoverContent
        align="start"
        aria-label={translate("tagKeywords")}
        className="flex w-72 flex-col gap-3"
      >
        <div className="flex flex-col gap-2">
          <Label htmlFor={inputId}>{translate("tagToAddOrRemove")}</Label>
          <Input
            id={inputId}
            value={input}
            onChange={(event) => setInput(event.target.value)}
          />
          <div className="flex flex-wrap gap-1">
            {tagSuggestions([], marketTags).map((suggestion) => (
              <Button
                key={suggestion}
                type="button"
                variant="outline"
                size="xs"
                onClick={() => setInput(suggestion)}
              >
                {suggestion}
              </Button>
            ))}
          </div>
        </div>
        {valid && atLimit.length > 0 ? (
          <p className="text-caption text-muted-foreground">
            {translate("skipsAtTheTagLimit", {
              quantity: atLimit.length,
              count: String(atLimit.length),
              limit: String(KEYWORD_TAGS_MAX),
              keywords: atLimit.join(", "),
            })}
          </p>
        ) : null}
        <div className="flex flex-wrap gap-2">
          <Button
            size="sm"
            disabled={!valid || taggable.length === 0}
            onClick={() => apply("tag", taggable)}
          >
            {translate("addToCount", {
              quantity: taggable.length,
              count: String(taggable.length),
            })}
          </Button>
          <Button
            size="sm"
            variant="outline"
            disabled={!valid || tagged.length === 0}
            onClick={() => apply("untag", tagged)}
          >
            {translate("removeFromCount", {
              quantity: tagged.length,
              count: String(tagged.length),
            })}
          </Button>
        </div>
      </PopoverContent>
    </Popover>
  );
}
