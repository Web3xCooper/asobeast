"use client";

import { useTranslations } from "next-intl";
import { useEffect, useState } from "react";
import type { FormEvent } from "react";
import { useMutation, useQueryClient } from "@tanstack/react-query";
import { toast } from "sonner";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Tabs, TabsList, TabsOption } from "@/components/ui/tabs";
import { ApiError, connectStore, startPlaySignIn } from "@/lib/api";
import { invalidateStoreConnectionMutation } from "@/lib/queries";
import { useSingleFlight } from "@/lib/single-flight";
import { CONNECT_GUIDES } from "@/lib/store-connection-copy";
import { AlertChannelDialog } from "@/components/settings/alert-channel/AlertChannelDialog";
import { GuideLink } from "./GuideLink";
import {
  isServiceAccountKey,
  PlayServiceAccountField,
} from "./PlayServiceAccountField";

const METHOD_ORDER = ["google", "key"] as const;
type Method = (typeof METHOD_ORDER)[number];

const BUCKET = /^pubsite_prod(_rev)?_\d+$/;

const METHODS = {
  google: {
    label: "signInWithGoogle",
    guide: CONNECT_GUIDES.google,
    description: "googleSignInDescription",
  },
  key: {
    label: "serviceAccountKey",
    guide: CONNECT_GUIDES.key,
    description: "playKeyDescription",
  },
} as const;

const bucketOf = (raw: string): string =>
  raw
    .trim()
    .replace(/^gs:\/\//, "")
    .split("/")[0];

function problemOf(method: Method, bucket: string, serviceAccountJson: string) {
  if (!BUCKET.test(bucket)) {
    return "playBucketInvalid" as const;
  }
  if (method === "key" && !isServiceAccountKey(serviceAccountJson)) {
    return "playKeyInvalid" as const;
  }
  return null;
}

const messageOf = (failure: unknown, fallback: string): string =>
  failure instanceof ApiError ? failure.envelope.message : fallback;

export function ConnectPlayDialog({
  label,
  googleSignIn,
}: {
  label: string;
  googleSignIn: boolean;
}) {
  const translate = useTranslations("workspace.integrations");
  const queryClient = useQueryClient();
  const initial: Method = googleSignIn ? "google" : "key";
  const [open, setOpen] = useState(false);
  const [chosen, setChosen] = useState<Method>(initial);
  const method: Method = googleSignIn ? chosen : "key";
  const [bucket, setBucket] = useState("");
  const [serviceAccountJson, setServiceAccountJson] = useState("");
  const [error, setError] = useState<string | null>(null);
  const [redirecting, setRedirecting] = useState(false);

  useEffect(() => {
    const restored = (event: PageTransitionEvent) => {
      if (event.persisted) setRedirecting(false);
    };
    window.addEventListener("pageshow", restored);
    return () => window.removeEventListener("pageshow", restored);
  }, []);

  function reset(next: boolean) {
    setOpen(next);
    if (next) return;
    setChosen(initial);
    setBucket("");
    setServiceAccountJson("");
    setError(null);
    setRedirecting(false);
  }

  const keyMutation = useMutation({
    mutationFn: () =>
      connectStore({
        store: "GOOGLE_PLAY",
        bucket: bucketOf(bucket),
        serviceAccountJson,
      }),
    onSuccess: () => {
      invalidateStoreConnectionMutation(queryClient);
      toast.success(translate("playConnected"));
      reset(false);
    },
    onError: (failure) =>
      setError(messageOf(failure, translate("playConnectFailed"))),
  });
  const signInMutation = useMutation({
    mutationFn: () => startPlaySignIn({ bucket: bucketOf(bucket) }),
    onSuccess: ({ url }) => {
      setRedirecting(true);
      window.location.assign(url);
    },
    onError: (failure) =>
      setError(messageOf(failure, translate("playConnectFailed"))),
  });
  const pending =
    keyMutation.isPending || signInMutation.isPending || redirecting;
  const connectOnce = useSingleFlight(keyMutation);
  const signInOnce = useSingleFlight(signInMutation);

  function submit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    const problem = problemOf(method, bucketOf(bucket), serviceAccountJson);
    setError(problem ? translate(problem) : null);
    if (problem) return;
    if (pending) return;
    if (method === "google") signInOnce();
    else connectOnce();
  }

  return (
    <AlertChannelDialog
      open={open}
      onOpenChange={reset}
      label={label}
      submitLabel={method === "google" ? translate("signInWithGoogle") : label}
      description={
        <>
          <span>{translate(METHODS[method].description)}</span>{" "}
          <GuideLink href={METHODS[method].guide} subject="Google Play">
            {translate("stepByStepGuide")}
          </GuideLink>
        </>
      }
      error={error}
      pending={pending}
      onSubmit={submit}
      trigger={
        <Button variant="outline" size="sm">
          {label}
        </Button>
      }
    >
      {googleSignIn ? (
        <Tabs
          value={method}
          onValueChange={(next) => {
            const picked = METHOD_ORDER.find((each) => each === next);
            if (!picked || pending) return;
            setChosen(picked);
            setServiceAccountJson("");
            setError(null);
          }}
        >
          <TabsList aria-label={translate("howToConnect")}>
            {METHOD_ORDER.map((each) => (
              <TabsOption key={each} value={each}>
                {translate(METHODS[each].label)}
              </TabsOption>
            ))}
          </TabsList>
        </Tabs>
      ) : null}
      <div className="flex flex-col gap-2">
        <Label htmlFor="play-bucket">{translate("bucketId")}</Label>
        <Input
          id="play-bucket"
          value={bucket}
          onChange={(event) => setBucket(event.target.value)}
          placeholder="pubsite_prod_rev_01234567890987654321"
          autoComplete="off"
          spellCheck={false}
          className="font-mono md:text-caption"
        />
        <p className="text-caption text-muted-foreground">
          {translate("playBucketHelp")}
        </p>
      </div>
      {method === "key" ? (
        <PlayServiceAccountField
          value={serviceAccountJson}
          onChange={setServiceAccountJson}
        />
      ) : null}
    </AlertChannelDialog>
  );
}
