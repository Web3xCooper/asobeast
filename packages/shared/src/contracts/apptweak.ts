import type { Store } from '../index';
import type { AppTweakErrorCode } from './apptweak-routes';

export type AppTweakCredits = `${number}`;

export const APPTWEAK_CONNECTION_STATUSES = [
  'active',
  'rejected',
  'disconnected',
] as const;
export type AppTweakConnectionStatus =
  (typeof APPTWEAK_CONNECTION_STATUSES)[number];

export const APPTWEAK_METRICS = [
  'volume',
  'difficulty',
  'rank',
  'suggested_keywords',
] as const;
export type AppTweakMetric = (typeof APPTWEAK_METRICS)[number];

export const APPTWEAK_ENDPOINTS = [
  'balance',
  'workspaces',
  'followed_apps_and_competitors',
  'keyword_lists',
  'keyword_metrics',
  'keyword_rankings',
  'keyword_suggestions',
] as const;
export type AppTweakEndpoint = (typeof APPTWEAK_ENDPOINTS)[number];

export const APPTWEAK_FETCH_MODES = [
  'missing_only',
  'all',
  'selected',
  'verify',
] as const;
export type AppTweakFetchMode = (typeof APPTWEAK_FETCH_MODES)[number];
export const APPTWEAK_DEFAULT_FETCH_MODE =
  'missing_only' satisfies AppTweakFetchMode;
export const APPTWEAK_DEFAULT_METRICS = [
  'volume',
  'difficulty',
] as const satisfies readonly AppTweakMetric[];

export interface AppTweakConnection {
  id: string;
  status: AppTweakConnectionStatus;
  credentialFingerprint: string;
  createdAt: string;
  verifiedAt: string;
  lastSyncedAt: string | null;
  lastErrorCode: AppTweakErrorCode | null;
}

export interface AppTweakConnectionState {
  hasCsvData?: boolean;
  available: boolean;
  connection: AppTweakConnection | null;
}

export interface AppTweakConnectRequest {
  apiToken: string;
}

export interface AppTweakDisconnectQuery {
  deleteData?: boolean;
}

export interface AppTweakBalance {
  monthlyCredits: AppTweakCredits;
  extraCredits: AppTweakCredits;
  remainingCredits: AppTweakCredits;
  nextRenewalAt: string | null;
  checkedAt: string;
}

export type AppTweakBalanceResponse = AppTweakBalance | null;

export interface AppTweakCapabilitySettings {
  volumeEnabled: boolean;
  difficultyEnabled: boolean;
  keywordRankingsEnabled: boolean;
  keywordSuggestionsEnabled: boolean;
  downloadEstimatesEnabled: false;
  revenueEstimatesEnabled: false;
}

export interface AppTweakBudgetSettings extends AppTweakCapabilitySettings {
  paidCallsPaused: boolean;
  perRequestCredits: AppTweakCredits;
  dailyCredits: AppTweakCredits;
  monthlyCredits: AppTweakCredits;
  minimumBalanceCredits: AppTweakCredits | null;
  dailyWarningPercent: number;
  keywordMetricsTtlSeconds: number;
  keywordRankingsTtlSeconds: number;
  keywordSuggestionsTtlSeconds: number;
  emptyResultTtlSeconds: number;
}

export const APPTWEAK_BUDGET_DEFAULTS = {
  volumeEnabled: false,
  difficultyEnabled: false,
  keywordRankingsEnabled: false,
  keywordSuggestionsEnabled: false,
  downloadEstimatesEnabled: false,
  revenueEstimatesEnabled: false,
  paidCallsPaused: false,
  perRequestCredits: '20',
  dailyCredits: '50',
  monthlyCredits: '500',
  minimumBalanceCredits: null,
  dailyWarningPercent: 80,
  keywordMetricsTtlSeconds: 604800,
  keywordRankingsTtlSeconds: 86400,
  keywordSuggestionsTtlSeconds: 604800,
  emptyResultTtlSeconds: 86400,
} as const satisfies AppTweakBudgetSettings;

