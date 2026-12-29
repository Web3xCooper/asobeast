import {
  Body,
  CanActivate,
  Controller,
  Delete,
  ExecutionContext,
  Get,
  Header,
  Injectable,
  Param,
  Post,
  UploadedFile,
  UseGuards,
} from '@nestjs/common';
import {
  ApiNotFoundResponse,
  ApiOkResponse,
  ApiOperation,
  ApiTags,
} from '@nestjs/swagger';
import {
  ADMIN_WORKSPACE_BRANDING_PATH,
  type WorkspaceBranding,
} from '@asobeast/shared';
import type { User } from '@prisma/client';
import { SUPPORT_NOT_FOUND } from '../auth/admin-access';
import type { AuthenticatedRequest } from '../auth/auth.types';
import { CurrentUser } from '../auth/decorators/current-user.decorator';
import { SessionOnly } from '../auth/decorators/session-only.decorator';
import { requirePlatformOperator } from '../auth/platform-operator';
import { CrossTenantAccess } from '../common/tenancy/cross-tenant-access';
import {
  WorkspaceBrandingInput,
  WorkspaceBrandingResponse,
} from '../workspace-branding/workspace-branding.dto';
import { WorkspaceBrandingService } from '../workspace-branding/workspace-branding.service';
import {
  BrandingUpload,
  type LogoUpload,
} from '../workspace-branding/workspace-branding-upload';
import { SupportWorkspaceParamDto } from './dto/support-workspace-param.dto';
import { SupportAudit } from './support-audit.service';

@Injectable()
export class SupportBrandingGuard implements CanActivate {
  canActivate(context: ExecutionContext): boolean {
    const { user } = context.switchToHttp().getRequest<AuthenticatedRequest>();
    requirePlatformOperator(
      user ?? { role: '', workspaceId: '' },
      SUPPORT_NOT_FOUND,
    );
    return true;
  }
}

@ApiTags('admin')
@ApiOkResponse({ type: WorkspaceBrandingResponse })
@ApiNotFoundResponse({ description: 'Workspace or operator access not found' })
@SessionOnly()
@UseGuards(SupportBrandingGuard)
@Controller(ADMIN_WORKSPACE_BRANDING_PATH)
export class SupportBrandingController {
  constructor(
    private readonly branding: WorkspaceBrandingService,
    private readonly crossTenant: CrossTenantAccess,
    private readonly audit: SupportAudit,
  ) {}

  @Get()
  @Header('Cache-Control', 'private, no-store')
  @ApiOperation({ summary: 'Read workspace branding as the platform operator' })
  read(
    @Param() { workspaceId }: SupportWorkspaceParamDto,
  ): Promise<WorkspaceBranding> {
    return this.inWorkspace(() => this.branding.read(workspaceId));
  }

  @Post()
  @BrandingUpload()
  @ApiOperation({
    summary: 'Update a workspace display name or logo as the platform operator',
  })
  save(
    @CurrentUser() actor: User,
    @Param() { workspaceId }: SupportWorkspaceParamDto,
    @Body() body: WorkspaceBrandingInput,
    @UploadedFile() file?: LogoUpload,
  ): Promise<WorkspaceBranding> {
    return this.change(actor, workspaceId, () =>
      this.branding.save(workspaceId, body, file),
    );
  }

  @Delete()
  @ApiOperation({
    summary: 'Restore workspace branding defaults as the platform operator',
  })
  reset(
    @CurrentUser() actor: User,
    @Param() { workspaceId }: SupportWorkspaceParamDto,
  ): Promise<WorkspaceBranding> {
    return this.change(actor, workspaceId, () =>
      this.branding.reset(workspaceId),
    );
  }

  private inWorkspace(work: () => Promise<WorkspaceBranding>) {
    return this.crossTenant.becauseThisWorkIsNotOwnedByOneWorkspace(
      'platform operator manages workspace branding',
      work,
    );
  }

  private change(
    actor: User,
    workspaceId: string,
    work: () => Promise<WorkspaceBranding>,
  ) {
    return this.audit.attempt({
      actor,
      workspaceId,
      action: 'edit-branding',
      reason: null,
      work: () => this.inWorkspace(work),
    });
  }
}
