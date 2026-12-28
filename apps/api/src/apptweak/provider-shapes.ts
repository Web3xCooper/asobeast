import { Prisma } from '@prisma/client';
import { AppTweakError } from './errors';

export const CREDIT_PATTERN = /^(?:0|[1-9]\d{0,11})(?:\.\d{1,6})?$/;
export const DAY_PATTERN = /^\d{4}-\d{2}-\d{2}$/;
export const WORKSPACE_ID_PATTERN = /^[1-9]\d{0,15}$/;

export function invalidResponse(): never {
  throw new AppTweakError('APPTWEAK_UPSTREAM_FAILED');
}

export function record(value: unknown): Record<string, unknown> {
  return value !== null && typeof value === 'object' && !Array.isArray(value)
    ? (value as Record<string, unknown>)
    : {};
}

export function list(value: unknown): unknown[] {
  if (!Array.isArray(value)) invalidResponse();
  return value as unknown[];
}

export function field(value: unknown, key: string): unknown {
  const object = record(value);
  return Object.hasOwn(object, key) ? object[key] : undefined;
}

export function text(value: unknown, max = 256): string {
  if (
    typeof value !== 'string' ||
    !value.trim() ||
    value.length > max ||
    value.includes('\0') ||
    /[\uD800-\uDFFF]/u.test(value)
  )
    invalidResponse();
  return value;
}

export function providerCredits(value: unknown): Prisma.Decimal {
  if (typeof value !== 'string' && typeof value !== 'number') invalidResponse();
  if (!CREDIT_PATTERN.test(String(value))) invalidResponse();
  return new Prisma.Decimal(value);
}

export function providerDay(value: unknown): Date | null {
  if (value === null || value === undefined) return null;
  if (typeof value !== 'string' || !DAY_PATTERN.test(value)) invalidResponse();
  const date = new Date(value);
  if (!Number.isFinite(+date) || date.toISOString().slice(0, 10) !== value)
    invalidResponse();
  return date;
}

export function utcDay(now = new Date()): Date {
  return new Date(now.toISOString().slice(0, 10));
}
