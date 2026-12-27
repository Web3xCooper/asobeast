"use client";

import { useTranslations } from "next-intl";
import { useMutation, useQueryClient } from "@tanstack/react-query";
import { toast } from "sonner";
import type { ReviewReplyTemplate } from "@asobeast/shared";
import { apiErrorMessage, deleteReplyTemplate, isNotFound } from "@/lib/api";
import { invalidateReplyTemplates } from "@/lib/queries";
import { DeleteChannelDialog } from "./alert-channel/DeleteChannelDialog";

export function DeleteReplyTemplateButton({
  template: { id, name },
}: {
  template: ReviewReplyTemplate;
}) {
  const tFeedback = useTranslations("workspace.settings");
  const queryClient = useQueryClient();
  const removing = useMutation({
    mutationFn: () =>
      deleteReplyTemplate(id).catch((error: unknown) => {
        if (!isNotFound(error)) throw error;
      }),
    onSuccess: () => toast.success(tFeedback("templateDeleted")),
    onError: (error) =>
      toast.error(apiErrorMessage(error, tFeedback("deleteTemplateFailed"))),
    onSettled: () => invalidateReplyTemplates(queryClient),
  });

  return (
    <DeleteChannelDialog
      label={name}
      title={tFeedback("deleteTemplateNamed", { name })}
      description={tFeedback("deleteTemplateDescription")}
      cancelLabel={tFeedback("keepTemplate")}
      pending={removing.isPending}
      onDelete={() => removing.mutateAsync()}
    />
  );
}
