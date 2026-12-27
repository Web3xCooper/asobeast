import {
  isRetiredTeamsConnector,
  webhookChannelOf,
  webhookLabel,
  type WebhookChannel,
} from "@asobeast/shared";

export const WEBHOOK_CHANNEL_NAMES: Record<WebhookChannel, string> = {
  generic: "JSON webhook",
  discord: "Discord",
  slack: "Slack",
  teams: "Microsoft Teams",
  telegram: "Telegram",
  google_chat: "Google Chat",
};

export type WebhookHintKey =
  | "webhookHintRetiredTeams"
  | "webhookHintSlackWorkflow"
  | "webhookHintN8n"
  | "webhookHintJson"
  | "webhookHintDiscord"
  | "webhookHintSlack"
  | "webhookHintTeams"
  | "webhookHintTelegram"
  | "webhookHintTelegramChat"
  | "webhookHintGoogleChat";

const SLACK_HOSTS = new Set(["hooks.slack.com", "hooks.slack-gov.com"]);

function parse(url: string): URL | null {
  try {
    return new URL(url.trim());
  } catch {
    return null;
  }
}

function genericHint(url: URL): WebhookHintKey {
  if (SLACK_HOSTS.has(url.hostname)) {
    return "webhookHintSlackWorkflow";
  }
  if (url.pathname.includes("/webhook-test/")) {
    return "webhookHintN8n";
  }
  return "webhookHintJson";
}

const CHANNEL_HINTS: Record<
  Exclude<WebhookChannel, "generic">,
  (url: URL) => WebhookHintKey
> = {
  discord: () => "webhookHintDiscord",
  slack: () => "webhookHintSlack",
  teams: () => "webhookHintTeams",
  telegram: (url) =>
    url.searchParams.get("chat_id")
      ? "webhookHintTelegram"
      : "webhookHintTelegramChat",
  google_chat: () => "webhookHintGoogleChat",
};

export function channelHintKey(raw: string): WebhookHintKey | null {
  const url = parse(raw);
  if (!url || (url.protocol !== "http:" && url.protocol !== "https:")) {
    return null;
  }
  if (isRetiredTeamsConnector(url.href)) return "webhookHintRetiredTeams";
  const channel = webhookChannelOf(url.href);
  return channel === "generic" ? genericHint(url) : CHANNEL_HINTS[channel](url);
}

export function deliversToChat(raw: string): boolean {
  const url = parse(raw);
  return url !== null && webhookChannelOf(url.href) !== "generic";
}

const isChatHost = (url: string): boolean => {
  const parsed = parse(url);
  return parsed !== null && SLACK_HOSTS.has(parsed.hostname);
};

export function webhookRowLabel(url: string, channel: WebhookChannel): string {
  return channel === "generic" && !isChatHost(url) ? url : webhookLabel(url);
}
