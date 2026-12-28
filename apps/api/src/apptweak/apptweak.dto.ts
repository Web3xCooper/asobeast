import { Transform, Type } from 'class-transformer';
import {
  ArrayMaxSize,
  ArrayNotEmpty,
  ArrayUnique,
  IsArray,
  IsBoolean,
  IsIn,
  IsInt,
  IsISO8601,
  IsObject,
  IsString,
  Matches,
  Max,
  MaxLength,
  Min,
  ValidateIf,
  ValidateNested,
} from 'class-validator';
import {
  APPTWEAK_ENDPOINTS,
  APPTWEAK_FETCH_MODES,
  APPTWEAK_METRICS,
  type AppTweakBudgetUpdateRequest,
  type AppTweakConnectRequest,
  type AppTweakCredits,
  type AppTweakCsvRequest,
  type AppTweakCsvConfirmation,
  type AppTweakDisconnectQuery,
  type AppTweakEndpoint,
  type AppTweakFetchMode,
  type AppTweakImportRequest,
  type AppTweakMarket,
  type AppTweakMetric,
  type AppTweakSavedDataQuery,
  type AppTweakUsageQuery,
  type Store,
} from '@asobeast/shared';
import {
  CREDIT_PATTERN,
  DAY_PATTERN,
  WORKSPACE_ID_PATTERN,
} from './provider-shapes';

const ID = /^[A-Za-z0-9_-]{1,128}$/;
const COUNTRY = /^[a-zA-Z]{2}$/;
const LANGUAGE = /^[a-zA-Z]{2,3}(?:[-_][a-zA-Z]{2,4})?$/;
const DEVICES = ['iphone', 'ipad', 'android'] as const;
const MAX_TTL_SECONDS = 365 * 86_400;

const WhenProvided = () =>
  ValidateIf((_object: unknown, value: unknown) => value !== undefined);
const BooleanQuery = () =>
  Transform(({ value }: { value: unknown }) =>
    value === 'true' ? true : value === 'false' ? false : value,
  );
const IntegerQuery = () =>
  Transform(({ value }: { value: unknown }) =>
    typeof value === 'string' && /^\d+$/.test(value) ? Number(value) : value,
  );

export class ConnectDto implements AppTweakConnectRequest {
  @Matches(/^[!-~]{1,1024}$/)
  apiToken!: string;
}

export class DisconnectDto implements AppTweakDisconnectQuery {
  @WhenProvided()
  @BooleanQuery()
  @IsBoolean()
  deleteData?: boolean;
}

export class BudgetDto implements AppTweakBudgetUpdateRequest {
  @WhenProvided()
  @IsBoolean()
  paidCallsPaused?: boolean;
  @WhenProvided()
  @IsBoolean()
  volumeEnabled?: boolean;
  @WhenProvided()
  @IsBoolean()
  difficultyEnabled?: boolean;
  @WhenProvided()
  @IsBoolean()
  keywordRankingsEnabled?: boolean;
  @WhenProvided()
  @IsBoolean()
  keywordSuggestionsEnabled?: boolean;
  @WhenProvided()
  @Matches(CREDIT_PATTERN)
  perRequestCredits?: AppTweakCredits;
  @WhenProvided()
  @Matches(CREDIT_PATTERN)
  dailyCredits?: AppTweakCredits;
  @WhenProvided()
  @Matches(CREDIT_PATTERN)
  monthlyCredits?: AppTweakCredits;
  @ValidateIf(
    (_object: unknown, value: unknown) => value !== null && value !== undefined,
  )
  @Matches(CREDIT_PATTERN)
  minimumBalanceCredits?: AppTweakCredits | null;
  @WhenProvided()
  @IsInt()
  @Min(1)
  @Max(100)
  dailyWarningPercent?: number;
  @WhenProvided()
  @IsInt()
  @Min(0)
  @Max(MAX_TTL_SECONDS)
  keywordMetricsTtlSeconds?: number;
  @WhenProvided()
  @IsInt()
  @Min(0)
  @Max(MAX_TTL_SECONDS)
  keywordRankingsTtlSeconds?: number;
  @WhenProvided()
  @IsInt()
  @Min(0)
  @Max(MAX_TTL_SECONDS)
  keywordSuggestionsTtlSeconds?: number;
  @WhenProvided()
  @IsInt()
  @Min(0)
  @Max(MAX_TTL_SECONDS)
  emptyResultTtlSeconds?: number;
}

export class ImportPreviewDto {
  @Matches(WORKSPACE_ID_PATTERN)
  appTweakWorkspaceId!: string;
}

