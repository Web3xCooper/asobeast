import type { AppTweakEndpoint } from '@asobeast/shared';

export const PRICE_VERSION = '2026-11-02';

export const PAID_PRICES = {
  keyword_metrics: { maxKeywords: 10, maxApps: 0, creditsPerMetric: 1 },
  keyword_rankings: { maxKeywords: 5, maxApps: 5, creditsPerAppMetric: 1 },
  keyword_suggestions: { maxKeywords: 0, maxApps: 5, creditsPerApp: 1 },
} as const;

export type PaidEndpoint = keyof typeof PAID_PRICES;
export type FreeEndpoint = Exclude<AppTweakEndpoint, PaidEndpoint>;

export function price(
  endpoint: PaidEndpoint,
  metrics: number,
  apps: number,
): number {
  switch (endpoint) {
    case 'keyword_metrics':
      return metrics * PAID_PRICES[endpoint].creditsPerMetric;
    case 'keyword_rankings':
      return apps * metrics * PAID_PRICES[endpoint].creditsPerAppMetric;
    case 'keyword_suggestions':
      return apps * PAID_PRICES[endpoint].creditsPerApp;
  }
}
