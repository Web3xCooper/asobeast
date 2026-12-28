import { expect, expectTypeOf, it } from 'vitest';
import {
  APPTWEAK_BUDGET_BLOCK_CODES,
  APPTWEAK_ERROR_STATUS,
  APPTWEAK_ROUTES,
  type AppTweakFetchEstimateResponse,
  type AppTweakRouteContracts,
} from '../index';

it('keeps routes paired with their request and response contracts', () => {
  expectTypeOf<keyof AppTweakRouteContracts>().toEqualTypeOf<
    keyof typeof APPTWEAK_ROUTES
  >();
  expectTypeOf<
    AppTweakRouteContracts['fetch']['body']['confirmCredits']
  >().toEqualTypeOf<true>();
  expect(APPTWEAK_ROUTES.fetch).toMatchObject({
    method: 'POST',
    access: 'owner_session',
  });
});

it('returns budget blockers in the estimate breakdown without issuing an executable estimate', () => {
  expectTypeOf<
    Extract<AppTweakFetchEstimateResponse, { status: 'blocked' }>['estimateId']
  >().toEqualTypeOf<null>();
  for (const code of APPTWEAK_BUDGET_BLOCK_CODES) {
    expect(APPTWEAK_ROUTES.estimate.errors).not.toContain(code);
    expect(APPTWEAK_ROUTES.fetch.errors).toContain(code);
    expect(APPTWEAK_ERROR_STATUS[code]).toBeGreaterThanOrEqual(400);
  }
});
