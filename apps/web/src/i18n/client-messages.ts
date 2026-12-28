import type { WebMessages } from "./english";

export function clientMessagesOf(messages: WebMessages) {
  const {
    actions,
    appManagement,
    apptweak,
    audit,
    common,
    dashboard,
    keywords,
    metadata,
    navigation,
    setup,
    storeAnalysis,
    workspace,
  } = messages;
  return {
    actions,
    appManagement,
    apptweak,
    audit,
    common,
    dashboard,
    keywords,
    metadata,
    navigation,
    setup,
    storeAnalysis,
    workspace,
  };
}
