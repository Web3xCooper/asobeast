import { SupportBrandingController } from './support-branding.controller';
import { Module } from '@nestjs/common';
import { BullModule } from '@nestjs/bullmq';
import { AppsModule } from '../apps/apps.module';
import { ReviewsModule } from '../reviews/reviews.module';
import { AdminAppBulkController } from './admin-app-bulk.controller';
import { AdminAppBulkService } from './admin-app-bulk.service';
import { AuthModule } from '../auth/auth.module';
import { BillingModule } from '../billing/billing.module';
import { JobsModule } from '../jobs/jobs.module';
import { QUEUES } from '../jobs/jobs.types';
import { SupportAudit } from './support-audit.service';
import { SupportController } from './support.controller';
import { SupportDirectoryController } from './support-directory.controller';
import { SupportConversionService } from './support-conversion.service';
import { SupportDailyRun } from './support-daily-run.service';
import { SupportDirectoryService } from './support-directory.service';
import { SupportOverviewService } from './support-overview.service';
import { SupportService } from './support.service';

@Module({
  imports: [
    BullModule.registerQueue(
      { name: QUEUES.APP_STORE },
      { name: QUEUES.GPLAY },
    ),
    AppsModule,
    ReviewsModule,
    AuthModule,
    BillingModule,
    JobsModule,
  ],
  controllers: [
    SupportBrandingController,
    SupportController,
    SupportDirectoryController,
    AdminAppBulkController,
  ],
  providers: [
    AdminAppBulkService,
    SupportService,
    SupportAudit,
    SupportOverviewService,
    SupportDirectoryService,
    SupportConversionService,
    SupportDailyRun,
  ],
})
export class SupportModule {}
