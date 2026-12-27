"use client";

import { useTranslations } from "next-intl";
import type { Ref } from "react";
import { Copy } from "lucide-react";
import { toast } from "sonner";
import type { Store } from "@asobeast/shared";
import { Button } from "@/components/ui/button";
import { copyText } from "@/lib/copy-text";
import {
  CONSOLE_NAMES,
  consoleCopy,
  type ListingDraftField,
  type ListingDraftValues,
} from "@/lib/listing-draft";
import { METADATA_FIELD_LABELS } from "@/lib/metadata-display";

async function copyWithToast(text: string, copied: string, refused: string) {
  if (await copyText(text)) toast.success(copied);
  else toast.error(refused);
}

export function CopyFieldButton({
  field,
  value,
}: {
  field: ListingDraftField;
  value: string;
}) {
  const copy = useTranslations("metadata");
  const label = METADATA_FIELD_LABELS[field];
  return (
    <Button
      variant="ghost"
      size="icon-sm"
      aria-label={copy("draftCopyField", { field: label.toLowerCase() })}
      onClick={() =>
        void copyWithToast(
          value,
          copy("draftFieldCopied", { field: label }),
          copy("draftCopyRefused"),
        )
      }
    >
      <Copy aria-hidden />
    </Button>
  );
}

export function CopyDraftButton({
  ref,
  store,
  values,
  primary,
}: {
  ref?: Ref<HTMLButtonElement>;
  store: Store;
  values: ListingDraftValues;
  primary: boolean;
}) {
  const copy = useTranslations("metadata");
  const consoleName = CONSOLE_NAMES[store];
  return (
    <Button
      ref={ref}
      variant={primary ? "default" : "outline"}
      onClick={() =>
        void copyWithToast(
          consoleCopy(store, values),
          copy("draftCopiedFor", { console: consoleName }),
          copy("draftCopyRefused"),
        )
      }
    >
      <Copy aria-hidden />
      <span>{copy("draftCopyFor", { console: consoleName })}</span>
    </Button>
  );
}