export type AppTweakBudgetUpdateRequest = Partial<
  Omit<
    AppTweakBudgetSettings,
    'downloadEstimatesEnabled' | 'revenueEstimatesEnabled'
  >
>;

export interface AppTweakBudgetPeriod {
  usedCredits: AppTweakCredits;
  reservedCredits: AppTweakCredits;
  remainingCredits: AppTweakCredits;
  resetsAt: string;
}

export interface AppTweakBudgetResponse {
  settings: AppTweakBudgetSettings;
  balance: AppTweakBalanceResponse;
  today: AppTweakBudgetPeriod;
  month: AppTweakBudgetPeriod;
}

export interface AppTweakImportWorkspace {
  id: string;
  name: string;
}

export interface AppTweakImportWorkspacesResponse {
  workspaces: AppTweakImportWorkspace[];
}

export interface AppTweakImportPreviewRequest {
  appTweakWorkspaceId: string;
}

export type AppTweakImportItemStatus =
  'ready' | 'duplicate' | 'unmapped_country' | 'unmapped_language';

interface AppTweakImportItemBase {
  itemId: string;
  status: AppTweakImportItemStatus;
  name: string;
  country: string | null;
  language: string | null;
  sourceCountry: string;
  sourceLanguage: string | null;
}

export type AppTweakImportItem = AppTweakImportItemBase &
  (
    | {
        kind: 'app';
        store: Store;
        storeAppId: string;
        existingAppId: string | null;
      }
    | {
        kind: 'competitor';
        store: Store;
        storeAppId: string;
        parentItemId: string;
        existingAppId: string | null;
      }
    | { kind: 'keyword'; keyword: string; parentItemId: string }
  );

export interface AppTweakImportPreviewResponse {
  connectionId: string;
  appTweakWorkspaceId: string;
  items: AppTweakImportItem[];
  remainingKeywordSlots: number | null;
  creditCost: '0';
  startsNativeCollection: boolean;
}

export interface AppTweakImportRequest extends AppTweakImportPreviewRequest {
  connectionId: string;
  itemIds: string[];
}

export interface AppTweakImportResponse {
  items: {
    itemId: string;
    status: 'imported' | 'duplicate' | 'skipped';
    appId: string | null;
  }[];
  creditCost: '0';
}

export type AppTweakMarket = { country: string; language: string } & (
  | { store: 'APP_STORE'; device: 'iphone' | 'ipad' }
  | { store: 'GOOGLE_PLAY'; device: 'android' }
);

export interface AppTweakFetchTarget {
  appId: string;
  market: AppTweakMarket;
  keywords?: string[];
}

export interface AppTweakFetchEstimateRequest {
  mode?: AppTweakFetchMode;
  targets: AppTweakFetchTarget[];
  metrics?: AppTweakMetric[];
  forceRefresh?: boolean;
}

export interface AppTweakEstimateCounts {
  selectedObjectCount: number;
  skippedNativeObjectCount: number;
  cacheHitObjectCount: number;
  upstreamObjectCount: number;
  upstreamRequestCount: number;
}

export interface AppTweakEstimateLine extends AppTweakEstimateCounts {
  market: AppTweakMarket;
  endpoint: AppTweakEndpoint;
  metrics: AppTweakMetric[];
  estimatedCredits: AppTweakCredits;
}

export const APPTWEAK_BUDGET_BLOCK_CODES = [
  'REQUEST_BUDGET_EXCEEDED',
  'DAILY_BUDGET_EXCEEDED',
  'MONTHLY_BUDGET_EXCEEDED',
  'ACCOUNT_BALANCE_TOO_LOW',
] as const satisfies readonly AppTweakErrorCode[];
export type AppTweakBudgetBlockCode =
  (typeof APPTWEAK_BUDGET_BLOCK_CODES)[number];

interface AppTweakEstimateDetails extends AppTweakEstimateCounts {
  mode: AppTweakFetchMode;
  forceRefresh: boolean;
  lines: AppTweakEstimateLine[];
  estimatedCredits: AppTweakCredits;
  forceRefreshExtraCredits: AppTweakCredits;
  balance: AppTweakBalanceResponse;
  todayRemainingAfterCredits: AppTweakCredits;
  monthRemainingAfterCredits: AppTweakCredits;
  dailyWarning: boolean;
}

