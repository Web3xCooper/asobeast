import { AppTweakClient, type PaidQuery } from './apptweak.client';
import { marketOf } from './provider-market';
import { parseBalance } from './credits';
import { importedItems, workspacesOf } from './import-shapes';
import { rankOf } from './snapshot-values';

const secret = 'fixture-token-never-logged';
const market = marketOf({
  store: 'APP_STORE',
  device: 'iphone',
  country: 'us',
  language: 'en-US',
});
const query: PaidQuery = {
  endpoint: 'keyword_metrics',
  market,
  apps: [],
  keywords: ['one phrase', 'another phrase'],
  metrics: ['volume', 'difficulty'],
};
const reply = (result: unknown, cost = 0, chargeType = 'credits') =>
  Response.json({
    result,
    metadata: { request: { cost, charge_type: chargeType } },
  });

function wire() {
  const http = jest
    .spyOn(globalThis, 'fetch')
    .mockRejectedValue(new Error('Unexpected external request'));
  return { http, client: new AppTweakClient() };
}

afterEach(() => jest.restoreAllMocks());

it('sends only GET to the fixed host, with documented CSV parameters and header', async () => {
  const { http, client } = wire();
  http.mockResolvedValueOnce(reply({}, 2));
  const result = await client.paid(secret, query);
  expect(result.charge?.cost.toString()).toBe('2');
  const [url, options] = http.mock.calls[0];
  expect(url instanceof URL ? url.href : '').toBe(
    'https://public-api.apptweak.com/api/public/store/keywords/metrics/current.json?country=us&language=us&device=iphone&keywords=one+phrase%2Canother+phrase&metrics=volume%2Cdifficulty',
  );
  expect(options).toEqual(
    expect.objectContaining({
      method: 'GET',
      redirect: 'manual',
      headers: { 'X-Apptweak-Key': secret, Accept: 'application/json' },
    }),
  );
});

it('does not follow a redirect or expose the response token', async () => {
  const { http, client } = wire();
  http.mockResolvedValueOnce(
    new Response(secret, {
      status: 302,
      headers: { Location: 'https://example.org/' },
    }),
  );
  await expect(client.free(secret, 'balance')).resolves.toMatchObject({
    error: 'APPTWEAK_UPSTREAM_FAILED',
    charge: null,
  });
  expect(http).toHaveBeenCalledTimes(1);
  http.mockResolvedValueOnce(reply({ fields: [secret], [secret]: 1 }));
  const result = await client.free(secret, 'workspaces');
  expect(JSON.stringify(result)).not.toContain(secret);
});

it('uses free balance and imports, and asks for full keyword lists', async () => {
  const { http, client } = wire();
  http.mockResolvedValueOnce(
    reply({
      current_monthly_api_credits: 12,
      additional_api_credits: 7,
      next_renewal_date: '2027-01-01T00:00:00Z',
    }),
  );
  const balance = parseBalance((await client.free(secret, 'balance')).result);
  expect(balance.balanceMonthlyCredits.toString()).toBe('12');
  expect(balance.balanceExtraCredits.toString()).toBe('7');
  const firstCall = http.mock.calls[0][0];
  expect(firstCall instanceof URL ? firstCall.href : '').toContain(
    '/apptweak/usage/credits',
  );
  http.mockResolvedValueOnce(
    reply({ workspaces: [{ id: 42, name: 'Default' }] }),
  );
  expect(
    workspacesOf((await client.free(secret, 'workspaces')).result),
  ).toEqual([{ id: '42', name: 'Default' }]);
  http.mockResolvedValueOnce(reply({ workspaces: [] }));
  await client.free(secret, 'keyword_lists', '42');
  const thirdCall = http.mock.calls[2][0];
  expect(thirdCall instanceof URL ? thirdCall.href : '').toContain(
    '/apptweak/user/keyword_lists?workspace_ids=42&include_keywords=true',
  );
});

