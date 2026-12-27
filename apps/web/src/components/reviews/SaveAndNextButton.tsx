"use client";

import { useTranslations } from "next-intl";
import { Button } from "@/components/ui/button";

export function SaveAndNextButton({
  written,
  disabled,
  going,
  onGo,
}: {
  written: boolean;
  disabled: boolean;
  going: boolean;
  onGo: () => void;
}) {
  const copyText = useTranslations("workspace.queue.composer");
  return (
    <Button
      variant="outline"
      size="sm"
      disabled={disabled}
      aria-disabled={going || undefined}
      onClick={onGo}
    >
      <span>{written ? copyText("saveNext") : copyText("next")}</span>
    </Button>
  );
}
