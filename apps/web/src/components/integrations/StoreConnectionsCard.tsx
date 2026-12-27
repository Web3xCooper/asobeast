"use client";

import { useTranslations } from "next-intl";
import { useEffect, useState } from "react";
import {
  useMutation,
  useQueryClient,
  useSuspenseQuery,
} from "@tanstack/react-query";
import { toast } from "sonner";
import {
  SUPPORTED_STORES,
  type Store,
  type StoreConnectionItem,
} from "@asobeast/shared";
import { useAuth } from "@/components/auth/use-auth";
import {
  AlertDialog,
  AlertDialogContent,
  AlertDialogDescription,
  AlertDialogHeader,
  AlertDialogTitle,
  AlertDialogTrigger,
} from "@/components/ui/alert-dialog";
import {
  closeUnlessPending,
  ConfirmActionFooter,
} from "@/components/ConfirmActionFooter";
import { Button } from "@/components/ui/button";
import { PanelBody, SettingsPanel } from "@/components/settings/SettingsPanel";
import { StateWord } from "@/components/settings/StateWord";
import {
  disconnectStore,
  syncStore,
  verifyStore,
  apiErrorMessage,
} from "@/lib/api";
import { armFocusHandoff, useFocusGroupClaim } from "@/lib/focus-handoff";
import {
  invalidateStoreConnectionMutation,
  storeConnectionsOptions,
} from "@/lib/queries";
import { useSingleFlight } from "@/lib/single-flight";
import {
  STORE_CONNECT_SETTING_GUIDE,
  STORE_CONNECTIONS_SECTION_ID,
  useStoreConsole,
  type StoreConsoleCopy,
  needsAdminKey,
} from "@/lib/store-connection-copy";
import { ConnectionDetails, ConnectionFooter } from "./ConnectionDetails";
import { ConnectAppStoreDialog } from "./ConnectAppStoreDialog";
import { connectionMark } from "./connection-summary";
import { ConnectPlayDialog } from "./ConnectPlayDialog";
import { GuideLink } from "./GuideLink";

function ConnectDialog({
  store,
  label,
  variant,
}: {
  store: Store;
  label: string;
  variant?: "default" | "outline";
}) {
  const { data } = useSuspenseQuery(storeConnectionsOptions);
  return store === "APP_STORE" ? (
    <ConnectAppStoreDialog label={label} variant={variant} />
  ) : (
    <ConnectPlayDialog
      label={label}
      googleSignIn={data.googleSignIn === true}
    />
  );
}

const connectFocusKey = (store: Store) => `store-connect:${store}`;

function useConnectionAction<T>(
  action: () => Promise<T>,
  success: string,
  failure: string,
  onDone?: () => void,
) {
  const queryClient = useQueryClient();
  const mutation = useMutation({
    mutationFn: action,
    onSuccess: () => {
      onDone?.();
      invalidateStoreConnectionMutation(queryClient);
      toast.success(success);
    },
    onError: (error) => toast.error(apiErrorMessage(error, failure)),
  });
  return { pending: mutation.isPending, run: useSingleFlight(mutation) };
}

function DisconnectButton({ store }: { store: Store }) {
  const translate = useTranslations("workspace.integrations");
  const [open, setOpen] = useState(false);
  const copy = useStoreConsole(store);
  const disconnect = useConnectionAction(
    () => disconnectStore(store),
    translate("disconnectedToast", { store: copy.name }),
    translate("disconnectFailed", { store: copy.name }),
    () => armFocusHandoff(connectFocusKey(store)),
  );

  return (
    <AlertDialog
      open={open}
      onOpenChange={closeUnlessPending(disconnect.pending, setOpen)}
    >
      <AlertDialogTrigger asChild>
        <Button variant="outline" size="sm">
          {translate("disconnect")}
        </Button>
      </AlertDialogTrigger>
      <AlertDialogContent>
        <AlertDialogHeader>
          <AlertDialogTitle>
            {translate("disconnectTitle", { store: copy.name })}
          </AlertDialogTitle>
          <AlertDialogDescription>{copy.disconnect}</AlertDialogDescription>
        </AlertDialogHeader>
        <ConfirmActionFooter
          pending={disconnect.pending}
          label={translate("disconnect")}
          cancelLabel={translate("cancelConnectionAction")}
          pendingLabel={translate("disconnecting")}
          onConfirm={disconnect.run}
        />
      </AlertDialogContent>
    </AlertDialog>
  );
}

