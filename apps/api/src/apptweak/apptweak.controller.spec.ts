import 'reflect-metadata';
import {
  RequestMethod,
  ValidationPipe,
  type ExecutionContext,
} from '@nestjs/common';
import {
  GUARDS_METADATA,
  HTTP_CODE_METADATA,
  METHOD_METADATA,
  PATH_METADATA,
} from '@nestjs/common/constants';
import { Reflector } from '@nestjs/core';
import { APPTWEAK_ROUTES } from '@asobeast/shared';
import { OwnerGuard } from '../auth/guards/owner.guard';
import { TokenScopeGuard } from '../auth/guards/token-scope.guard';
import { AppTweakController } from './apptweak.controller';
import { BudgetDto, ConnectDto, EstimateDto } from './apptweak.dto';
import { AppTweakError, AppTweakErrorFilter } from './errors';

const scope = new TokenScopeGuard(new Reflector());
const owner = new OwnerGuard();

function contextFor(
  handler: object,
  method: string,
  role: 'owner' | 'member',
  credential: 'session' | 'token',
) {
  return {
    getType: () => 'http',
    getHandler: () => handler,
    getClass: () => AppTweakController,
    switchToHttp: () => ({
      getRequest: () => ({
        method,
        user: { role },
        credential,
        tokenScope: credential === 'token' ? 'write' : undefined,
      }),
    }),
  } as unknown as ExecutionContext;
}

it('implements exactly the shared REST routes with their methods and success statuses', () => {
  const prototype = AppTweakController.prototype;
  const handlers = Object.keys(
    Object.getOwnPropertyDescriptors(prototype),
  ).filter((key) =>
    Reflect.hasMetadata(METHOD_METADATA, Reflect.get(prototype, key) as object),
  );
  expect(handlers.sort()).toEqual(Object.keys(APPTWEAK_ROUTES).sort());
  const root = Reflect.getMetadata(PATH_METADATA, AppTweakController) as string;
  for (const [name, route] of Object.entries(APPTWEAK_ROUTES)) {
    const handler = prototype[name as keyof typeof APPTWEAK_ROUTES];
    expect(
      `/${root}/${Reflect.getMetadata(PATH_METADATA, handler) as string}`,
    ).toBe(route.path);
    expect(Reflect.getMetadata(METHOD_METADATA, handler)).toBe(
      RequestMethod[route.method],
    );
    expect(Reflect.getMetadata(HTTP_CODE_METADATA, handler)).toBe(
      route.successStatus,
    );
  }
});

it.each(Object.entries(APPTWEAK_ROUTES))(
  '%s respects the shared session and workspace ownership policy',
  (name, route) => {
    const handler =
      AppTweakController.prototype[name as keyof typeof APPTWEAK_ROUTES];
    const guards = (Reflect.getMetadata(GUARDS_METADATA, handler) ??
      []) as unknown[];
    const context = (
      role: 'owner' | 'member',
      credential: 'session' | 'token',
    ) => contextFor(handler, route.method, role, credential);
    expect(scope.canActivate(context('owner', 'session'))).toBe(true);
    if (route.access === 'owner_session') {
      expect(guards).toContain(OwnerGuard);
      expect(owner.canActivate(context('owner', 'session'))).toBe(true);
      expect(() => owner.canActivate(context('member', 'session'))).toThrow();
      expect(() => scope.canActivate(context('owner', 'token'))).toThrow();
    } else {
      expect(guards).not.toContain(OwnerGuard);
      expect(scope.canActivate(context('member', 'session'))).toBe(true);
      expect(scope.canActivate(context('owner', 'token'))).toBe(true);
    }
  },
);

it('validates nested targets, rejects null budget limits and strips undeclared capabilities', async () => {
  const pipe = new ValidationPipe({ whitelist: true, transform: true });
  await expect(
    pipe.transform(
      { targets: [{ appId: 'example', market: [] }] },
      { type: 'body', metatype: EstimateDto },
    ),
  ).rejects.toMatchObject({ status: 400 });
  await expect(
    pipe.transform(
      { dailyCredits: null },
      { type: 'body', metatype: BudgetDto },
    ),
  ).rejects.toMatchObject({ status: 400 });
  const budget = (await pipe.transform(
    {
      dailyCredits: '50',
      minimumBalanceCredits: null,
      downloadEstimatesEnabled: true,
    },
    { type: 'body', metatype: BudgetDto },
  )) as BudgetDto;
  expect(budget).toMatchObject({
    dailyCredits: '50',
    minimumBalanceCredits: null,
  });
  expect(budget).not.toHaveProperty('downloadEstimatesEnabled');
  const invalidToken = 'not a valid fixture token';
  const error = await pipe
    .transform(
      { apiToken: invalidToken },
      { type: 'body', metatype: ConnectDto },
    )
    .catch((reason: unknown) => reason);
  expect(error).toMatchObject({ status: 400 });
  expect(JSON.stringify(error)).not.toContain(invalidToken);
});

it('exposes the shared AppTweak error code without echoing query data', () => {
  const json = jest.fn();
  const status = jest.fn(() => ({ json }));
  const path = APPTWEAK_ROUTES.fetch.path;
  const host = {
    switchToHttp: () => ({
      getRequest: () => ({ url: `${path}?private=fixture` }),
      getResponse: () => ({ status }),
    }),
  } as unknown as ExecutionContext;
  const error = new AppTweakError('CONFIRMATION_REQUIRED');
  new AppTweakErrorFilter().catch(error, host);
  expect(status).toHaveBeenCalledWith(error.getStatus());
  expect(json).toHaveBeenCalledWith(
    expect.objectContaining({
      path,
      appTweak: { code: 'CONFIRMATION_REQUIRED' },
    }),
  );
});
