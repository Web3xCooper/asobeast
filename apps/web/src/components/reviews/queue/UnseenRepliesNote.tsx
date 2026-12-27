import { useTranslations } from "next-intl";
import { StoreConnectionsLink } from "../ReplyStoreNotes";

export function UnseenRepliesNote({ canConnect }: { canConnect: boolean }) {
  const translate = useTranslations("workspace.queue");
  return (
    <p className="border-b border-border-subtle px-4 py-2 text-caption text-muted-foreground max-sm:px-3">
      <span>{translate("unseenReplies")}</span>
      {canConnect ? (
        <>
          {" "}
          <StoreConnectionsLink label={translate("openStoreConnections")} />
        </>
      ) : null}
    </p>
  );
}