function ConnectionActions({ item }: { item: StoreConnectionItem }) {
  const translate = useTranslations("workspace.integrations");
  const copy = useStoreConsole(item.store);
  const verify = useConnectionAction(
    () => verifyStore(item.store),
    copy.verified,
    translate("verifyFailed"),
  );
  const sync = useConnectionAction(
    () => syncStore(item.store),
    translate("syncQueued"),
    translate("syncFailed"),
  );
  const rejected = item.status === "rejected";

  return (
    <div className="flex flex-wrap gap-2">
      <Button
        variant={rejected ? "default" : "outline"}
        size="sm"
        aria-disabled={verify.pending || undefined}
        onClick={() => verify.run()}
      >
        {translate("verifyKey")}
      </Button>
      {rejected ? null : (
        <Button
          variant="outline"
          size="sm"
          aria-disabled={sync.pending || undefined}
          onClick={() => sync.run()}
        >
          {translate("syncNow")}
        </Button>
      )}
      <ConnectDialog
        store={item.store}
        label={copy.replaceLabel}
        variant={needsAdminKey(item) ? "default" : "outline"}
      />
      <DisconnectButton store={item.store} />
    </div>
  );
}

function BeforeYouStart({
  store,
  copy,
}: {
  store: Store;
  copy: StoreConsoleCopy;
}) {
  const translate = useTranslations("workspace.integrations");
  const labelId = `before-you-start-${store}`;

  return (
    <div className="flex flex-col gap-2">
      <p id={labelId} className="text-label text-foreground">
        {translate.rich("beforeYouStart", {
          store: copy.name,
          context: (text) => <span className="sr-only">{text}</span>,
        })}
      </p>
      <ul
        aria-labelledby={labelId}
        className="flex max-w-[70ch] list-disc flex-col gap-1 pl-4 text-body text-muted-foreground"
      >
        {copy.before.map((line) => (
          <li key={line}>{line}</li>
        ))}
      </ul>
    </div>
  );
}

function StoreConsoleCard({
  store,
  connection,
}: {
  store: Store;
  connection: StoreConnectionItem | undefined;
}) {
  const { user, isOwner } = useAuth();
  const copy = useStoreConsole(store);
  const translate = useTranslations("workspace.integrations");
  const owner = Boolean(user) && isOwner;
  const header = useFocusGroupClaim(
    connectFocusKey(store),
    Boolean(connection),
  );

  const mark = connection ? connectionMark(connection, translate) : null;
  const guide = (
    <GuideLink href={copy.guide} subject={copy.name}>
      {translate("setupGuide")}
    </GuideLink>
  );

  return (
    <SettingsPanel
      title={copy.name}
      headerRef={header}
      action={
        mark ? (
          <StateWord tone={mark.tone}>{mark.word}</StateWord>
        ) : owner ? (
          <ConnectDialog store={store} label={copy.connectLabel} />
        ) : null
      }
      footer={
        connection ? (
          <ConnectionFooter item={connection} guide={guide} />
        ) : (
          <span className="ml-auto">{guide}</span>
        )
      }
    >
      {connection ? (
        <ConnectionDetails
          item={connection}
          actions={owner ? <ConnectionActions item={connection} /> : null}
        />
      ) : (
        <PanelBody className="gap-4">
          <p className="max-w-[70ch] text-body text-muted-foreground">
            {copy.empty}
          </p>
          {owner ? <BeforeYouStart store={store} copy={copy} /> : null}
        </PanelBody>
      )}
    </SettingsPanel>
  );
}

function useScrollIntoViewOnHash() {
  useEffect(() => {
    if (window.location.hash !== `#${STORE_CONNECTIONS_SECTION_ID}`) return;
    document
      .getElementById(STORE_CONNECTIONS_SECTION_ID)
      ?.scrollIntoView({ block: "start" });
  }, []);
}

export function StoreConnectionsCard() {
  const translate = useTranslations("workspace.integrations");
  const { user, isOwner } = useAuth();
  const { data } = useSuspenseQuery(storeConnectionsOptions);
  useScrollIntoViewOnHash();

  if (!data.available) {
    return (
      <SettingsPanel
        title={translate("storeConnectionsAreOff")}
        footer={
          <span className="ml-auto">
            <GuideLink
              href={STORE_CONNECT_SETTING_GUIDE}
              subject={translate("storeConnectionsSubject")}
            >
              {translate("enableConnectionsGuide")}
            </GuideLink>
          </span>
        }
      >
        <PanelBody>
          <p className="max-w-[70ch] text-body text-muted-foreground">
            {translate("storeConnectionsOffHelp")}
          </p>
        </PanelBody>
      </SettingsPanel>
    );
  }

  return (
    <div className="flex flex-col gap-3">
      {SUPPORTED_STORES.map((store) => (
        <StoreConsoleCard
          key={store}
          store={store}
          connection={data.connections.find((item) => item.store === store)}
        />
      ))}
      {user && !isOwner ? (
        <p className="text-body text-muted-foreground">
          {translate("ownerOnlyConnect")}
        </p>
      ) : null}
    </div>
  );
}
