import { APPTWEAK_BUDGET_BLOCK_CODES } from './apptweak';
import type {
  AppTweakAdoptOverrideRequest,
  AppTweakBalanceResponse,
  AppTweakBudgetResponse,
  AppTweakBudgetUpdateRequest,
  AppTweakCsvRequest,
  AppTweakCsvConfirmation,
  AppTweakCsvPreview,
  AppTweakCsvResult,
  AppTweakConnectRequest,
  AppTweakConnection,
  AppTweakConnectionState,
  AppTweakDisconnectQuery,
  AppTweakFetchEstimateRequest,
  AppTweakFetchEstimateResponse,
  AppTweakFetchRequest,
  AppTweakFetchResponse,
  AppTweakImportPreviewRequest,
  AppTweakImportPreviewResponse,
  AppTweakImportRequest,
  AppTweakImportResponse,
  AppTweakImportWorkspacesResponse,
  AppTweakOverride,
  AppTweakSavedDataQuery,
  AppTweakSavedDataResponse,
  AppTweakUsageQuery,
  AppTweakUsageResponse,
} from './apptweak';

export const APPTWEAK_ERROR_STATUS = {
  INVALID_CSV: 400,
  CSV_PREVIEW_CHANGED: 409,
  INVALID_TARGET: 400,
  CONFIRMATION_REQUIRED: 400,
  FORCE_REFRESH_CONFIRMATION_REQUIRED: 400,
  APPTWEAK_ACCESS_DENIED: 403,
  APPTWEAK_PLAN_UNAVAILABLE: 403,
  TARGET_NOT_FOUND: 404,
  ESTIMATE_NOT_FOUND: 404,
  REFRESH_NOT_FOUND: 404,
  SNAPSHOT_NOT_FOUND: 404,
  OVERRIDE_NOT_FOUND: 404,
  APPTWEAK_UNAVAILABLE: 409,
  NOT_CONNECTED: 409,
  CREDENTIAL_UNREADABLE: 409,
  CONNECTION_CHANGED: 409,
  ESTIMATE_EXPIRED: 409,
  ESTIMATE_USED: 409,
  ESTIMATE_CHANGED: 409,
  PAID_CALLS_PAUSED: 409,
  CAPABILITY_DISABLED: 409,
  CREDIT_COST_CHANGED: 409,
  NON_CALIBRATABLE_SNAPSHOT: 422,
  CREDENTIAL_REJECTED: 422,
  IMPORT_SELECTION_INVALID: 422,
  REQUEST_BUDGET_EXCEEDED: 422,
  APP_NOT_AVAILABLE: 422,
  DAILY_BUDGET_EXCEEDED: 429,
  MONTHLY_BUDGET_EXCEEDED: 429,
  ACCOUNT_BALANCE_TOO_LOW: 429,
  APPTWEAK_RATE_LIMITED: 429,
  APPTWEAK_UPSTREAM_FAILED: 502,
  APPTWEAK_UPSTREAM_SERVER_ERROR: 502,
  APPTWEAK_UPSTREAM_REDIRECT: 502,
  APPTWEAK_INVALID_RESPONSE: 502,
  APPTWEAK_INVALID_PARAMETERS: 422,
  APPTWEAK_CHARGE_UNKNOWN: 502,
  APPTWEAK_REFRESH_INTERRUPTED: 502,
  APPTWEAK_UPSTREAM_TIMEOUT: 504,
} as const;

export type AppTweakErrorCode = keyof typeof APPTWEAK_ERROR_STATUS;

export interface AppTweakErrorDetail {
  code: AppTweakErrorCode;
}

const ROOT = '/integrations/apptweak';
const CONNECTION_ERRORS = [
  'APPTWEAK_UNAVAILABLE',
  'NOT_CONNECTED',
  'CREDENTIAL_UNREADABLE',
  'CONNECTION_CHANGED',
] as const;
const UPSTREAM_ERRORS = [
  'CREDENTIAL_REJECTED',
  'APPTWEAK_ACCESS_DENIED',
  'APPTWEAK_RATE_LIMITED',
  'APPTWEAK_UPSTREAM_FAILED',
  'APPTWEAK_UPSTREAM_TIMEOUT',
] as const;
const FETCH_GATES = ['PAID_CALLS_PAUSED', 'CAPABILITY_DISABLED'] as const;

interface AppTweakRoute {
  method: 'GET' | 'POST' | 'PUT' | 'PATCH' | 'DELETE';
  path: `${typeof ROOT}/${string}`;
  access: 'workspace' | 'owner_session';
  successStatus: 200 | 202 | 204;
  errors: readonly AppTweakErrorCode[];
}

