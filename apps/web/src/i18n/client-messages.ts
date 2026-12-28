import type { WebMessages } from "./english";

export function clientMessagesOf(messages: WebMessages) {
  const {
    actions,
    admin,
    appManagement,
    apptweak,
    audit,
    billing,
    common,
    dashboard,
    keywords,
    metadata,
    navigation,
    reporting,
    setup,
    storeAnalysis,
    workspace,
  } = messages;
  return {
    actions,
    admin,
    appManagement,
    apptweak,
    audit,
    billing,
    common,
    dashboard,
    keywords,
    metadata,
    navigation,
    reporting,
    setup,
    storeAnalysis,
    workspace,
  };
}
