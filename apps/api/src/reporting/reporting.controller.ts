import {
  Body,
  Controller,
  Delete,
  Get,
  HttpCode,
  Param,
  Patch,
  Post,
  Put,
} from '@nestjs/common';
import { ApiTags } from '@nestjs/swagger';
import type { AccountUser } from '../auth/auth.types';
import { CurrentUser } from '../auth/decorators/current-user.decorator';
import { RateLimitClass } from '../auth/rate-limit/rate-class';
import { ReadOnlyEndpoint } from '../auth/read-access';
import { DashboardLayoutService } from './dashboard-layout.service';
import { DashboardsService } from './dashboards.service';
import { ReportingQueryService } from './reporting-query.service';
import {
  CreateDashboardDto,
  DuplicateDto,
  ReportDto,
  ReportingIdDto,
  ReportingQueryDto,
  SaveLayoutDto,
  UpdateDashboardDto,
} from './reporting.dto';
import { ReportsService } from './reports.service';

@ApiTags('reporting')
@Controller('reports')
export class ReportsController {
  constructor(private readonly reports: ReportsService) {}

  @Get()
  list() {
    return this.reports.list();
  }

  @Get(':id')
  get(@Param() { id }: ReportingIdDto) {
    return this.reports.get(id);
  }

  @Post()
  create(@CurrentUser() user: AccountUser, @Body() body: ReportDto) {
    return this.reports.create(body, user.id);
  }

  @Put(':id')
  update(@Param() { id }: ReportingIdDto, @Body() body: ReportDto) {
    return this.reports.update(id, body);
  }

  @Post(':id/duplicate')
  duplicate(
    @Param() { id }: ReportingIdDto,
    @CurrentUser() user: AccountUser,
    @Body() body: DuplicateDto,
  ) {
    return this.reports.duplicate(id, body.name, user.id);
  }

  @Delete(':id')
  @HttpCode(204)
  remove(@Param() { id }: ReportingIdDto) {
    return this.reports.remove(id);
  }
}

@ApiTags('reporting')
@Controller('dashboards')
export class DashboardsController {
  constructor(
    private readonly dashboards: DashboardsService,
    private readonly layouts: DashboardLayoutService,
  ) {}

  @Get()
  list() {
    return this.dashboards.list();
  }

  @Get(':id')
  get(@Param() { id }: ReportingIdDto) {
    return this.dashboards.get(id);
  }

  @Post()
  create(@CurrentUser() user: AccountUser, @Body() body: CreateDashboardDto) {
    return this.dashboards.create(body, user.id);
  }

  @Patch(':id')
  update(@Param() { id }: ReportingIdDto, @Body() body: UpdateDashboardDto) {
    return this.dashboards.update(id, body);
  }

  @Post(':id/duplicate')
  duplicate(
    @Param() { id }: ReportingIdDto,
    @CurrentUser() user: AccountUser,
    @Body() body: DuplicateDto,
  ) {
    return this.dashboards.duplicate(id, body.name, user.id);
  }

  @Put(':id/layout')
  layout(@Param() { id }: ReportingIdDto, @Body() body: SaveLayoutDto) {
    return this.layouts.save(id, body);
  }

  @Delete(':id')
  @HttpCode(204)
  remove(@Param() { id }: ReportingIdDto) {
    return this.dashboards.remove(id);
  }
}

@ApiTags('reporting')
@Controller('reporting')
export class ReportingController {
  constructor(private readonly reports: ReportingQueryService) {}

  @Get('catalog')
  catalog() {
    return this.reports.catalog();
  }

  @Post('query')
  @HttpCode(200)
  @ReadOnlyEndpoint()
  @RateLimitClass('read')
  query(@Body() body: ReportingQueryDto) {
    return this.reports.query(body);
  }
}