export class ImportDto
  extends ImportPreviewDto
  implements AppTweakImportRequest
{
  @Matches(ID)
  connectionId!: string;
  @IsArray()
  @ArrayNotEmpty()
  @ArrayMaxSize(500)
  @ArrayUnique()
  @Matches(/^[a-f0-9]{64}$/, { each: true })
  itemIds!: string[];
}

class MarketDto {
  @IsIn(['APP_STORE', 'GOOGLE_PLAY'])
  store!: Store;
  @Matches(COUNTRY)
  country!: string;
  @Matches(LANGUAGE)
  language!: string;
  @IsIn(DEVICES)
  device!: AppTweakMarket['device'];
}

class TargetDto {
  @Matches(ID)
  appId!: string;
  @IsObject()
  @ValidateNested()
  @Type(() => MarketDto)
  market!: MarketDto;
  @WhenProvided()
  @IsArray()
  @ArrayNotEmpty()
  @ArrayMaxSize(500)
  @IsString({ each: true })
  @MaxLength(256, { each: true })
  keywords?: string[];
}

export class EstimateDto {
  @WhenProvided()
  @IsIn(APPTWEAK_FETCH_MODES)
  mode?: AppTweakFetchMode;
  @IsArray()
  @ArrayNotEmpty()
  @ArrayMaxSize(50)
  @ValidateNested({ each: true })
  @Type(() => TargetDto)
  targets!: TargetDto[];
  @WhenProvided()
  @IsArray()
  @ArrayNotEmpty()
  @ArrayMaxSize(4)
  @ArrayUnique()
  @IsIn(APPTWEAK_METRICS, { each: true })
  metrics?: AppTweakMetric[];
  @WhenProvided()
  @IsBoolean()
  forceRefresh?: boolean;
}

export class FetchDto {
  @Matches(ID)
  estimateId!: string;
  @WhenProvided()
  @IsBoolean()
  confirmCredits?: boolean;
  @WhenProvided()
  @Matches(CREDIT_PATTERN)
  confirmedCredits?: AppTweakCredits;
  @WhenProvided()
  @IsBoolean()
  confirmForceRefresh?: boolean;
}

export class RefreshParamDto {
  @Matches(ID)
  refreshId!: string;
}

export class AdoptDto {
  @Matches(ID)
  snapshotId!: string;
}

export class OverrideParamDto {
  @Matches(ID)
  overrideId!: string;
}

class PageDto {
  @WhenProvided()
  @Matches(ID)
  cursor?: string;
  @WhenProvided()
  @IntegerQuery()
  @IsInt()
  @Min(1)
  @Max(200)
  limit?: number;
}

export class UsageDto extends PageDto implements AppTweakUsageQuery {
  @WhenProvided()
  @Matches(DAY_PATTERN)
  @IsISO8601({ strict: true })
  from?: string;
  @WhenProvided()
  @Matches(DAY_PATTERN)
  @IsISO8601({ strict: true })
  to?: string;
  @WhenProvided()
  @Matches(ID)
  appId?: string;
  @WhenProvided()
  @Matches(ID)
  actorUserId?: string;
  @WhenProvided()
  @IsIn(APPTWEAK_ENDPOINTS)
  endpoint?: AppTweakEndpoint;
  @WhenProvided()
  @BooleanQuery()
  @IsBoolean()
  cacheHit?: boolean;
  @WhenProvided()
  @Matches(CREDIT_PATTERN)
  estimatedMinCredits?: AppTweakCredits;
  @WhenProvided()
  @Matches(CREDIT_PATTERN)
  estimatedMaxCredits?: AppTweakCredits;
  @WhenProvided()
  @Matches(CREDIT_PATTERN)
  actualMinCredits?: AppTweakCredits;
  @WhenProvided()
  @Matches(CREDIT_PATTERN)
  actualMaxCredits?: AppTweakCredits;
}

export class SavedDataDto extends PageDto implements AppTweakSavedDataQuery {
  @Matches(ID)
  appId!: string;
  @WhenProvided()
  @Matches(COUNTRY)
  country?: string;
  @WhenProvided()
  @Matches(LANGUAGE)
  language?: string;
  @WhenProvided()
  @IsIn(DEVICES)
  device?: AppTweakMarket['device'];
  @WhenProvided()
  @IsString()
  @MaxLength(256)
  keyword?: string;
  @WhenProvided()
  @IsIn(APPTWEAK_METRICS)
  metric?: AppTweakMetric;
}

export class CsvPreviewDto implements AppTweakCsvRequest {
  @Matches(ID)
  appId!: string;
}

export class CsvImportDto
  extends CsvPreviewDto
  implements AppTweakCsvConfirmation
{
  @Matches(/^[a-f0-9]{64}$/)
  previewId!: string;

  @BooleanQuery()
  @IsBoolean()
  trackKeywords!: boolean;
}
