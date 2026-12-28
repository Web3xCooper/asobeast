import { Module } from '@nestjs/common';
import { DashboardLayoutService } from './dashboard-layout.service';
import { DashboardsService } from './dashboards.service';
import { ReportingQueryService } from './reporting-query.service';
import {
  DashboardsController,
  ReportingController,
  ReportsController,
} from './reporting.controller';
import { ReportsService } from './reports.service';
import { StudioTransaction } from './studio-transaction.service';

@Module({
  controllers: [ReportingController, ReportsController, DashboardsController],
  providers: [
    ReportingQueryService,
    ReportsService,
    DashboardsService,
    DashboardLayoutService,
    StudioTransaction,
  ],
})
export class ReportingModule {}
