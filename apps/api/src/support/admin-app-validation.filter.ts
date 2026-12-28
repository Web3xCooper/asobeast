import { ArgumentsHost, BadRequestException, Catch } from '@nestjs/common';
import {
  ADMIN_APP_BULK_LIMIT,
  ADMIN_APP_NAME_MAX,
  REVIEW_REPLY_GUIDELINES_MAX,
  SUPPORT_REASON_MAX_LENGTH,
  SUPPORT_REASON_MIN_LENGTH,
} from '@asobeast/shared';
import type { Request } from 'express';
import type { AuthenticatedRequest } from '../auth/auth.types';
import { AllExceptionsFilter } from '../common/all-exceptions.filter';
import { requestLocale } from '../i18n/request-locale';
import { translator } from '../i18n/translator';
import { ErrorTracking } from '../observability/error-tracking.service';

@Catch(BadRequestException)
export class AdminAppValidationFilter extends AllExceptionsFilter {
  constructor(tracking: ErrorTracking) {
    super(tracking);
  }

  override catch(error: BadRequestException, host: ArgumentsHost): void {
    const response = error.getResponse();
    if (
      typeof response !== 'object' ||
      !('message' in response) ||
      !Array.isArray(response.message)
    ) {
      return super.catch(error, host);
    }
    const request = host
      .switchToHttp()
      .getRequest<Request & AuthenticatedRequest>();
    const t = translator.bind(requestLocale(request), 'admin');
    const field = String(response.message[0]);
    const message = field.includes('appIds')
      ? t('selection', { limit: ADMIN_APP_BULK_LIMIT })
      : field.includes('changes')
        ? t('changes', {
            nameMax: ADMIN_APP_NAME_MAX,
            guidelinesMax: REVIEW_REPLY_GUIDELINES_MAX,
          })
        : t('confirmation', {
            min: SUPPORT_REASON_MIN_LENGTH,
            max: SUPPORT_REASON_MAX_LENGTH,
          });
    super.catch(new BadRequestException(message), host);
  }
}