export type AppTweakFetchEstimateResponse = AppTweakEstimateDetails &
  (
    | { status: 'ready'; estimateId: string; expiresAt: string; blockedBy: [] }
    | {
        status: 'blocked';
        estimateId: null;
        expiresAt: null;
        blockedBy: [AppTweakBudgetBlockCode, ...AppTweakBudgetBlockCode[]];
      }
  );

export interface AppTweakFetchRequest {
  estimateId: string;
  confirmCredits: true;
  confirmedCredits: AppTweakCredits;
  confirmForceRefresh?: true;
}

export const APPTWEAK_REFRESH_STATUSES = [
  'queued',
  'running',
  'completed',
  'partial',
  'failed',
  'cancelled',
  'reconciliation_required',
] as const;
export type AppTweakRefreshStatus = (typeof APPTWEAK_REFRESH_STATUSES)[number];

export interface AppTweakUpstreamDetail {
  status: number;
  type: string | null;
  code: string | null;
  message: string | null;
}

export type AppTweakUnknownCostReason =
  'missing_charge' | 'unreadable_response' | 'no_response';

export interface AppTweakRefreshRequestDetail {
  id: string;
  endpoint: AppTweakEndpoint;
  status: AppTweakUsageEntry['status'];
  cacheHit: boolean;
  startedAt: string | null;
  settledAt: string | null;
  actualCredits: AppTweakCredits | null;
  errorCode: AppTweakErrorCode | null;
  upstream: AppTweakUpstreamDetail | null;
  unknownCostReason: AppTweakUnknownCostReason | null;
}

export interface AppTweakFetchResponse {
  refreshId: string;
  status: AppTweakRefreshStatus;
  estimatedCredits: AppTweakCredits;
  reservedCredits: AppTweakCredits;
  actualCredits: AppTweakCredits | null;
  cacheHitCount: number;
  snapshotIds: string[];
  errorCode: AppTweakErrorCode | null;
  requests?: AppTweakRefreshRequestDetail[];
  freshSnapshotCount?: number;
  lastSyncedAt?: string | null;
  balanceCheck?: 'refreshed' | 'unavailable';
}

export interface AppTweakUsageQuery {
  from?: string;
  to?: string;
  appId?: string;
  actorUserId?: string;
  endpoint?: AppTweakEndpoint;
  cacheHit?: boolean;
  estimatedMinCredits?: AppTweakCredits;
  estimatedMaxCredits?: AppTweakCredits;
  actualMinCredits?: AppTweakCredits;
  actualMaxCredits?: AppTweakCredits;
  cursor?: string;
  limit?: number;
}

export interface AppTweakUsageEntry {
  id: string;
  refreshId: string | null;
  connectionId: string;
  actorUserId: string;
  appIds: string[];
  endpoint: AppTweakEndpoint;
  cacheHit: boolean;
  chargeType: 'free' | 'credits' | 'thread' | null;
  status:
    | 'reserved'
    | 'running'
    | 'completed'
    | 'failed'
    | 'cancelled'
    | 'reconciliation_required';
  estimatedCredits: AppTweakCredits;
  reservedCredits: AppTweakCredits;
  actualCredits: AppTweakCredits | null;
  durationMs: number | null;
  errorCode: AppTweakErrorCode | null;
  createdAt: string;
}

export interface AppTweakUsageResponse {
  items: AppTweakUsageEntry[];
  nextCursor: string | null;
}

export type AppTweakRankValue =
  | { state: 'ranked'; position: number }
  | { state: 'unranked' | 'no_data'; position: null };

export interface AppTweakSuggestedKeyword {
  keyword: string;
}

export interface AppTweakSnapshotValueByMetric {
  volume: number | null;
  difficulty: number | null;
  rank: AppTweakRankValue;
  suggested_keywords: AppTweakSuggestedKeyword[];
}

interface AppTweakSnapshotBase {
  id: string;
  market: AppTweakMarket;
  source: 'apptweak';
  dataDate: string | null;
  fetchedAt: string;
  expiresAt: string;
  stale: boolean;
}

