import { CsvImportService } from './csv-import.service';
import { BullModule } from '@nestjs/bullmq';
import { Module } from '@nestjs/common';
import { KeywordsModule } from '../keywords/keywords.module';
import { AppTweakClient } from './apptweak.client';
import { AppTweakController } from './apptweak.controller';
import { AppTweakWorker } from './apptweak.worker';
import { BudgetStore } from './budget.store';
import { AppTweakConnectionService } from './connection.service';
import { AppTweakFetchService } from './fetch.service';
import { FetchPlanner } from './fetch-planner.service';
import { AppTweakFusionReader } from './fusion-reader.service';
import { AppTweakImportService } from './import.service';
import { PaidCallExecutor } from './paid-call.service';
import { AppTweakQueue, APPTWEAK_QUEUE } from './queue';
import { AppTweakSavedDataService } from './saved-data.service';
import { AppTweakUsageService } from './usage.service';

@Module({
  imports: [KeywordsModule, BullModule.registerQueue({ name: APPTWEAK_QUEUE })],
  controllers: [AppTweakController],
  providers: [
    AppTweakClient,
    AppTweakConnectionService,
    BudgetStore,
    AppTweakQueue,
    FetchPlanner,
    AppTweakFetchService,
    PaidCallExecutor,
    AppTweakWorker,
    AppTweakSavedDataService,
    AppTweakUsageService,
    AppTweakImportService,
    CsvImportService,
    AppTweakFusionReader,
  ],
  exports: [AppTweakFusionReader],
})
export class AppTweakModule {}
