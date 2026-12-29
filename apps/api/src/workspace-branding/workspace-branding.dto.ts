import { ApiProperty } from '@nestjs/swagger';
import { IsString, Length, ValidateIf } from 'class-validator';
import {
  WORKSPACE_BRAND_NAME_MAX,
  type WorkspaceBranding,
  type WorkspaceBrandingFields,
} from '@asobeast/shared';
import { Trimmed } from '../common/validation/trimmed.decorator';

export class WorkspaceBrandingInput implements WorkspaceBrandingFields {
  @ValidateIf((_object: unknown, value: unknown) => value !== undefined)
  @Trimmed()
  @IsString()
  @Length(1, WORKSPACE_BRAND_NAME_MAX)
  name?: string;
}

export class WorkspaceBrandingResponse implements WorkspaceBranding {
  @ApiProperty({
    type: String,
    nullable: true,
    description: 'Custom display name, or null for the product default',
  })
  name!: string | null;

  @ApiProperty({
    type: String,
    nullable: true,
    description: 'WebP data URL, or null for the product default',
  })
  logo!: string | null;
}
