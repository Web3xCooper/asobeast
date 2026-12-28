import {
  REPORT_AGGREGATIONS,
  REPORT_CHARTS,
  REPORT_DAYS,
  REPORT_DIMENSIONS,
  REPORT_METRICS,
  REPORT_TEMPLATES,
  REPORT_WIDGET_LIMIT,
  STORES,
  type DashboardInput,
  type DashboardLayoutInput,
  type DashboardTemplate,
  type ReportAggregation,
  type ReportChart,
  type ReportConfig,
  type ReportDimension,
  type ReportInput,
  type ReportMetric,
  type ReportingFilters,
  type ReportingQueryInput,
  type ReportingRange,
  type Store,
  type WidgetInput,
  type WidgetLayout,
} from '@asobeast/shared';
import { Transform, Type } from 'class-transformer';
import {
  ArrayMaxSize,
  ArrayMinSize,
  ArrayUnique,
  IsArray,
  IsBoolean,
  IsDefined,
  IsIn,
  IsInt,
  IsNotEmpty,
  IsObject,
  IsString,
  Matches,
  Max,
  MaxLength,
  Min,
  ValidateIf,
  ValidateNested,
} from 'class-validator';
import { ApiProperty, ApiPropertyOptional, PartialType } from '@nestjs/swagger';

const Optional = () => ValidateIf((_, value: unknown) => value !== undefined);
const Id = () => Matches(/^[A-Za-z0-9_-]{1,80}$/);
const Trim = () =>
  Transform(({ value }: { value: unknown }) =>
    typeof value === 'string' ? value.trim() : value,
  );
const DAY = /^\d{4}-\d{2}-\d{2}$/;

export class ReportingIdDto {
  @Id()
  id!: string;
}

class RangeDto {
  @ApiPropertyOptional({ enum: [...REPORT_DAYS] })
  @Optional()
  @IsIn(REPORT_DAYS)
  days?: (typeof REPORT_DAYS)[number];

  @ApiPropertyOptional({ type: String, format: 'date' })
  @Optional()
  @Matches(DAY)
  from?: string;

  @ApiPropertyOptional({ type: String, format: 'date' })
  @Optional()
  @Matches(DAY)
  to?: string;
}

export class FiltersDto implements ReportingFilters {
  @ApiPropertyOptional()
  @Optional()
  @Id()
  appId?: string;

  @ApiPropertyOptional({ enum: [...STORES] })
  @Optional()
  @IsIn(STORES)
  store?: Store;

  @ApiPropertyOptional()
  @Optional()
  @Matches(/^[a-z]{2}$/)
  country?: string;

  @ApiPropertyOptional({ type: RangeDto })
  @Optional()
  @IsObject()
  @ValidateNested()
  @Type(() => RangeDto)
  dateRange?: ReportingRange;
}

class ConfigDto implements ReportConfig {
  @ApiProperty({ enum: Object.keys(REPORT_METRICS), isArray: true })
  @IsArray()
  @ArrayMinSize(1)
  @ArrayMaxSize(6)
  @ArrayUnique()
  @IsIn(Object.keys(REPORT_METRICS), { each: true })
  metrics!: ReportMetric[];

  @ApiProperty({ enum: [...REPORT_AGGREGATIONS] })
  @IsIn(REPORT_AGGREGATIONS)
  aggregation!: ReportAggregation;

  @ApiProperty({ enum: [...REPORT_DIMENSIONS], isArray: true })
  @IsArray()
  @ArrayMaxSize(3)
  @ArrayUnique()
  @IsIn(REPORT_DIMENSIONS, { each: true })
  dimensions!: ReportDimension[];

  @ApiProperty({ type: FiltersDto })
  @IsDefined()
  @IsObject()
  @ValidateNested()
  @Type(() => FiltersDto)
  filters!: FiltersDto;
}

class NamedDto {
  @ApiProperty({ maxLength: 120 })
  @Trim()
  @IsString()
  @IsNotEmpty()
  @MaxLength(120)
  name!: string;

  @ApiPropertyOptional({ maxLength: 600 })
  @Optional()
  @Trim()
  @IsString()
  @MaxLength(600)
  description?: string;
}

