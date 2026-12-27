"use client";

import { useTranslations } from "next-intl";
import { useState } from "react";
import type { FormEvent } from "react";
import { useMutation, useQueryClient } from "@tanstack/react-query";
import { Loader2, UserPlus } from "lucide-react";
import type { WorkspaceInviteCreated } from "@asobeast/shared";
import { Button } from "@/components/ui/button";
import {
  Dialog,
  DialogBody,
  DialogContent,
  DialogDescription,
  DialogFooter,
  DialogHeader,
  DialogTitle,
  DialogTrigger,
} from "@/components/ui/dialog";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { inviteMember, apiErrorMessage } from "@/lib/api";
import { invalidateWorkspaceTeamMutation } from "@/lib/queries";
import { useSingleFlight } from "@/lib/single-flight";
import { inviteOutcome } from "./invite-outcome";

export function InviteMemberDialog() {
  const translate = useTranslations("workspace.settings");
  const queryClient = useQueryClient();
  const [open, setOpen] = useState(false);
  const [email, setEmail] = useState("");
  const [created, setCreated] = useState<WorkspaceInviteCreated | null>(null);
  const [error, setError] = useState<string | null>(null);

  const mutation = useMutation({
    mutationFn: () => inviteMember(email.trim()),
    onSuccess: (invite) => {
      setCreated(invite);
      setEmail("");
      invalidateWorkspaceTeamMutation(queryClient);
    },
    onError: (err) => setError(apiErrorMessage(err, translate("inviteFailed"))),
  });
  const inviteOnce = useSingleFlight(mutation);

  const outcome = created
    ? inviteOutcome(created, {
        sent: (address) => translate("inviteSentTo", { email: address }),
        link: (address) =>
          translate("inviteEmailFailedLink", { email: address }),
        failed: (address) => translate("inviteEmailFailed", { email: address }),
      })
    : null;

  function submit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    setError(null);
    inviteOnce();
  }

  function change(next: boolean) {
    setOpen(next);
    if (!next) {
      setCreated(null);
      setError(null);
    }
  }

  return (
    <Dialog open={open} onOpenChange={change}>
      <DialogTrigger asChild>
        <Button size="sm" variant="outline">
          <UserPlus />
          {translate("inviteMember")}
        </Button>
      </DialogTrigger>
      <DialogContent>
        <DialogHeader>
          <DialogTitle>{translate("inviteAMember")}</DialogTitle>
          <DialogDescription>
            {translate("inviteDescription")}
          </DialogDescription>
        </DialogHeader>
        {outcome ? (
          <DialogBody className="gap-2">
            <p className="text-body">{outcome.message}</p>
            {outcome.link ? (
              <code className="rounded-md bg-muted px-2 py-1.5 text-caption break-all">
                {outcome.link}
              </code>
            ) : null}
          </DialogBody>
        ) : (
          <form onSubmit={submit} className="flex min-h-0 flex-col gap-4">
            <DialogBody>
              <div className="flex flex-col gap-2">
                <Label htmlFor="invite-email">{translate("email")}</Label>
                <Input
                  id="invite-email"
                  type="email"
                  inputMode="email"
                  autoComplete="email"
                  spellCheck={false}
                  value={email}
                  onChange={(event) => setEmail(event.target.value)}
                  aria-invalid={error !== null}
                  required
                />
              </div>
              {error ? (
                <p className="text-body text-destructive">{error}</p>
              ) : null}
            </DialogBody>
            <DialogFooter>
              <Button
                type="submit"
                aria-disabled={mutation.isPending || undefined}
              >
                {mutation.isPending ? (
                  <Loader2 className="animate-spin" />
                ) : null}
                {translate("sendInvitation")}
              </Button>
            </DialogFooter>
          </form>
        )}
      </DialogContent>
    </Dialog>
  );
}
