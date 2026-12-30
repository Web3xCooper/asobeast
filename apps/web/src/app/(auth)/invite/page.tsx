import { Suspense } from "react";
import { AuthCardSkeleton } from "@/components/auth/AuthCardSkeleton";
import { AcceptInviteForm } from "@/components/auth/AcceptInviteForm";

export default function InvitePage() {
  return (
    <Suspense fallback={<AuthCardSkeleton description />}>
      <AcceptInviteForm />
    </Suspense>
  );
}
