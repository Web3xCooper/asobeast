import { INVITE_PATH, type WorkspaceInviteCreated } from "@asobeast/shared";

export interface InviteOutcome {
  message: string;
  link: string | null;
}

export interface InviteOutcomeCopy {
  sent: (email: string) => string;
  link: (email: string) => string;
  failed: (email: string) => string;
}

export function inviteOutcome(
  invite: WorkspaceInviteCreated,
  copy: InviteOutcomeCopy,
): InviteOutcome {
  if (invite.delivered) {
    return { message: copy.sent(invite.email), link: null };
  }
  if (invite.acceptPath !== INVITE_PATH) {
    return {
      message: copy.link(invite.email),
      link: invite.acceptPath,
    };
  }
  return {
    message: copy.failed(invite.email),
    link: null,
  };
}
