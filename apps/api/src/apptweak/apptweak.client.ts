import { Injectable } from '@nestjs/common';
import { Prisma } from '@prisma/client';
import type { AppTweakErrorCode, AppTweakMarket } from '@asobeast/shared';
import { AppTweakError } from './errors';
import { type FreeEndpoint, type PaidEndpoint } from './pricing';
import { providerLanguage } from './provider-market';
import {
  field,
  invalidResponse,
  providerCredits,
  record,
} from './provider-shapes';

const BASE_URL = 'https://public-api.apptweak.com/api/public/';
const TIMEOUT_MS = 7_000;
const MAX_RESPONSE_BYTES = 4 * 1024 * 1024;

const FREE_PATHS = {
  balance: 'apptweak/usage/credits',
  workspaces: 'apptweak/user/workspaces',
  followed_apps_and_competitors: 'apptweak/user/followed_apps_and_competitors',
  keyword_lists: 'apptweak/user/keyword_lists',
} as const satisfies Record<FreeEndpoint, string>;

const PAID_PATHS = {
  keyword_metrics: 'store/keywords/metrics/current.json',
  keyword_rankings: 'store/apps/keywords-rankings/current.json',
  keyword_suggestions: 'store/keywords/suggestions/app.json',
} as const satisfies Record<PaidEndpoint, string>;

export interface PaidQuery {
  endpoint: PaidEndpoint;
  market: AppTweakMarket;
  apps: string[];
  keywords: string[];
  metrics: string[];
}

export interface Charge {
  type: 'free' | 'credits' | 'thread';
  cost: Prisma.Decimal;
}

export type ProviderReply = {
  result: unknown;
  charge: Charge | null;
  error: AppTweakErrorCode | null;
  retryAfterMs: number;
};

const FREE: Charge = { type: 'free', cost: new Prisma.Decimal(0) };
const UNAVAILABLE_APP_CHARGE: Charge = {
  type: 'credits',
  cost: new Prisma.Decimal(1),
};

@Injectable()
export class AppTweakClient {
  free(
    token: string,
    endpoint: FreeEndpoint,
    workspaceId?: string,
  ): Promise<ProviderReply> {
    const params = new URLSearchParams();
    if (
      workspaceId &&
      (endpoint === 'followed_apps_and_competitors' ||
        endpoint === 'keyword_lists')
    )
      params.set('workspace_ids', workspaceId);
    if (endpoint === 'keyword_lists') params.set('include_keywords', 'true');
    return this.get(token, FREE_PATHS[endpoint], params);
  }

  paid(token: string, query: PaidQuery): Promise<ProviderReply> {
    const { endpoint, market, apps, keywords, metrics } = query;
    const params = new URLSearchParams({
      country: market.country,
      language: providerLanguage(market),
      device: market.device,
    });
    if (endpoint !== 'keyword_metrics') params.set('apps', apps.join(','));
    if (endpoint !== 'keyword_suggestions') {
      params.set('keywords', keywords.join(','));
      params.set('metrics', metrics.join(','));
    }
    return this.get(token, PAID_PATHS[endpoint], params);
  }

  private async get(
    token: string,
    path: string,
    params: URLSearchParams,
  ): Promise<ProviderReply> {
    const url = new URL(path, BASE_URL);
    url.search = params.toString();
    const signal = AbortSignal.timeout(TIMEOUT_MS);
    try {
      const response = await fetch(url, {
        method: 'GET',
        redirect: 'manual',
        signal,
        headers: { 'X-Apptweak-Key': token, Accept: 'application/json' },
      });
      return await readReply(response, token);
    } catch {
      return failure(
        signal.aborted
          ? 'APPTWEAK_UPSTREAM_TIMEOUT'
          : 'APPTWEAK_UPSTREAM_FAILED',
        null,
      );
    }
  }
}