it('preserves the cost of a thread without treating it as an account debit', async () => {
  const { http, client } = wire();
  http.mockResolvedValueOnce(reply({}, 2, 'thread'));
  await expect(client.paid(secret, query)).resolves.toMatchObject({
    charge: { type: 'thread' },
  });
});

it.each([
  [401, 'UnknownTokenError', 'CREDENTIAL_REJECTED', 0],
  [403, 'NotEnoughCreditsError', 'ACCOUNT_BALANCE_TOO_LOW', 0],
  [403, 'EstimatesNotInPlanError', 'APPTWEAK_PLAN_UNAVAILABLE', 0],
  [403, 'UserNotAuthForRessourceError', 'APPTWEAK_ACCESS_DENIED', 0],
  [422, 'AppNotAvailableError', 'APP_NOT_AVAILABLE', 1],
  [500, 'Unexpected', 'APPTWEAK_UPSTREAM_FAILED', null],
  [504, 'Unexpected', 'APPTWEAK_UPSTREAM_TIMEOUT', null],
])(
  'normalizes %s with safe error %s and correct charge semantics',
  async (status, type, error, cost) => {
    const { http, client } = wire();
    http.mockResolvedValueOnce(
      Response.json(
        {
          error: { type, message: secret },
          metadata: { request: { cost, charge_type: 'credits' } },
        },
        { status },
      ),
    );
    const result = await client.paid(secret, query);
    expect(result.error).toBe(error);
    expect(result.charge?.cost.toNumber() ?? null).toBe(cost);
    expect(JSON.stringify(result)).not.toContain(secret);
  },
);

it('accounts for the documented unavailable-app charge without metadata', async () => {
  const { http, client } = wire();
  http.mockResolvedValueOnce(
    Response.json({ error: { type: 'AppNotAvailableError' } }, { status: 422 }),
  );
  const result = await client.paid(secret, query);
  expect(result.error).toBe('APP_NOT_AVAILABLE');
  expect(result.charge?.type).toBe('credits');
  expect(result.charge?.cost.toNumber()).toBe(1);
});

it('keeps the 501 sentinel separate from both real rank and missing capture', () => {
  expect(
    rankOf({ value: 7, effective_value: 7, fetch_performed: true }),
  ).toEqual({ state: 'ranked', position: 7 });
  expect(
    rankOf({ value: null, effective_value: 501, fetch_performed: true }),
  ).toEqual({ state: 'unranked', position: null });
  expect(
    rankOf({ value: null, effective_value: 501, fetch_performed: false }),
  ).toEqual({ state: 'no_data', position: null });
});

it('parses followed apps, competitors and keyword lists without mixing workspaces', () => {
  const app = {
    application_id: '570060128',
    application_name: 'Example',
    store: 'itunes',
    country_code: 'us',
    language_code: 'sp',
    device: 'iphone',
  };
  const followed = {
    workspaces: [
      {
        id: 1,
        followed_applications: [
          {
            ...app,
            competitors: [
              { application_id: '32', application_name: 'Competitor' },
            ],
          },
        ],
      },
      { id: 2, followed_applications: [] },
    ],
  };
  const lists = {
    workspaces: [
      {
        id: 1,
        followed_applications: [
          {
            ...app,
            keyword_lists: [
              { name: 'A', keywords: [' Learn English ', 'learn english'] },
            ],
          },
        ],
      },
    ],
  };
  const result = importedItems('1', followed, lists)!;
  expect(
    result.map(({ kind, language, status }) => ({ kind, language, status })),
  ).toEqual(
    ['app', 'competitor', 'keyword'].map((kind) => ({
      kind,
      language: 'es-US',
      status: 'ready',
    })),
  );
  expect(result[2]).toMatchObject({
    keyword: 'learn english',
    parentItemId: result[0].itemId,
  });
  expect(importedItems('9', followed, lists)).toBeNull();
});