export class ReportDto extends NamedDto implements ReportInput {
  @ApiProperty({ enum: [...REPORT_CHARTS] })
  @IsIn(REPORT_CHARTS)
  chartType!: ReportChart;

  @ApiProperty({ type: ConfigDto })
  @IsDefined()
  @IsObject()
  @ValidateNested()
  @Type(() => ConfigDto)
  config!: ConfigDto;
}

export class DashboardDto extends NamedDto implements DashboardInput {
  @ApiPropertyOptional({ type: FiltersDto })
  @Optional()
  @IsObject()
  @ValidateNested()
  @Type(() => FiltersDto)
  globalFilters?: FiltersDto;

  @ApiPropertyOptional({ type: Boolean })
  @Optional()
  @IsBoolean()
  isDefault?: boolean;
}

export class UpdateDashboardDto extends PartialType(DashboardDto, {
  skipNullProperties: false,
}) {}

export class CreateDashboardDto extends DashboardDto {
  @ApiPropertyOptional({ enum: [...REPORT_TEMPLATES] })
  @Optional()
  @IsIn(REPORT_TEMPLATES)
  template?: DashboardTemplate;
}

export class DuplicateDto {
  @ApiPropertyOptional({ maxLength: 120 })
  @Optional()
  @Trim()
  @IsString()
  @IsNotEmpty()
  @MaxLength(120)
  name?: string;
}

class LayoutDto implements WidgetLayout {
  @ApiProperty({ minimum: 0, maximum: 11 })
  @IsInt()
  @Min(0)
  @Max(11)
  x!: number;

  @ApiProperty({ minimum: 0, maximum: 1200 })
  @IsInt()
  @Min(0)
  @Max(1200)
  y!: number;

  @ApiProperty({ minimum: 1, maximum: 12 })
  @IsInt()
  @Min(1)
  @Max(12)
  w!: number;

  @ApiProperty({ minimum: 1, maximum: 24 })
  @IsInt()
  @Min(1)
  @Max(24)
  h!: number;

  @ApiProperty({ minimum: 1, maximum: 12 })
  @IsInt()
  @Min(1)
  @Max(12)
  minW!: number;

  @ApiProperty({ minimum: 1, maximum: 24 })
  @IsInt()
  @Min(1)
  @Max(24)
  minH!: number;
}

class WidgetDto implements WidgetInput {
  @ApiPropertyOptional()
  @Optional()
  @Id()
  id?: string;

  @ApiPropertyOptional()
  @Optional()
  @Id()
  reportId?: string;

  @ApiPropertyOptional({ maxLength: 120 })
  @Optional()
  @Trim()
  @IsString()
  @MaxLength(120)
  titleOverride?: string;

  @ApiPropertyOptional({ maxLength: 5000 })
  @Optional()
  @IsString()
  @MaxLength(5000)
  noteContent?: string;

  @ApiProperty({ type: LayoutDto })
  @IsDefined()
  @IsObject()
  @ValidateNested()
  @Type(() => LayoutDto)
  layout!: LayoutDto;
}

export class SaveLayoutDto implements DashboardLayoutInput {
  @ApiProperty()
  @IsInt()
  @Min(0)
  @Max(2147483647)
  version!: number;

  @ApiProperty({ type: [WidgetDto], maxItems: REPORT_WIDGET_LIMIT })
  @IsArray()
  @ArrayMaxSize(REPORT_WIDGET_LIMIT)
  @IsObject({ each: true })
  @ValidateNested({ each: true })
  @Type(() => WidgetDto)
  widgets!: WidgetDto[];
}

export class ReportingQueryDto implements ReportingQueryInput {
  @ApiPropertyOptional()
  @Optional()
  @Id()
  reportId?: string;

  @ApiPropertyOptional()
  @Optional()
  @Id()
  dashboardId?: string;

  @ApiPropertyOptional({ type: ConfigDto })
  @Optional()
  @IsObject()
  @ValidateNested()
  @Type(() => ConfigDto)
  config?: ConfigDto;

  @ApiPropertyOptional({ type: FiltersDto })
  @Optional()
  @IsObject()
  @ValidateNested()
  @Type(() => FiltersDto)
  filters?: FiltersDto;
}