export const APPTWEAK_ROUTES = {
  connection: {
    method: 'GET',
    path: `${ROOT}/connection`,
    access: 'workspace',
    successStatus: 200,
    errors: [],
  },
  connect: {
    method: 'PUT',
    path: `${ROOT}/connection`,
    access: 'owner_session',
    successStatus: 200,
    errors: ['APPTWEAK_UNAVAILABLE', 'CONNECTION_CHANGED', ...UPSTREAM_ERRORS],
  },
  verify: {
    method: 'POST',
    path: `${ROOT}/connection/verify`,
    access: 'owner_session',
    successStatus: 200,
    errors: [...CONNECTION_ERRORS, ...UPSTREAM_ERRORS],
  },
  disconnect: {
    method: 'DELETE',
    path: `${ROOT}/connection`,
    access: 'owner_session',
    successStatus: 204,
    errors: [],
  },
  balance: {
    method: 'GET',
    path: `${ROOT}/balance`,
    access: 'owner_session',
    successStatus: 200,
    errors: [],
  },
  budget: {
    method: 'GET',
    path: `${ROOT}/budget`,
    access: 'owner_session',
    successStatus: 200,
    errors: [],
  },
  updateBudget: {
    method: 'PATCH',
    path: `${ROOT}/budget`,
    access: 'owner_session',
    successStatus: 200,
    errors: [],
  },
  csvPreview: {
    method: 'POST',
    path: `${ROOT}/csv/preview`,
    access: 'owner_session',
    successStatus: 200,
    errors: ['INVALID_CSV', 'TARGET_NOT_FOUND'],
  },
  csvImport: {
    method: 'POST',
    path: `${ROOT}/csv/import`,
    access: 'owner_session',
    successStatus: 200,
    errors: ['INVALID_CSV', 'TARGET_NOT_FOUND', 'CSV_PREVIEW_CHANGED'],
  },
  importWorkspaces: {
    method: 'GET',
    path: `${ROOT}/import-workspaces`,
    access: 'owner_session',
    successStatus: 200,
    errors: [...CONNECTION_ERRORS, ...UPSTREAM_ERRORS],
  },
  importPreview: {
    method: 'POST',
    path: `${ROOT}/import-preview`,
    access: 'owner_session',
    successStatus: 200,
    errors: [...CONNECTION_ERRORS, ...UPSTREAM_ERRORS, 'TARGET_NOT_FOUND'],
  },
  import: {
    method: 'POST',
    path: `${ROOT}/import`,
    access: 'owner_session',
    successStatus: 200,
    errors: [
      ...CONNECTION_ERRORS,
      ...UPSTREAM_ERRORS,
      'TARGET_NOT_FOUND',
      'IMPORT_SELECTION_INVALID',
    ],
  },
  estimate: {
    method: 'POST',
    path: `${ROOT}/fetch/estimate`,
    access: 'owner_session',
    successStatus: 200,
    errors: [
      ...CONNECTION_ERRORS,
      ...FETCH_GATES,
      'INVALID_TARGET',
      'TARGET_NOT_FOUND',
    ],
  },
  fetch: {
    method: 'POST',
    path: `${ROOT}/fetch`,
    access: 'owner_session',
    successStatus: 202,
    errors: [
      ...CONNECTION_ERRORS,
      ...FETCH_GATES,
      ...APPTWEAK_BUDGET_BLOCK_CODES,
      ...UPSTREAM_ERRORS,
      'TARGET_NOT_FOUND',
      'CONFIRMATION_REQUIRED',
      'FORCE_REFRESH_CONFIRMATION_REQUIRED',
      'ESTIMATE_NOT_FOUND',
      'ESTIMATE_EXPIRED',
      'ESTIMATE_USED',
      'ESTIMATE_CHANGED',
    ],
  },
  refresh: {
    method: 'GET',
    path: `${ROOT}/fetch/:refreshId`,
    access: 'owner_session',
    successStatus: 200,
    errors: ['REFRESH_NOT_FOUND'],
  },
  recheck: {
    method: 'POST',
    path: `${ROOT}/fetch/:refreshId/recheck`,
    access: 'owner_session',
    successStatus: 200,
    errors: ['REFRESH_NOT_FOUND'],
  },
  usage: {
    method: 'GET',
    path: `${ROOT}/usage`,
    access: 'owner_session',
    successStatus: 200,
    errors: [],
  },
  savedData: {
    method: 'GET',
    path: `${ROOT}/data`,
    access: 'workspace',
    successStatus: 200,
    errors: ['TARGET_NOT_FOUND'],
  },
  adoptOverride: {
    method: 'POST',
    path: `${ROOT}/overrides`,
    access: 'owner_session',
    successStatus: 200,
    errors: [
      'SNAPSHOT_NOT_FOUND',
      'NON_CALIBRATABLE_SNAPSHOT',
      'CONNECTION_CHANGED',
    ],
  },
  restoreNative: {
    method: 'DELETE',
    path: `${ROOT}/overrides/:overrideId`,
    access: 'owner_session',
    successStatus: 204,
    errors: ['OVERRIDE_NOT_FOUND'],
  },
} as const satisfies Record<string, AppTweakRoute>;

export interface AppTweakRouteContracts {
  connection: { response: AppTweakConnectionState };
  connect: { body: AppTweakConnectRequest; response: AppTweakConnection };
  verify: { response: AppTweakConnection };
  disconnect: { query: AppTweakDisconnectQuery; response: void };
  balance: { response: AppTweakBalanceResponse };
  budget: { response: AppTweakBudgetResponse };
  updateBudget: {
    body: AppTweakBudgetUpdateRequest;
    response: AppTweakBudgetResponse;
  };
  csvPreview: { body: AppTweakCsvRequest; response: AppTweakCsvPreview };
  csvImport: { body: AppTweakCsvConfirmation; response: AppTweakCsvResult };
  importWorkspaces: { response: AppTweakImportWorkspacesResponse };
  importPreview: {
    body: AppTweakImportPreviewRequest;
    response: AppTweakImportPreviewResponse;
  };
  import: { body: AppTweakImportRequest; response: AppTweakImportResponse };
  estimate: {
    body: AppTweakFetchEstimateRequest;
    response: AppTweakFetchEstimateResponse;
  };
  fetch: { body: AppTweakFetchRequest; response: AppTweakFetchResponse };
  refresh: { params: { refreshId: string }; response: AppTweakFetchResponse };
  recheck: { params: { refreshId: string }; response: AppTweakFetchResponse };
  usage: { query: AppTweakUsageQuery; response: AppTweakUsageResponse };
  savedData: {
    query: AppTweakSavedDataQuery;
    response: AppTweakSavedDataResponse;
  };
  adoptOverride: {
    body: AppTweakAdoptOverrideRequest;
    response: AppTweakOverride;
  };
  restoreNative: { params: { overrideId: string }; response: void };
}
