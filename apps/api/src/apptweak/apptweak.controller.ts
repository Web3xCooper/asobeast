import { CsvImportService } from './csv-import.service';
import { CsvFiles, CsvLengthGuard, type CsvUpload } from './csv-upload';
import {
  applyDecorators,
  Body,
  Controller,
  Delete,
  Get,
  HttpCode,
  Param,
  Patch,
  Post,
  Put,
  Query,
  UseFilters,
  UploadedFiles,
  UseGuards,
  UseInterceptors,
} from '@nestjs/common';
import { ApiTags, ApiConsumes, ApiBody } from '@nestjs/swagger';
import { APPTWEAK_ROUTES, type AppTweakRouteContracts } from '@asobeast/shared';
import type { AccountUser } from '../auth/auth.types';
import { CurrentUser } from '../auth/decorators/current-user.decorator';
import { SessionOnly } from '../auth/decorators/session-only.decorator';
import { ReadOnlyEndpoint } from '../auth/read-access';
import { SpendsStoreCapacity } from '../auth/decorators/spends-store-capacity.decorator';
import { OwnerGuard } from '../auth/guards/owner.guard';
import { RateLimitClass } from '../auth/rate-limit/rate-class';
import { StoreDeadlineInterceptor } from '../store-providers/store-deadline.interceptor';
import {
  AdoptDto,
  BudgetDto,
  ConnectDto,
  CsvImportDto,
  CsvPreviewDto,
  DisconnectDto,
  EstimateDto,
  FetchDto,
  ImportDto,
  ImportPreviewDto,
  OverrideParamDto,
  RefreshParamDto,
  SavedDataDto,
  UsageDto,
} from './apptweak.dto';
import { BudgetStore } from './budget.store';
import { AppTweakConnectionService } from './connection.service';
import { AppTweakError, AppTweakErrorFilter } from './errors';
import { AppTweakFetchService } from './fetch.service';
import { AppTweakImportService } from './import.service';
import { marketOf } from './provider-market';
import { AppTweakQueue } from './queue';
import { AppTweakSavedDataService } from './saved-data.service';
import { AppTweakUsageService } from './usage.service';

const ROOT = 'integrations/apptweak';
const METHODS = {
  GET: Get,
  PUT: Put,
  POST: Post,
  DELETE: Delete,
  PATCH: Patch,
};
type Route = keyof AppTweakRouteContracts;
type Reply<K extends Route> = Promise<AppTweakRouteContracts[K]['response']>;

function RouteFor(name: Route): MethodDecorator {
  const { method, path, access, successStatus } = APPTWEAK_ROUTES[name];
  const guards =
    access === 'owner_session' ? [SessionOnly(), UseGuards(OwnerGuard)] : [];
  return applyDecorators(
    METHODS[method](path.slice(ROOT.length + 2)),
    HttpCode(successStatus),
    ...guards,
  );
}

function CsvForm(confirm = false) {
  return applyDecorators(
    UseGuards(CsvLengthGuard),
    UseInterceptors(CsvFiles),
    ApiConsumes('multipart/form-data'),
    ApiBody({
      schema: {
        type: 'object',
        required: [
          'appId',
          'files',
          ...(confirm ? ['previewId', 'trackKeywords'] : []),
        ],
        properties: {
          appId: { type: 'string' },
          files: { type: 'array', items: { type: 'string', format: 'binary' } },
          ...(confirm
            ? {
                previewId: { type: 'string' as const },
                trackKeywords: { type: 'boolean' as const },
              }
            : {}),
        },
      },
    }),
  );
}

@ApiTags('apptweak')
@Controller(ROOT)
@UseFilters(AppTweakErrorFilter)
export class AppTweakController {
  constructor(
    private readonly connections: AppTweakConnectionService,
    private readonly budgets: BudgetStore,
    private readonly fetches: AppTweakFetchService,
    private readonly csv: CsvImportService,
    private readonly imports: AppTweakImportService,
    private readonly data: AppTweakSavedDataService,
    private readonly usages: AppTweakUsageService,
    private readonly queue: AppTweakQueue,
  ) {}

  @RouteFor('connection')
  connection(): Reply<'connection'> {
    return this.connections.state();
  }

  @RouteFor('connect')
  connect(
    @Body() body: ConnectDto,
    @CurrentUser() user: AccountUser,
  ): Reply<'connect'> {
    return this.connections.connect(body.apiToken, user.id);
  }

