"use client";

import { useLocale, useTranslations } from "next-intl";
import { useCallback, useId, useState, type FormEvent } from "react";
import { useMutation, useQueryClient } from "@tanstack/react-query";
import { Loader2 } from "lucide-react";
import { toast } from "sonner";
import {
  countChars,
  REVIEW_REPLY_MAX_CHARS,
  REVIEW_REPLY_TEMPLATE_NAME_MAX,
  replyTemplateProblem,
  STORES,
  type Store,
} from "@asobeast/shared";
import { Button } from "@/components/ui/button";
import {
  Dialog,
  DialogBody,
  DialogContent,
  DialogDescription,
  DialogFooter,
  DialogHeader,
  DialogTitle,
} from "@/components/ui/dialog";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from "@/components/ui/select";
import { Textarea } from "@/components/ui/textarea";
import {
  apiErrorMessage,
  createReplyTemplate,
  isConflict,
  isNotFound,
  updateReplyTemplate,
} from "@/lib/api";
import { formatNumber, storeLabel } from "@/lib/format";
import { literalOf } from "@/lib/literal";
import { invalidateReplyTemplates } from "@/lib/queries";
import { useSingleFlight } from "@/lib/single-flight";
import { cn } from "@/lib/utils";
import { changedFields, playLimitNote } from "./reply-template-form";

const BOTH_STORES = "both";

export interface ReplyTemplateDraft {
  id: string | null;
  name: string;
  text: string;
  store: Store | null;
}

function StoreField({
  store,
  onChange,
}: {
  store: Store | null;
  onChange: (store: Store | null) => void;
}) {
  const translate = useTranslations("workspace.settings");
  const id = useId();
  return (
    <div className="flex flex-col gap-2">
      <Label htmlFor={id}>{translate("templateStore")}</Label>
      <Select
        value={store ?? BOTH_STORES}
        onValueChange={(next) => onChange(literalOf(STORES, next) ?? null)}
      >
        <SelectTrigger id={id} className="w-full">
          <SelectValue />
        </SelectTrigger>
        <SelectContent>
          <SelectItem value={BOTH_STORES}>
            {translate("templateBothStores")}
          </SelectItem>
          {STORES.map((option) => (
            <SelectItem key={option} value={option}>
              {storeLabel(option)}
            </SelectItem>
          ))}
        </SelectContent>
      </Select>
    </div>
  );
}

function TextField({
  text,
  problem,
  note,
  onChange,
}: {
  text: string;
  problem: string | null;
  note: string | null;
  onChange: (text: string) => void;
}) {
  const translate = useTranslations("workspace.settings");
  const id = useId();
  const hintId = useId();
  const counterId = useId();
  const noticeId = useId();
  return (
    <div className="flex flex-col gap-2">
      <Label htmlFor={id}>{translate("templateText")}</Label>
      <Textarea
        id={id}
        dir="auto"
        value={text}
        onChange={(event) => onChange(event.target.value)}
        aria-invalid={problem !== null || undefined}
        aria-describedby={`${hintId} ${counterId} ${noticeId}`}
        className="min-h-28"
      />
      <p id={counterId} className="text-caption text-muted-foreground numeric">
        {`${countChars(text.trim())} / ${REVIEW_REPLY_MAX_CHARS}`}
      </p>
      <p
        id={noticeId}
        aria-live="polite"
        className={cn(
          "text-caption",
          problem ? "text-destructive" : "text-warning",
        )}
      >
        {problem ?? note}
      </p>
      <p id={hintId} className="text-caption text-muted-foreground">
        {translate("templateVariables")}
      </p>
    </div>
  );
}

function ReplyTemplateForm({
  draft,
  onSaved,
}: {
  draft: ReplyTemplateDraft;
  onSaved: () => void;
}) {
  const translate = useTranslations("workspace.settings");
  const locale = useLocale();
  const queryClient = useQueryClient();
  const nameId = useId();
  const errorId = useId();
  const [name, setName] = useState(draft.name);
  const [store, setStore] = useState(draft.store);
  const [text, setText] = useState(draft.text);
  const problem = replyTemplateProblem(text);
  const ready = name.trim() !== "" && text.trim() !== "" && problem === null;

  const saving = useMutation({
    mutationFn: async () => {
      const body = { name: name.trim(), text: text.trim(), store };
      if (draft.id === null) return createReplyTemplate(body);
      const changes = changedFields(draft, body);
      return changes && updateReplyTemplate(draft.id, changes);
    },
    onSuccess: (saved) => {
      if (saved) toast.success(translate("templateSaved"));
    },
    onSettled: () => invalidateReplyTemplates(queryClient),
  });
  const { mutateAsync } = saving;
  const save = useCallback(
    (onSuccess: () => void) => mutateAsync(undefined, { onSuccess }),
    [mutateAsync],
  );
  const saveOnce = useSingleFlight({ mutateAsync: save });
  const nameTaken = isConflict(saving.error);
  const saveProblem = saving.error
    ? isNotFound(saving.error)
      ? translate("templateDeletedWhileOpen")
      : apiErrorMessage(saving.error, translate("saveTemplateFailed"))
    : null;

  function rename(next: string) {
    setName(next);
    if (nameTaken) saving.reset();
  }

  function submit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    saveOnce(onSaved);
  }

  return (
    <form onSubmit={submit} className="flex min-h-0 flex-col gap-4">
      <DialogBody>
        <div className="flex flex-col gap-2">
          <Label htmlFor={nameId}>{translate("templateName")}</Label>
          <Input
            id={nameId}
            dir="auto"
            value={name}
            maxLength={REVIEW_REPLY_TEMPLATE_NAME_MAX}
            autoComplete="off"
            aria-invalid={nameTaken || undefined}
            aria-describedby={nameTaken ? errorId : undefined}
            onChange={(event) => rename(event.target.value)}
          />
        </div>
        <StoreField store={store} onChange={setStore} />
        <TextField
          text={text}
          problem={problem}
          note={playLimitNote(text, store, (limit) =>
            translate("playLimitNote", {
              limit: formatNumber(limit, locale),
            }),
          )}
          onChange={setText}
        />
        {saving.error ? (
          <p id={errorId} role="alert" className="text-dense text-destructive">
            {saveProblem}
          </p>
        ) : null}
      </DialogBody>
      <DialogFooter>
        <Button
          type="submit"
          disabled={!ready}
          aria-disabled={saving.isPending || undefined}
        >
          {saving.isPending ? <Loader2 className="animate-spin" /> : null}
          {translate("saveTemplate")}
        </Button>
      </DialogFooter>
    </form>
  );
}

export function ReplyTemplateDialog({
  open,
  draft,
  onOpenChange,
  onSaved,
  onCloseAutoFocus,
}: {
  open: boolean;
  draft: ReplyTemplateDraft;
  onOpenChange: (open: boolean) => void;
  onSaved: () => void;
  onCloseAutoFocus: (event: Event) => void;
}) {
  const translate = useTranslations("workspace.settings");
  return (
    <Dialog open={open} onOpenChange={onOpenChange}>
      <DialogContent onCloseAutoFocus={onCloseAutoFocus}>
        <DialogHeader>
          <DialogTitle>
            {draft.id === null
              ? translate("addTemplate")
              : translate("editTemplate")}
          </DialogTitle>
          <DialogDescription>
            {translate("templateDescription")}
          </DialogDescription>
        </DialogHeader>
        <ReplyTemplateForm draft={draft} onSaved={onSaved} />
      </DialogContent>
    </Dialog>
  );
}
