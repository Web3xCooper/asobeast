import type { useTranslations } from "next-intl";
import {
  INTEGRATIONS_PATH,
  WEBHOOK_EVENTS,
  type WorkspaceChecklistItemId,
  type WorkspaceGoal,
} from "@asobeast/shared";
import { STORE_CONNECTIONS_SECTION_ID } from "@/lib/store-connection-copy";

export interface ChecklistItemCopy {
  description: string;
  action: string;
  doneText: string;
  href: (appId: string | null) => string | null;
}

export interface ChecklistTip {
  label: string;
  href: (appId: string | null) => string | null;
  external?: true;
}

export interface GoalCopy {
  label: string;
  description: string;
}

const appPage =
  (segment: string) =>
  (appId: string | null): string | null =>
    appId === null ? null : `/apps/${appId}/${segment}`;

const fixed = (href: string) => (): string => href;

const KEYWORDS = appPage("keywords");
const METADATA = appPage("metadata");
const REVIEWS_NEEDING_REPLY = appPage(
  "reviews?replyState=needs_reply&sort=lowest",
);
const SETTINGS_ALERTS = "/settings#alerts";
const API_AND_MCP = `${INTEGRATIONS_PATH}#api-and-mcp`;

export const GOAL_COPY: Record<WorkspaceGoal, GoalCopy> = {
  improve_rankings: {
    label: "Improve my rankings",
    description:
      "Fill the keyword field, add competitors and watch your positions move.",
  },
  research_idea: {
    label: "Research an idea",
    description:
      "Compare competitors and markets before you commit to keywords.",
  },
  use_with_ai: {
    label: "Use AsoBeast from my AI",
    description: "Connect an MCP client and let your agent read your data.",
  },
};

export function checklistCopy(
  t: ReturnType<typeof useTranslations<"setup.checklist">>,
) {
  const items: Record<WorkspaceChecklistItemId, ChecklistItemCopy> = {
    import_app: {
      description: t("items.import_app.description"),
      action: t("items.import_app.action"),
      doneText: t("items.import_app.doneText"),
      href: fixed("/"),
    },
    second_market: {
      description: t("items.second_market.description"),
      action: t("items.second_market.action"),
      doneText: t("items.second_market.doneText"),
      href: KEYWORDS,
    },
    add_competitor: {
      description: t("items.add_competitor.description"),
      action: t("items.add_competitor.action"),
      doneText: t("items.add_competitor.doneText"),
      href: appPage("competitors"),
    },
    connect_console: {
      description: t("items.connect_console.description"),
      action: t("items.connect_console.action"),
      doneText: t("items.connect_console.doneText"),
      href: fixed(`${INTEGRATIONS_PATH}#${STORE_CONNECTIONS_SECTION_ID}`),
    },
    connect_ai_client: {
      description: t("items.connect_ai_client.description"),
      action: t("items.connect_ai_client.action"),
      doneText: t("items.connect_ai_client.doneText"),
      href: fixed(API_AND_MCP),
    },
    turn_on_alert: {
      description: t("items.turn_on_alert.description"),
      action: t("items.turn_on_alert.action"),
      doneText: t("items.turn_on_alert.doneText"),
      href: fixed(SETTINGS_ALERTS),
    },
    reply_to_review: {
      description: t("items.reply_to_review.description"),
      action: t("items.reply_to_review.action"),
      doneText: t("items.reply_to_review.doneText"),
      href: REVIEWS_NEEDING_REPLY,
    },
    fill_keyword_field: {
      description: t("items.fill_keyword_field.description"),
      action: t("items.fill_keyword_field.action"),
      doneText: t("items.fill_keyword_field.doneText"),
      href: METADATA,
    },
  };

  const tips: Record<WorkspaceChecklistItemId, readonly ChecklistTip[]> = {
    import_app: [],
    second_market: [
      {
        label: t("tips.quotes"),
        href: KEYWORDS,
      },
      {
        label: t("tips.paste"),
        href: KEYWORDS,
      },
      {
        label: t("tips.words"),
        href: KEYWORDS,
      },
      {
        label: t("tips.score"),
        href: KEYWORDS,
      },
    ],
    add_competitor: [
      {
        label: t("tips.rating"),
        href: appPage("competitors"),
      },
    ],
    connect_console: [],
    connect_ai_client: [
      {
        label: t("tips.tokens"),
        href: fixed(API_AND_MCP),
      },
    ],
    turn_on_alert: [
      {
        label: t("tips.events", { count: String(WEBHOOK_EVENTS.length) }),
        href: fixed(SETTINGS_ALERTS),
      },
      {
        label: t("tips.retire"),
        href: appPage("actions"),
      },
    ],
    reply_to_review: [
      {
        label: t("tips.draft"),
        href: REVIEWS_NEEDING_REPLY,
      },
    ],
    fill_keyword_field: [
      {
        label: t("tips.localization"),
        href: METADATA,
      },
      {
        label: t("tips.limits"),
        href: METADATA,
      },
      {
        label: t("tips.languages"),
        href: METADATA,
      },
      {
        label: t("tips.split"),
        href: fixed(
          "https://docs.asobeast.com/concepts/stores#how-are-auto-tracked-keywords-chosen",
        ),
        external: true,
      },
    ],
  };

  return { items, tips };
}
