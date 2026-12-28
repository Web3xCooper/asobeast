import {
  ArgumentsHost,
  Catch,
  ExceptionFilter,
  HttpException,
} from '@nestjs/common';
import {
  APPTWEAK_ERROR_STATUS,
  type ApiErrorEnvelope,
  type AppTweakErrorCode,
} from '@asobeast/shared';
import { STATUS_CODES } from 'node:http';
import type { Request, Response } from 'express';
import { pathWithoutQuery } from '../common/request-path';

export class AppTweakError extends HttpException {
  constructor(readonly code: AppTweakErrorCode) {
    super(code, APPTWEAK_ERROR_STATUS[code]);
  }
}

export function errorCode(value: string | null): AppTweakErrorCode | null {
  return value && Object.hasOwn(APPTWEAK_ERROR_STATUS, value)
    ? (value as AppTweakErrorCode)
    : null;
}

@Catch(AppTweakError)
export class AppTweakErrorFilter implements ExceptionFilter<AppTweakError> {
  catch(exception: AppTweakError, host: ArgumentsHost): void {
    const http = host.switchToHttp();
    const request = http.getRequest<Request>();
    const statusCode = exception.getStatus();
    const error = STATUS_CODES[statusCode] ?? 'Error';
    const envelope: ApiErrorEnvelope = {
      statusCode,
      error,
      message: exception.code,
      appTweak: { code: exception.code },
      path: pathWithoutQuery(request.url),
      timestamp: new Date().toISOString(),
    };
    http.getResponse<Response>().status(statusCode).json(envelope);
  }
}