async function readReply(
  response: Response,
  token: string,
): Promise<ProviderReply> {
  const { status } = response;
  if (status >= 500 || (status >= 300 && status < 400)) {
    await response.body?.cancel();
    return failure(
      status === 504 ? 'APPTWEAK_UPSTREAM_TIMEOUT' : 'APPTWEAK_UPSTREAM_FAILED',
      null,
    );
  }
  let payload: unknown;
  try {
    payload = await boundedJson(response, token);
  } catch (error) {
    if (!(error instanceof AppTweakError) && !(error instanceof SyntaxError))
      throw error;
    payload = null;
  }
  const charge = chargeOf(payload);
  if (status === 429) {
    const header = response.headers.get('retry-after');
    const wait =
      header === null
        ? 0
        : /^\d+$/.test(header)
          ? Number(header) * 1_000
          : Date.parse(header) - Date.now();
    return {
      ...failure('APPTWEAK_RATE_LIMITED', charge ?? FREE),
      retryAfterMs: Number.isFinite(wait) ? Math.max(0, wait) : 0,
    };
  }
  if (response.ok)
    return {
      result: field(payload, 'result'),
      charge,
      error: null,
      retryAfterMs: 0,
    };
  const code = codeOf(status, payload);
  if (code === 'APP_NOT_AVAILABLE')
    return failure(code, charge ?? UNAVAILABLE_APP_CHARGE);
  return failure(code, charge ?? (status === 422 ? null : FREE));
}

function chargeOf(payload: unknown): Charge | null {
  const request = record(field(field(payload, 'metadata'), 'request'));
  const type = request.charge_type;
  if (type !== 'credits' && type !== 'thread') return null;
  try {
    const cost = providerCredits(request.cost);
    return { cost, type: cost.isZero() && type === 'credits' ? 'free' : type };
  } catch {
    return null;
  }
}

function codeOf(status: number, payload: unknown): AppTweakErrorCode {
  if (status === 401) return 'CREDENTIAL_REJECTED';
  const error = field(payload, 'error');
  const result = field(payload, 'result');
  const codes = [
    error,
    field(error, 'type'),
    field(error, 'code'),
    field(error, 'name'),
    field(payload, 'error_type'),
    field(payload, 'error_code'),
    field(payload, 'type'),
    field(result, 'error'),
    field(result, 'type'),
    field(payload, 'name'),
    field(payload, 'code'),
  ];
  if (status === 403 && codes.includes('NotEnoughCreditsError'))
    return 'ACCOUNT_BALANCE_TOO_LOW';
  if (status === 403 && codes.includes('EstimatesNotInPlanError'))
    return 'APPTWEAK_PLAN_UNAVAILABLE';
  if (status === 403) return 'APPTWEAK_ACCESS_DENIED';
  if (
    status === 422 &&
    codes.some(
      (code) =>
        code === 'AppNotAvailableError' ||
        code === 'app-not-available-in-country',
    )
  )
    return 'APP_NOT_AVAILABLE';
  return 'APPTWEAK_UPSTREAM_FAILED';
}

function failure(
  error: AppTweakErrorCode,
  charge: Charge | null,
): ProviderReply {
  return { result: null, charge, error, retryAfterMs: 0 };
}

async function boundedJson(
  response: Response,
  token: string,
): Promise<unknown> {
  if (!response.body) invalidResponse();
  const reader: ReadableStreamDefaultReader<Uint8Array> =
    response.body.getReader();
  const decoder = new TextDecoder('utf-8', { fatal: true });
  let size = 0;
  let body = '';
  try {
    while (true) {
      const { done, value } = await reader.read();
      if (done) break;
      size += value.byteLength;
      if (size > MAX_RESPONSE_BYTES) {
        await reader.cancel();
        invalidResponse();
      }
      body += decoder.decode(value, { stream: true });
    }
    body += decoder.decode();
    return JSON.parse(body, (key: string, value: unknown): unknown => {
      if (key.includes(token)) return undefined;
      return typeof value === 'string' && value.includes(token)
        ? value.replaceAll(token, '[redacted]')
        : value;
    }) as unknown;
  } finally {
    reader.releaseLock();
  }
}
