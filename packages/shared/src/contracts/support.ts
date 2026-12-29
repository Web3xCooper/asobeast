import type { WorkspaceStage } from './admin';
import type { BillingInterval } from './billing';
import type { PlanLimits, PlanName } from './plans';

export const SUPPORT_ACTIONS = [
  'list',
  'view',
  'reconcile',
  'suspend',
  'restore',
  'run-daily',
  'replay',
  'bulk-edit-app',
  'bulk-delete-app',
  'edit-branding',
] as const;

export type SupportAction = (typeof SUPPORT_ACTIONS)[number];

export const ALL_WORKSPACES = 'all';

export const WORKSPACE_ID_MAX_LENGTH = 64;

export const SUPPORT_OUTCOMES = ['attempted', 'succeeded', 'failed'] as const;

export type SupportOutcome = (typeof SUPPORT_OUTCOMES)[number];

export const SUPPORT_MUTATIONS: SupportAction[] = [
  'reconcile',
  'suspend',
  'restore',
  'run-daily',
  'replay',
  'bulk-edit-app',
  'bulk-delete-app',
  'edit-branding',
];

export interface SupportWorkspaceSummary {
  workspaceId: string;
  name: string;
  operatorWorkspace?: boolean;
  plan: PlanName;
  storedPlan: string;
  createdAt: string;
  suspendedAt: string | null;
  suspendedReason: string | null;
  trialEndsAt: string | null;
  planExpiresAt: string | null;
  subscriptionStatus: string | null;
  hasSubscription: boolean;
  members: number;
  apps: number;
  competitors: number;
  keywordMarkets: number;
  stage?: WorkspaceStage;
  cancelAtPeriodEnd?: boolean;
  trialStartedAt?: string | null;
  firstPaidAt?: string | null;
  billingInterval?: BillingInterval | null;
  deletionRequestedAt?: string | null;
  deletionRequestedBy?: string | null;
  deletionDueAt?: string | null;
}

export interface SupportRunDay {
  date: string;
  captured: number;
  unresolved: number;
}

export interface SupportFailedJob {
  id: string;
  name: string;
  queue: string;
  attempts: number;
  failedAt: string | null;
  reason: string;
}

export interface SupportAccessEntry {
  actorEmail: string;
  action: SupportAction;
  outcome: SupportOutcome;
  reason: string | null;
  detail: string | null;
  at: string;
}

export interface SupportWorkspaceDetail extends SupportWorkspaceSummary {
  limits: PlanLimits;
  runHistory: SupportRunDay[];
  failedJobs: SupportFailedJob[];
  failedJobsUnavailable?: boolean;
  recentAccess: SupportAccessEntry[];
}

export interface SupportActionResult {
  action: SupportAction;
  workspaceId: string;
  detail: string;
}

export const SUPPORT_REASON_MIN_LENGTH = 8;

export const SUPPORT_REASON_MAX_LENGTH = 200;

export interface SupportActionRequest {
  confirm: true;
  reason: string;
}

export const ADMIN_APP_BULK_LIMIT = 100;
export const ADMIN_APP_NAME_MAX = 200;
export const ADMIN_APP_BULK_ROUTES = {
  edit: '/admin/support/apps/bulk-edit',
  delete: '/admin/support/apps/bulk-delete',
} as const;

export interface AdminAppBulkDeleteRequest extends SupportActionRequest {
  appIds: string[];
}

export interface AdminAppChanges {
  name?: string;
  replyGuidelines?: string;
}

export interface AdminAppBulkEditRequest extends AdminAppBulkDeleteRequest {
  changes: AdminAppChanges;
}

export interface AdminAppFailure {
  id: string;
  reason: 'not_found' | 'operation_failed';
}

export interface AdminAppBulkDeleteResult {
  deletedCount: number;
  succeeded: string[];
  failed: AdminAppFailure[];
}

export interface AdminAppBulkEditResult {
  updatedCount: number;
  succeeded: string[];
  failed: AdminAppFailure[];
}
