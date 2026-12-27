"use client";

import { useTranslations } from "next-intl";
import { useEffect, useRef } from "react";
import Link from "next/link";
import { useRouter, useSearchParams } from "next/navigation";
import { useMutation, useQueryClient } from "@tanstack/react-query";
import { Loader2 } from "lucide-react";
import { toast } from "sonner";
import { Button } from "@/components/ui/button";
import { PANEL_HEADER } from "@/components/layout/panel-classes";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { ApiError, completePlaySignIn } from "@/lib/api";
import { invalidateStoreConnectionMutation } from "@/lib/queries";
import { STORE_CONNECTIONS_PATH } from "@/lib/store-connection-copy";

function ReturnCard({
  title,
  description,
  pending = false,
}: {
  title: string;
  description: string;
  pending?: boolean;
}) {
  const translate = useTranslations("workspace.integrations");
  return (
    <Card>
      <CardHeader className={PANEL_HEADER}>
        <CardTitle asChild>
          <h1>{title}</h1>
        </CardTitle>
      </CardHeader>
      <CardContent className="flex flex-col items-start gap-4">
        <p
          role={pending ? "status" : undefined}
          className="max-w-[70ch] text-body text-muted-foreground"
        >
          {description}
        </p>
        {pending ? (
          <Loader2
            aria-hidden="true"
            className="animate-spin text-muted-foreground"
          />
        ) : (
          <Button asChild variant="outline">
            <Link href={STORE_CONNECTIONS_PATH}>
              {translate("backToStoreConnections")}
            </Link>
          </Button>
        )}
      </CardContent>
    </Card>
  );
}

export function PlaySignInReturn() {
  const translate = useTranslations("workspace.integrations");
  const params = useSearchParams();
  const router = useRouter();
  const queryClient = useQueryClient();
  const code = params.get("code") ?? "";
  const state = params.get("state") ?? "";
  const denied = params.get("error") !== null;
  const ready = !denied && code !== "" && state !== "";
  const started = useRef(false);
  const { mutate, isError, error } = useMutation({
    mutationFn: () => completePlaySignIn({ code, state }),
    onSuccess: () => {
      invalidateStoreConnectionMutation(queryClient);
      toast.success(translate("playConnected"));
      router.replace(STORE_CONNECTIONS_PATH);
    },
  });

  useEffect(() => {
    if (!ready || started.current) return;
    started.current = true;
    mutate();
  }, [ready, mutate]);

  if (denied) {
    return (
      <ReturnCard
        title={translate("googleSignInWasCancelled")}
        description={translate("googleSignInCancelledHelp")}
      />
    );
  }
  if (!ready) {
    return (
      <ReturnCard
        title={translate("googleSignInIncomplete")}
        description={translate("googleSignInIncompleteHelp")}
      />
    );
  }
  if (isError) {
    return (
      <ReturnCard
        title={translate("googlePlayWasNotConnected")}
        description={
          error instanceof ApiError
            ? error.envelope.message
            : translate("googleSignInFailedHelp")
        }
      />
    );
  }
  return (
    <ReturnCard
      title={translate("connectingGooglePlay")}
      description={translate("googleSignInChecking")}
      pending
    />
  );
}
