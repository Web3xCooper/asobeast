"use client";

import { useTranslations } from "next-intl";
import type { Ref } from "react";
import { X } from "lucide-react";
import {
  ACTION_DISMISS_REASONS,
  type ActionDismissReason,
} from "@asobeast/shared";
import { Button } from "@/components/ui/button";
import {
  DropdownMenu,
  DropdownMenuContent,
  DropdownMenuItem,
  DropdownMenuSeparator,
  DropdownMenuSub,
  DropdownMenuSubContent,
  DropdownMenuSubTrigger,
  DropdownMenuTrigger,
} from "@/components/ui/dropdown-menu";
import { ACTION_DISMISS_REASON_LABEL } from "./action-history";
import { useBusyMenu } from "@/lib/use-busy-menu";

type OnDismiss = (reason?: ActionDismissReason) => void;

function DismissItems({ onDismiss }: { onDismiss: OnDismiss }) {
  const translate = useTranslations("actions");
  return (
    <>
      {ACTION_DISMISS_REASONS.map((reason) => (
        <DropdownMenuItem key={reason} onSelect={() => onDismiss(reason)}>
          {ACTION_DISMISS_REASON_LABEL[reason]}
        </DropdownMenuItem>
      ))}
      <DropdownMenuSeparator />
      <DropdownMenuItem onSelect={() => onDismiss()}>
        {translate("dismissWithoutAReason")}
      </DropdownMenuItem>
    </>
  );
}

export function ActionDismissSubMenu({
  onDismiss,
  triggerRef,
}: {
  onDismiss: OnDismiss;
  triggerRef?: Ref<HTMLDivElement>;
}) {
  const translate = useTranslations("actions");
  return (
    <DropdownMenuSub>
      <DropdownMenuSubTrigger ref={triggerRef}>
        {translate("dismiss")}
      </DropdownMenuSubTrigger>
      <DropdownMenuSubContent>
        <DismissItems onDismiss={onDismiss} />
      </DropdownMenuSubContent>
    </DropdownMenuSub>
  );
}

export function ActionDismissMenu({
  onDismiss,
  busy,
  className,
}: {
  onDismiss: OnDismiss;
  busy: boolean;
  className?: string;
}) {
  const translate = useTranslations("actions");
  const menu = useBusyMenu(busy);

  return (
    <DropdownMenu {...menu}>
      <DropdownMenuTrigger asChild>
        <Button
          variant="ghost"
          size="sm"
          aria-disabled={busy || undefined}
          data-command="dismiss"
          className={className}
        >
          <X aria-hidden />
          {translate("dismiss")}
        </Button>
      </DropdownMenuTrigger>
      <DropdownMenuContent align="end">
        <DismissItems onDismiss={onDismiss} />
      </DropdownMenuContent>
    </DropdownMenu>
  );
}
