import { Injectable } from '@nestjs/common';
import { Prisma } from '@prisma/client';
import type {
  AppTweakErrorCode,
  AppTweakMarket,
  AppTweakUnknownCostReason,
  AppTweakUpstreamDetail,
} from '@asobeast/shared';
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
const FREE_TIMEOUT_MS = 7_000;
const PAID_TIMEOUT_MS = 25_000;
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
  upstream?: AppTweakUpstreamDetail;
  chargeParsed?: boolean;
  unknownCostReason?: AppTweakUnknownCostReason;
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
    return this.get(token, FREE_PATHS[endpoint], params, FREE_TIMEOUT_MS);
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
    return this.get(token, PAID_PATHS[endpoint], params, PAID_TIMEOUT_MS);
  }

  private async get(
    token: string,
    path: string,
    params: URLSearchParams,
    timeout: number,
  ): Promise<ProviderReply> {
    const url = new URL(path, BASE_URL);
    url.search = params.toString();
    const signal = AbortSignal.timeout(timeout);
    let response: Response | undefined;
    try {
      response = await fetch(url, {
        method: 'GET',
        redirect: 'manual',
        signal,
        headers: { 'X-Apptweak-Key': token, Accept: 'application/json' },
      });
      return await readReply(response, token);
    } catch {
      return {
        ...failure(
          signal.aborted
            ? 'APPTWEAK_UPSTREAM_TIMEOUT'
            : 'APPTWEAK_UPSTREAM_FAILED',
          null,
        ),
        upstream: response && upstreamOf(response.status, null),
        unknownCostReason: response ? 'unreadable_response' : 'no_response',
      };
    }
  }
}

async function readReply(
  response: Response,
  token: string,
): Promise<ProviderReply> {
  const { status } = response;
  let payload: unknown = null;
  try {
    payload = await boundedJson(response, token);
  } catch (error) {
    if (!(
      error instanceof AppTweakError ||
      error instanceof SyntaxError ||
      error instanceof TypeError
    ))
      throw error;
  }
  const upstream = upstreamOf(status, payload);
  const error = response.ok ? null : codeOf(status, payload);
  const parsedCharge = chargeOf(payload);
  const charge = parsedCharge ?? documentedCharge(status, error, payload);
  const result = field(payload, 'result');
  return {
    result: response.ok ? result : null,
    charge,
    error: error ?? (result === undefined ? 'APPTWEAK_INVALID_RESPONSE' : null),
    retryAfterMs: status === 429 ? retryAfter(response) : 0,
    upstream,
    chargeParsed: parsedCharge !== null,
    unknownCostReason: charge
      ? undefined
      : result !== undefined || payload !== null
        ? 'missing_charge'
        : 'unreadable_response',
  };
}

function retryAfter(response: Response): number {
  const header = response.headers.get('retry-after');
  if (header === null) return 0;
  const wait = /^\d+$/.test(header)
    ? Number(header) * 1_000
    : Date.parse(header) - Date.now();
  return Number.isFinite(wait) ? Math.max(0, wait) : 0;
}

function documentedCharge(
  status: number,
  error: AppTweakErrorCode | null,
  payload: unknown,
): Charge | null {
  if (error === 'APP_NOT_AVAILABLE') return UNAVAILABLE_APP_CHARGE;
  if (status === 401 || status === 403 || status === 429) return FREE;
  return status === 422 && errorCodes(payload).includes('ValidationError')
    ? FREE
    : null;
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

function errorFields(payload: unknown) {
  const result = field(payload, 'result');
  const error = field(payload, 'error') ?? field(result, 'error');
  return {
    type:
      field(error, 'type') ??
      field(error, 'name') ??
      field(payload, 'error_type') ??
      field(payload, 'type') ??
      field(result, 'type') ??
      field(payload, 'name') ??
      error,
    code:
      field(error, 'code') ??
      field(payload, 'error_code') ??
      field(payload, 'code') ??
      field(result, 'code'),
    message:
      field(error, 'message') ??
      field(payload, 'error_message') ??
      field(payload, 'message') ??
      field(result, 'message'),
  };
}

function errorCodes(payload: unknown): unknown[] {
  const result = field(payload, 'result');
  return [
    ...errorAliases(field(payload, 'error')),
    ...errorAliases(field(result, 'error')),
    field(payload, 'error_type'),
    field(payload, 'type'),
    field(payload, 'error_code'),
    field(payload, 'code'),
    field(result, 'type'),
    field(result, 'code'),
  ];
}

function errorAliases(error: unknown): unknown[] {
  return [
    error,
    field(error, 'type'),
    field(error, 'name'),
    field(error, 'code'),
  ];
}

function upstreamOf(status: number, payload: unknown): AppTweakUpstreamDetail {
  const { type, code, message } = errorFields(payload);
  const identifier = (value: unknown) =>
    typeof value === 'string' && /^[A-Za-z0-9_.-]{1,64}$/.test(value)
      ? value
      : null;
  return {
    status,
    type: identifier(type),
    code: identifier(code),
    message:
      typeof message === 'string' &&
      !/[\r\n{}<>]|https?:|authorization|bearer|cookie|password|secret|token|api[-_ ]?key|apptweak[-_ ]?key/i.test(
        message,
      )
        ? Array.from(message)
            .filter((character) => {
              const code = character.codePointAt(0) ?? 0;
              return code >= 32 && code !== 127;
            })
            .join('')
            .trim()
            .slice(0, 240) || null
        : null,
  };
}

function codeOf(status: number, payload: unknown): AppTweakErrorCode {
  if (status === 401) return 'CREDENTIAL_REJECTED';
  if (status === 429) return 'APPTWEAK_RATE_LIMITED';
  const upstreamStatus = upstreamStatusError(status);
  if (upstreamStatus) return upstreamStatus;
  const codes = errorCodes(payload);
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
  if (status === 400 || status === 422) return 'APPTWEAK_INVALID_PARAMETERS';
  return 'APPTWEAK_UPSTREAM_FAILED';
}

function upstreamStatusError(status: number): AppTweakErrorCode | null {
  if (status === 504) return 'APPTWEAK_UPSTREAM_TIMEOUT';
  if (status >= 500) return 'APPTWEAK_UPSTREAM_SERVER_ERROR';
  if (status >= 300 && status < 400) return 'APPTWEAK_UPSTREAM_REDIRECT';
  return null;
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
    const forms = new Set([
      token,
      encodeURIComponent(token),
      new URLSearchParams({ key: token }).toString().slice(4),
    ]);
    return JSON.parse(body, (key: string, value: unknown): unknown => {
      for (const form of forms) {
        if (!form) continue;
        if (key.includes(form)) return undefined;
        if (typeof value === 'string')
          value = value.replaceAll(form, '[redacted]');
      }
      return value;
    }) as unknown;
  } finally {
    reader.releaseLock();
  }
}
