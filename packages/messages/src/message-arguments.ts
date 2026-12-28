export const MESSAGE_ARGUMENTS = {
  "alerts": {
    "rankFirst": {
      "app": "text",
      "keyword": "text",
      "position": "text"
    },
    "rankFirstInMarket": {
      "app": "text",
      "keyword": "text",
      "market": "text",
      "position": "text"
    },
    "unnamedApp": {},
    "competitorRatingJump": {
      "app": "text",
      "added": "text",
      "date": "text",
      "times": "text",
      "usual": "text"
    },
    "competitorRatingJumpFromNone": {
      "app": "text",
      "added": "text",
      "date": "text"
    },
    "funnelSpike": {
      "metric": "text",
      "app": "text",
      "times": "text",
      "date": "text"
    },
    "funnelSpikeInMarket": {
      "metric": "text",
      "app": "text",
      "times": "text",
      "market": "text",
      "date": "text"
    },
    "funnelSpikeFromNone": {
      "metric": "text",
      "app": "text",
      "value": "text",
      "date": "text"
    },
    "funnelSpikeFromNoneInMarket": {
      "metric": "text",
      "app": "text",
      "value": "text",
      "market": "text",
      "date": "text"
    },
    "funnelNewMarket": {
      "store": "text",
      "app": "text",
      "markets": "text",
      "date": "text",
      "value": "text"
    }
  },
  "mail": {
    "verificationSubject": {},
    "verificationHeading": {},
    "verificationMessage": {
      "address": "text"
    },
    "verificationButton": {},
    "verificationNotice": {
      "hours": "number"
    },
    "verificationFooter": {},
    "verificationFooterAtHost": {
      "host": "text"
    }
  },
  "apptweak": {
    "INVALID_CSV": {},
    "CSV_PREVIEW_CHANGED": {},
    "INVALID_TARGET": {},
    "CONFIRMATION_REQUIRED": {},
    "FORCE_REFRESH_CONFIRMATION_REQUIRED": {},
    "APPTWEAK_ACCESS_DENIED": {},
    "APPTWEAK_PLAN_UNAVAILABLE": {},
    "TARGET_NOT_FOUND": {},
    "ESTIMATE_NOT_FOUND": {},
    "REFRESH_NOT_FOUND": {},
    "SNAPSHOT_NOT_FOUND": {},
    "OVERRIDE_NOT_FOUND": {},
    "APPTWEAK_UNAVAILABLE": {},
    "NOT_CONNECTED": {},
    "CREDENTIAL_UNREADABLE": {},
    "CONNECTION_CHANGED": {},
    "ESTIMATE_EXPIRED": {},
    "ESTIMATE_USED": {},
    "ESTIMATE_CHANGED": {},
    "PAID_CALLS_PAUSED": {},
    "CAPABILITY_DISABLED": {},
    "CREDIT_COST_CHANGED": {},
    "NON_CALIBRATABLE_SNAPSHOT": {},
    "CREDENTIAL_REJECTED": {},
    "IMPORT_SELECTION_INVALID": {},
    "REQUEST_BUDGET_EXCEEDED": {},
    "APP_NOT_AVAILABLE": {},
    "DAILY_BUDGET_EXCEEDED": {},
    "MONTHLY_BUDGET_EXCEEDED": {},
    "ACCOUNT_BALANCE_TOO_LOW": {},
    "APPTWEAK_RATE_LIMITED": {},
    "APPTWEAK_UPSTREAM_FAILED": {},
    "APPTWEAK_UPSTREAM_TIMEOUT": {}
  },
  "admin": {
    "selection": {
      "limit": "text"
    },
    "confirmation": {
      "min": "text",
      "max": "text"
    },
    "changes": {
      "nameMax": "text",
      "guidelinesMax": "text"
    }
  }
} as const;
