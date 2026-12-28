import reporting from "../../messages/en/reporting.json";
import admin from "../../messages/en/admin.json";
import apptweak from "../../messages/en/apptweak.json";
import billing from "../../messages/en/billing.json";
import workspace from "../../messages/en/workspace.json";
import storeAnalysis from "../../messages/en/storeAnalysis.json";
import actions from "../../messages/en/actions.json";
import audit from "../../messages/en/audit.json";
import appManagement from "../../messages/en/appManagement.json";
import common from "../../messages/en/common.json";

import keywords from "../../messages/en/keywords.json";
import metadata from "../../messages/en/metadata.json";
import navigation from "../../messages/en/navigation.json";
import dashboard from "../../messages/en/dashboard.json";

import setup from "../../messages/en/setup.json";

export const ENGLISH = {
  admin,
  apptweak,
  actions,
  appManagement,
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

export type WebMessages = typeof ENGLISH;
