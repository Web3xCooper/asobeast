import { Body, Controller, HttpCode, Post, UseFilters } from '@nestjs/common';
import { ApiOkResponse, ApiOperation, ApiTags } from '@nestjs/swagger';
import type { User } from '@prisma/client';
import {
  ADMIN_APP_BULK_ROUTES,
  type AdminAppBulkDeleteResult,
  type AdminAppBulkEditResult,
} from '@asobeast/shared';
import { SUPPORT_NOT_FOUND } from '../auth/admin-access';
import { CurrentUser } from '../auth/decorators/current-user.decorator';
import { requirePlatformOperator } from '../auth/platform-operator';
import { AdminAppValidationFilter } from './admin-app-validation.filter';
import { AdminAppBulkService } from './admin-app-bulk.service';
import {
  AdminAppBulkDeleteDto,
  AdminAppBulkDeleteResultDto,
  AdminAppBulkEditDto,
  AdminAppBulkEditResultDto,
} from './dto/admin-app-bulk.dto';

@ApiTags('admin')
@UseFilters(AdminAppValidationFilter)
@Controller()
export class AdminAppBulkController {
  constructor(private readonly bulk: AdminAppBulkService) {}

  @Post(ADMIN_APP_BULK_ROUTES.edit)
  @HttpCode(200)
  @ApiOperation({ summary: 'Edit selected primary apps and audit each result' })
  @ApiOkResponse({ type: AdminAppBulkEditResultDto })
  edit(
    @CurrentUser() user: User,
    @Body() dto: AdminAppBulkEditDto,
  ): Promise<AdminAppBulkEditResult> {
    requirePlatformOperator(user, SUPPORT_NOT_FOUND);
    return this.bulk.edit(user, dto);
  }

  @Post(ADMIN_APP_BULK_ROUTES.delete)
  @HttpCode(200)
  @ApiOperation({
    summary: 'Permanently delete selected primary apps and their tracking data',
  })
  @ApiOkResponse({ type: AdminAppBulkDeleteResultDto })
  remove(
    @CurrentUser() user: User,
    @Body() dto: AdminAppBulkDeleteDto,
  ): Promise<AdminAppBulkDeleteResult> {
    requirePlatformOperator(user, SUPPORT_NOT_FOUND);
    return this.bulk.remove(user, dto);
  }
}
