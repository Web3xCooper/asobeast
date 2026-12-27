import { useTranslations } from "next-intl";
import Link from "next/link";
import type { ReviewItem, Store } from "@asobeast/shared";
import { storeLabel } from "@/lib/format";
import { STORE_CONNECTIONS_PATH } from "@/lib/store-connection-copy";
import { cn } from "@/lib/utils";
import { consoleLabel } from "./store-console";
import type { StoreReplyAccess } from "./store-reply-access";

export function StoreConnectionsLink({
  label,
}: {
  label?: string;
} = {}) {
  const queue = useTranslations("workspace.queue");
  return (
    <Link
      href={STORE_CONNECTIONS_PATH}
      className="font-medium text-foreground link-underline"
    >
      <span>{label ?? queue("openStoreConnections")}</span>
    </Link>
  );
}

export function ReplyFooter({
  access,
  store,
  posted,
}: {
  access: StoreReplyAccess;
  store: Store;
  posted: boolean;
}) {
  const copyText = useTranslations("workspace.queue.composer");
  if (access.kind === "off") {
    return (
      <p className="text-caption text-muted-foreground">
        {posted
          ? copyText("footerPosted", { console: consoleLabel(store) })
          : copyText("footerManual", { console: consoleLabel(store) })}
      </p>
    );
  }
  return (
    <div className="flex flex-col gap-1 text-caption">
      <p
        className={cn(
          access.kind === "forbidden" || access.kind === "rejected"
            ? "text-warning"
            : "text-muted-foreground",
        )}
      >
        {access.note}
        {access.kind === "ready" ? null : (
          <>
            {" "}
            <StoreConnectionsLink />
          </>
        )}
      </p>
      {access.kind === "ready" && posted && store === "GOOGLE_PLAY" ? (
        <p className="text-muted-foreground">
          {copyText("playCannotWithdraw")}
        </p>
      ) : null}
      {access.kind !== "ready" && posted && store === "APP_STORE" ? (
        <p className="text-muted-foreground">{copyText("reconnectWithdraw")}</p>
      ) : null}
    </div>
  );
}

export function StoreReplyNotice({
  review,
  store,
}: {
  review: ReviewItem;
  store: Store;
}) {
  const copyText = useTranslations("workspace.queue.composer");
  if (!review.replyText || review.reply?.post) return null;
  return (
    <p className="text-caption text-muted-foreground">
      <span>{copyText("existing", { store: storeLabel(store) })}</span>
    </p>
  );
}
