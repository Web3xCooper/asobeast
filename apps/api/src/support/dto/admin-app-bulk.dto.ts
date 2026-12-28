import {
  ADMIN_APP_BULK_LIMIT,
  ADMIN_APP_NAME_MAX,
  REVIEW_REPLY_GUIDELINES_MAX,
  type AdminAppBulkDeleteRequest,
  type AdminAppBulkDeleteResult,
  type AdminAppBulkEditRequest,
  type AdminAppBulkEditResult,
  type AdminAppChanges,
  type AdminAppFailure,
} from '@asobeast/shared';
import { ApiProperty, ApiPropertyOptional } from '@nestjs/swagger';
import { Type } from 'class-transformer';
import {
  ArrayMaxSize,
  ArrayNotEmpty,
  IsArray,
  IsObject,
  IsString,
  Length,
  Matches,
  MaxLength,
  ValidateIf,
  ValidateNested,
} from 'class-validator';
import { Trimmed } from '../../common/validation/trimmed.decorator';
import { SupportActionDto } from './support-action.dto';

export class AdminAppBulkDeleteDto
  extends SupportActionDto
  implements AdminAppBulkDeleteRequest
{
  @ApiProperty({ type: [String], minItems: 1, maxItems: ADMIN_APP_BULK_LIMIT })
  @IsArray()
  @ArrayNotEmpty()
  @ArrayMaxSize(ADMIN_APP_BULK_LIMIT)
  @IsString({ each: true })
  @Matches(/^[\w-]{1,100}$/, { each: true })
  appIds!: string[];
}

class AdminAppChangesDto implements AdminAppChanges {
  @ApiPropertyOptional({ minLength: 1, maxLength: ADMIN_APP_NAME_MAX })
  @ValidateIf(
    (changes: AdminAppChanges) =>
      changes.name !== undefined || changes.replyGuidelines === undefined,
  )
  @Trimmed()
  @IsString()
  @Length(1, ADMIN_APP_NAME_MAX)
  name?: string;

  @ApiPropertyOptional({
    maxLength: REVIEW_REPLY_GUIDELINES_MAX,
    description: 'An empty string clears the guidelines.',
  })
  @ValidateIf(
    (changes: AdminAppChanges) => changes.replyGuidelines !== undefined,
  )
  @Trimmed()
  @IsString()
  @MaxLength(REVIEW_REPLY_GUIDELINES_MAX)
  replyGuidelines?: string;
}

export class AdminAppBulkEditDto
  extends AdminAppBulkDeleteDto
  implements AdminAppBulkEditRequest
{
  @ApiProperty({
    type: AdminAppChangesDto,
    description: 'Supply at least one field. Omitted fields stay unchanged.',
  })
  @IsObject()
  @ValidateNested()
  @Type(() => AdminAppChangesDto)
  changes!: AdminAppChangesDto;
}

class AdminAppFailureDto implements AdminAppFailure {
  @ApiProperty()
  id!: string;

  @ApiProperty({ enum: ['not_found', 'operation_failed'] })
  reason!: AdminAppFailure['reason'];
}

class AdminAppBulkResultDto {
  @ApiProperty({ type: [String], description: 'IDs of apps that succeeded.' })
  succeeded!: string[];

  @ApiProperty({ type: [AdminAppFailureDto] })
  failed!: AdminAppFailureDto[];
}

export class AdminAppBulkEditResultDto
  extends AdminAppBulkResultDto
  implements AdminAppBulkEditResult
{
  @ApiProperty()
  updatedCount!: number;
}

export class AdminAppBulkDeleteResultDto
  extends AdminAppBulkResultDto
  implements AdminAppBulkDeleteResult
{
  @ApiProperty()
  deletedCount!: number;
}