  @RouteFor('verify')
  verify(@CurrentUser() user: AccountUser): Reply<'verify'> {
    return this.connections.verify(user.id);
  }

  @RouteFor('disconnect')
  disconnect(@Query() query: DisconnectDto): Reply<'disconnect'> {
    return this.connections.disconnect(query.deleteData === true);
  }

  @RouteFor('balance')
  balance(): Reply<'balance'> {
    return this.connections.balance();
  }

  @RouteFor('budget')
  budget(): Reply<'budget'> {
    return this.budgets.read();
  }

  @RouteFor('updateBudget')
  async updateBudget(@Body() body: BudgetDto): Reply<'updateBudget'> {
    const { result, cancelledIds } = await this.budgets.update(body);
    await this.queue.remove(cancelledIds);
    return result;
  }

  @RouteFor('csvPreview')
  @ReadOnlyEndpoint()
  @RateLimitClass('read')
  @CsvForm()
  csvPreview(
    @Body() body: CsvPreviewDto,
    @UploadedFiles() files: CsvUpload[],
  ): Reply<'csvPreview'> {
    return this.csv.preview(body.appId, files);
  }

  @RouteFor('csvImport')
  @SpendsStoreCapacity()
  @CsvForm(true)
  csvImport(
    @Body() body: CsvImportDto,
    @UploadedFiles() files: CsvUpload[],
  ): Reply<'csvImport'> {
    return this.csv.import(body, files);
  }

  @RouteFor('importWorkspaces')
  importWorkspaces(
    @CurrentUser() user: AccountUser,
  ): Reply<'importWorkspaces'> {
    return this.imports.workspaces(user.id);
  }

  @RouteFor('importPreview')
  importPreview(
    @Body() body: ImportPreviewDto,
    @CurrentUser() user: AccountUser,
  ): Reply<'importPreview'> {
    return this.imports.preview(body.appTweakWorkspaceId, user.id);
  }

  @RouteFor('import')
  @SpendsStoreCapacity()
  @UseInterceptors(StoreDeadlineInterceptor)
  import(
    @Body() body: ImportDto,
    @CurrentUser() user: AccountUser,
  ): Reply<'import'> {
    return this.imports.import(body, user.id);
  }

  @RouteFor('estimate')
  estimate(
    @Body() body: EstimateDto,
    @CurrentUser() user: AccountUser,
  ): Reply<'estimate'> {
    const targets = body.targets.map((target) => {
      if (!target?.market || Array.isArray(target.market))
        throw new AppTweakError('INVALID_TARGET');
      return {
        appId: target.appId,
        keywords: target.keywords,
        market: marketOf(target.market),
      };
    });
    return this.fetches.estimate(
      {
        mode: body.mode,
        forceRefresh: body.forceRefresh,
        metrics: body.metrics,
        targets,
      },
      user.id,
    );
  }

  @RouteFor('fetch')
  fetch(
    @Body() body: FetchDto,
    @CurrentUser() user: AccountUser,
  ): Reply<'fetch'> {
    if (body.confirmCredits !== true || body.confirmedCredits === undefined)
      throw new AppTweakError('CONFIRMATION_REQUIRED');
    return this.fetches.execute(
      {
        estimateId: body.estimateId,
        confirmCredits: true,
        confirmedCredits: body.confirmedCredits,
        confirmForceRefresh:
          body.confirmForceRefresh === true ? true : undefined,
      },
      user.id,
    );
  }

  @RouteFor('refresh')
  refresh(@Param() params: RefreshParamDto): Reply<'refresh'> {
    return this.fetches.refresh(params.refreshId);
  }

  @RouteFor('recheck')
  recheck(
    @Param() params: RefreshParamDto,
    @CurrentUser() user: AccountUser,
  ): Reply<'recheck'> {
    return this.fetches.recheck(params.refreshId, user.id);
  }

  @RouteFor('usage')
  usage(@Query() query: UsageDto): Reply<'usage'> {
    return this.usages.list(query);
  }

  @RouteFor('savedData')
  savedData(@Query() query: SavedDataDto): Reply<'savedData'> {
    return this.data.read(query);
  }

  @RouteFor('adoptOverride')
  adoptOverride(
    @Body() body: AdoptDto,
    @CurrentUser() user: AccountUser,
  ): Reply<'adoptOverride'> {
    return this.data.adopt(body.snapshotId, user.id);
  }

  @RouteFor('restoreNative')
  restoreNative(@Param() params: OverrideParamDto): Reply<'restoreNative'> {
    return this.data.restore(params.overrideId);
  }
}
