"use client";

import { useTranslations } from "next-intl";
import Link from "next/link";
import { useEffect, useId, useRef, useState, type ReactNode } from "react";
import { Loader2 } from "lucide-react";
import {
  KEYWORD_FIELD_CHAR_LIMIT,
  type AppLocalizationItem,
  type AppLocalizationStoreSync,
} from "@asobeast/shared";
import { Button } from "@/components/ui/button";
import { Textarea } from "@/components/ui/textarea";
import {
  keywordFieldDraft,
  readingStorefrontNames,
  type KeywordFieldDraft,
} from "@/lib/app-localizations";
import { formatList } from "@/lib/format";
import { seededFieldDraft } from "@/lib/keyword-field-addition";
import { localizationName } from "@/lib/localizations";
import { STORE_CONNECTIONS_PATH } from "@/lib/store-connection-copy";
import { cn } from "@/lib/utils";
import { SaveKeywordFieldDialog } from "./SaveKeywordFieldDialog";
import { useKeywordFieldSave } from "./useKeywordFieldSave";
import { PhraseText } from "@/components/layout/LocalTime";
import { momentPart, type Phrase } from "@/lib/moment-phrase";

function KeywordFieldUsage({
  field,
  countId,
}: {
  field: KeywordFieldDraft;
  countId: string;
}) {
  const translate = useTranslations("metadata");
  const over = field.over > 0;
  return (
    <>
      <div className="flex items-center justify-between gap-3 text-caption">
        <span className="text-muted-foreground">
          {translate("keywordFieldEditor.separateKeywordsWithCommas")}
        </span>
        <span
          id={countId}
          aria-live="polite"
          className={cn(
            "numeric",
            over ? "font-medium text-signal-down" : "text-muted-foreground",
          )}
        >
          {translate("keywordFieldUsage", {
            used: String(field.used),
            limit: String(KEYWORD_FIELD_CHAR_LIMIT),
            over: over ? "yes" : "no",
            excess: String(field.over),
          })}
        </span>
      </div>
      {field.storedAs === null ? null : (
        <p className="text-caption text-muted-foreground">
          {translate("keywordFieldEditor.storedAs")}{" "}
          <span className="font-mono break-all">{field.storedAs}</span>
        </p>
      )}
    </>
  );
}

export function StoreFieldNotice({
  sync,
}: {
  sync: AppLocalizationStoreSync | null;
}) {
  const translate = useTranslations("metadata");
  const imported: Phrase = sync?.at
    ? ["Imported from App Store Connect · last read ", momentPart(sync.at), "."]
    : ["Imported from App Store Connect · waiting for its first read."];
  return (
    <>
      <p className="text-caption text-muted-foreground">
        <PhraseText phrase={imported} />{" "}
        {translate.rich("keywordFieldImportInstructions", {
          link: (text) => (
            <Link
              href={STORE_CONNECTIONS_PATH}
              className="font-medium text-foreground link-underline"
            >
              {text}
            </Link>
          ),
        })}
      </p>
      {sync?.error ? (
        <p role="alert" className="text-dense text-destructive">
          {translate("keywordFieldImportStopped", { error: sync.error })}
        </p>
      ) : null}
    </>
  );
}

export function KeywordFieldEditor({
  id,
  item,
  managed = false,
  sync = null,
  leading,
  proposed = null,
  drafted,
  onProposalSettled,
}: {
  id: string;
  item: AppLocalizationItem;
  managed?: boolean;
  sync?: AppLocalizationStoreSync | null;
  leading?: ReactNode;
  proposed?: readonly string[] | null;
  drafted?: string;
  onProposalSettled?: () => void;
}) {
  const translate = useTranslations("metadata");
  const countId = useId();
  const editor = useRef<HTMLTextAreaElement>(null);
  const saveButton = useRef<HTMLButtonElement>(null);
  const name = localizationName(item.localization);
  const [draft, setDraft] = useState<string | null>(() =>
    seededFieldDraft(
      item.phrases,
      { fromDraft: drafted, fieldAdd: proposed },
      managed,
    ),
  );
  const [handedIn] = useState(drafted !== undefined && !managed);
  useEffect(() => {
    if (!handedIn) return;
    editor.current?.scrollIntoView({ block: "center" });
    editor.current?.focus({ preventScroll: true });
  }, [handedIn]);
  const stored = item.phrases.join(",");
  const text = managed ? stored : (draft ?? stored);
  const field = keywordFieldDraft(text, item.phrases);
  const over = field.over > 0;
  const {
    checking,
    saving,
    review,
    error,
    clearError,
    request,
    confirm,
    dismiss,
  } = useKeywordFieldSave(id, item, () => {
    setDraft(null);
    onProposalSettled?.();
  });
  const busy = checking || saving;

  return (
    <div className="flex flex-col gap-3">
      {managed ? <StoreFieldNotice sync={sync} /> : null}
      <Textarea
        ref={editor}
        value={text}
        onChange={(event) => {
          setDraft(event.target.value);
          clearError();
        }}
        readOnly={managed || busy}
        rows={3}
        spellCheck={false}
        dir="auto"
        aria-label={translate("keywordFieldEditor.keywordField", { name })}
        aria-describedby={countId}
        aria-invalid={managed ? undefined : over}
        className="bg-card"
        placeholder={
          managed
            ? undefined
            : translate("keywordFieldEditor.fitnessWorkoutRunningCardio")
        }
      />
      <KeywordFieldUsage field={field} countId={countId} />
      {item.readBy.length === 0 ? (
        <p className="text-caption text-muted-foreground">
          {translate("keywordFieldUnreadMarkets", {
            name,
            markets: formatList(readingStorefrontNames(item.localization)),
          })}
        </p>
      ) : null}
      {managed ? null : (
        <>
          {error && review === null ? (
            <p role="alert" className="text-dense text-destructive">
              {error}
            </p>
          ) : null}
          <div className="flex flex-wrap items-center justify-between gap-2">
            <div>{leading}</div>
            <Button
              ref={saveButton}
              disabled={over || (!field.changed && field.phrases.length === 0)}
              aria-disabled={busy || undefined}
              onClick={() => {
                if (!busy) request(text);
              }}
            >
              {busy ? <Loader2 className="animate-spin" /> : null}
              {busy
                ? translate("keywordFieldEditor.saving")
                : translate("keywordFieldEditor.saveKeywordField")}
            </Button>
          </div>
          {review ? (
            <SaveKeywordFieldDialog
              preview={review}
              pending={saving}
              error={error}
              onConfirm={confirm}
              onClose={dismiss}
              returnFocus={() =>
                (saveButton.current?.disabled
                  ? editor.current
                  : saveButton.current
                )?.focus()
              }
            />
          ) : null}
        </>
      )}
    </div>
  );
}
