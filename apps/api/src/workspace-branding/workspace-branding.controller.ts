import {
  Body,
  CanActivate,
  Controller,
  Delete,
  ExecutionContext,
  ForbiddenException,
  Get,
  Header,
  Injectable,
  Post,
  UploadedFile,
  UseGuards,
} from '@nestjs/common';
import {
  ApiForbiddenResponse,
  ApiOkResponse,
  ApiOperation,
  ApiTags,
} from '@nestjs/swagger';
import {
  canEditWorkspaceBranding,
  WORKSPACE_BRANDING_PATH,
} from '@asobeast/shared';
import type { AccountUser, AuthenticatedRequest } from '../auth/auth.types';
import { AllowUnentitled } from '../auth/decorators/allow-unentitled.decorator';
import { CurrentUser } from '../auth/decorators/current-user.decorator';
import { SessionOnly } from '../auth/decorators/session-only.decorator';
import {
  WorkspaceBrandingInput,
  WorkspaceBrandingResponse,
} from './workspace-branding.dto';
import { WorkspaceBrandingService } from './workspace-branding.service';
import { BrandingUpload, type LogoUpload } from './workspace-branding-upload';

@Injectable()
export class WorkspaceBrandingEditorGuard implements CanActivate {
  canActivate(context: ExecutionContext): boolean {
    const { user } = context.switchToHttp().getRequest<AuthenticatedRequest>();
    if (!canEditWorkspaceBranding(user?.role)) {
      throw new ForbiddenException(
        'Only workspace owners and administrators can edit branding',
      );
    }
    return true;
  }
}

@ApiTags('auth')
@ApiOkResponse({ type: WorkspaceBrandingResponse })
@SessionOnly()
@AllowUnentitled()
@Controller(WORKSPACE_BRANDING_PATH)
export class WorkspaceBrandingController {
  constructor(private readonly branding: WorkspaceBrandingService) {}

  @Get()
  @Header('Cache-Control', 'private, no-store')
  @ApiOperation({ summary: 'Read branding for the signed-in workspace' })
  read(@CurrentUser() user: AccountUser): Promise<WorkspaceBrandingResponse> {
    return this.branding.read(user.workspaceId);
  }

  @Post()
  @UseGuards(WorkspaceBrandingEditorGuard)
  @BrandingUpload()
  @ApiForbiddenResponse({
    description: 'Workspace owner or administrator required',
  })
  @ApiOperation({
    summary: 'Update the signed-in workspace display name or logo',
  })
  save(
    @CurrentUser() user: AccountUser,
    @Body() body: WorkspaceBrandingInput,
    @UploadedFile() file?: LogoUpload,
  ): Promise<WorkspaceBrandingResponse> {
    return this.branding.save(user.workspaceId, body, file);
  }

  @Delete()
  @UseGuards(WorkspaceBrandingEditorGuard)
  @ApiForbiddenResponse({
    description: 'Workspace owner or administrator required',
  })
  @ApiOperation({
    summary: 'Restore the signed-in workspace branding defaults',
  })
  reset(@CurrentUser() user: AccountUser): Promise<WorkspaceBrandingResponse> {
    return this.branding.reset(user.workspaceId);
  }
}