export type AppTweakSnapshot = AppTweakSnapshotBase &
  (
    | {
        metric: 'volume' | 'difficulty';
        appId: null;
        keyword: string;
        value: number | null;
      }
    | {
        metric: 'rank';
        appId: string;
        keyword: string;
        value: AppTweakRankValue;
      }
    | {
        metric: 'suggested_keywords';
        appId: string;
        keyword: null;
        value: AppTweakSuggestedKeyword[];
      }
  );

export interface AppTweakSavedDataQuery {
  appId: string;
  country?: string;
  language?: string;
  device?: AppTweakMarket['device'];
  keyword?: string;
  metric?: AppTweakMetric;
  cursor?: string;
  limit?: number;
}

export interface AppTweakSavedDataResponse {
  items: AppTweakSnapshot[];
  nextCursor: string | null;
}

export interface AppTweakOverride {
  id: string;
  snapshotId: string;
  adoptedAt: string;
}

export interface AppTweakAdoptOverrideRequest {
  snapshotId: string;
}

export type AppTweakFusedSource =
  'native' | 'apptweak_gap_fill' | 'apptweak_override' | 'none';

export interface AppTweakFusedValue<T> {
  value: T | null;
  nativeMissing: boolean;
  source: AppTweakFusedSource;
  dataDate: string | null;
  stale: boolean;
  nativeValue: T | null;
  nativeDataDate: string | null;
  appTweakValue: T | null;
  appTweakDataDate: string | null;
  appTweakStale: boolean;
  appTweakSnapshotId: string | null;
  override: AppTweakOverride | null;
}

export interface AppTweakKeywordFusion {
  volume: AppTweakFusedValue<number>;
  difficulty: AppTweakFusedValue<number>;
}

export type AppTweakRankFusion = AppTweakFusedValue<AppTweakRankValue>;
export type AppTweakRankPoint = AppTweakRankFusion & { date: string };

export interface AppTweakKeywordComparisonFusion {
  metrics: AppTweakKeywordFusion;
  ranks: Record<string, AppTweakRankFusion>;
}

export type AppTweakSuggestionSnapshot = Extract<
  AppTweakSnapshot,
  { metric: 'suggested_keywords' }
>;

export const APPTWEAK_CSV_MAX_FILES = 32;
export const APPTWEAK_CSV_BYTES = 24 * 1024 * 1024;
export const APPTWEAK_CSV_BODY_BYTES = APPTWEAK_CSV_BYTES + 64 * 1024;

export interface AppTweakCsvRequest {
  appId: string;
}

export interface AppTweakCsvConfirmation extends AppTweakCsvRequest {
  previewId: string;
  trackKeywords: boolean;
}

export interface AppTweakCsvCounts {
  metrics: number;
  rankings: number;
  suggestions: number;
  newKeywords: number;
}

export const APPTWEAK_CSV_CATEGORIES = [
  'condensed_keywords_v4',
  'keywords_stats_v2',
  'keywords_rankings',
  'keywords_volume_history_v2',
  'search_ads_sov',
  'analytics',
  'category_rankings_v2',
  'monthly_active_users',
  'overview',
  'reviews',
  'reviews_stats',
  'timeline',
  'similar_apps',
  'featured_content',
  'featured_today',
  'search_ads_term',
  'unknown',
] as const;
export type AppTweakCsvCategory = (typeof APPTWEAK_CSV_CATEGORIES)[number];

export interface AppTweakCsvFile extends AppTweakCsvCounts {
  name: string;
  category: AppTweakCsvCategory;
  skipped: boolean;
  ignoredColumns: string[];
  markets: AppTweakMarket[];
  ignoredRows: number;
}

export interface AppTweakCsvPreview extends AppTweakCsvCounts {
  previewId: string;
  appId: string;
  storeAppId: string;
  files: AppTweakCsvFile[];
  overQuota: number;
  estimatedCredits: '0';
}

export interface AppTweakCsvResult extends AppTweakCsvCounts {
  tracked: number;
  creditCost: '0';
}
