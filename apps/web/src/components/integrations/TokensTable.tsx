"use client";

import { useLocale, useTranslations } from "next-intl";
import type { ApiTokenItem } from "@asobeast/shared";
import { Badge } from "@/components/ui/badge";
import {
  Table,
  TableBody,
  TableCaption,
  TableCell,
  TableHead,
  TableHeader,
  TableRow,
} from "@/components/ui/table";
import { LocalTime } from "@/components/layout/LocalTime";
import { formatMomentDate, formatNumber } from "@/lib/format";
import { useViewerZone } from "@/lib/use-viewer-zone";
import { RevokeTokenButton } from "./RevokeTokenButton";
type TokenTranslate = ReturnType<
  typeof useTranslations<"workspace.integrations">
>;

const WIDE_ONLY = "hidden sm:table-cell";

export function phoneLine(
  token: ApiTokenItem,
  zone: string,
  locale: string,
  translate: TokenTranslate,
): string {
  const expiry =
    token.expiresAt === null ? "never" : token.expired ? "expired" : "dated";
  const usage = token.lastUsedAt ? "used" : "unused";
  return translate(`phone.${expiry}_${usage}`, {
    expires: formatMomentDate(token.expiresAt, zone, locale),
    used: formatMomentDate(token.lastUsedAt, zone, locale),
    created: formatMomentDate(token.createdAt, zone, locale),
  });
}

function Expiry({ token }: { token: ApiTokenItem }) {
  const translate = useTranslations("workspace.integrations");
  if (token.expiresAt === null) {
    return <span className="text-muted-foreground">{translate("never")}</span>;
  }
  return token.expired ? (
    <Badge variant="destructive">{translate("expired")}</Badge>
  ) : (
    <LocalTime value={token.expiresAt} form="date" />
  );
}

function LastUsed({ token }: { token: ApiTokenItem }) {
  const translate = useTranslations("workspace.integrations");
  return token.lastUsedAt ? (
    <LocalTime value={token.lastUsedAt} form="date" />
  ) : (
    <span className="text-muted-foreground">{translate("never")}</span>
  );
}

function TokenRow({
  token,
  busiest,
}: {
  token: ApiTokenItem;
  busiest: number;
}) {
  const zone = useViewerZone();
  const locale = useLocale();
  const translate = useTranslations("workspace.integrations");
  const share = busiest === 0 ? 0 : (token.usageCount / busiest) * 100;

  return (
    <TableRow>
      <TableCell className="max-w-48 whitespace-normal">
        <span className="block truncate font-medium">{token.name}</span>
        <span
          translate="no"
          className="block font-mono text-caption text-faint-foreground"
        >
          {`${token.prefix}…`}
        </span>
        <span className="block text-caption text-faint-foreground sm:hidden">
          {phoneLine(token, zone, locale, translate)}
        </span>
      </TableCell>
      <TableCell>
        <span>{translate(`scopes.${token.scope}`)}</span>
      </TableCell>
      <TableCell className={WIDE_ONLY}>
        <Expiry token={token} />
      </TableCell>
      <TableCell className={WIDE_ONLY}>
        <LastUsed token={token} />
        <span className="block text-caption text-faint-foreground">
          <span>{translate("created")} </span>
          <LocalTime value={token.createdAt} form="date" />
        </span>
      </TableCell>
      <TableCell className="numeric text-right">
        <span className="relative inline-block min-w-16 px-2 py-1">
          <span
            aria-hidden
            className="absolute inset-y-0 right-0 rounded-sm bg-chart-tint"
            style={{ inlineSize: `${share}%` }}
          />
          <span className="relative">
            {formatNumber(token.usageCount, locale)}
          </span>
        </span>
      </TableCell>
      <TableCell>
        <div className="flex justify-end">
          <RevokeTokenButton id={token.id} name={token.name} />
        </div>
      </TableCell>
    </TableRow>
  );
}

export function TokensTable({ tokens }: { tokens: ApiTokenItem[] }) {
  const translate = useTranslations("workspace.integrations");
  const busiest = Math.max(0, ...tokens.map((token) => token.usageCount));

  return (
    <Table>
      <TableCaption className="sr-only">
        {translate("personalAPITokensForAutomation")}
      </TableCaption>
      <TableHeader>
        <TableRow>
          <TableHead>{translate("name")}</TableHead>
          <TableHead>{translate("scope")}</TableHead>
          <TableHead className={WIDE_ONLY}>{translate("expires")}</TableHead>
          <TableHead className={WIDE_ONLY}>{translate("lastUsed")}</TableHead>
          <TableHead className="numeric text-right">
            {translate("requests")}
          </TableHead>
          <TableHead className="w-0">
            <span className="sr-only">{translate("actions")}</span>
          </TableHead>
        </TableRow>
      </TableHeader>
      <TableBody>
        {tokens.map((token) => (
          <TokenRow key={token.id} token={token} busiest={busiest} />
        ))}
      </TableBody>
    </Table>
  );
}
