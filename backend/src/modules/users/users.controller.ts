import { Body, Controller, Delete, Get, Patch, Post } from '@nestjs/common';
import { ApiOperation, ApiTags } from '@nestjs/swagger';
import { CurrentUser } from '../../common/decorators/current-user.decorator';
import { Ctx, RequestContext } from '../../common/decorators/device-context.decorator';
import { RateLimit } from '../../common/decorators/rate-limit.decorator';
import { UsersService } from './users.service';
import { DeleteAccountDto, UpdatePreferencesDto, UpdateProfileDto } from './dto/user.dto';

@ApiTags('users')
@Controller('users')
export class UsersController {
  constructor(private readonly users: UsersService) {}

  @Get('me')
  getProfile(@CurrentUser('id') userId: string) {
    return this.users.getProfile(userId);
  }

  @Patch('me')
  updateProfile(@CurrentUser('id') userId: string, @Body() dto: UpdateProfileDto) {
    return this.users.updateProfile(userId, dto);
  }

  @Get('me/preferences')
  getPreferences(@CurrentUser('id') userId: string) {
    return this.users.getPreferences(userId);
  }

  @Patch('me/preferences')
  updatePreferences(
    @CurrentUser('id') userId: string,
    @Body() dto: UpdatePreferencesDto,
    @Ctx() ctx: RequestContext,
  ) {
    return this.users.updatePreferences(userId, dto, ctx);
  }

  @Get('me/security-score')
  @ApiOperation({ summary: 'Security score with specific, actionable recommendations' })
  securityScore(@CurrentUser('id') userId: string) {
    return this.users.securityScore(userId);
  }

  @Post('me/export')
  @RateLimit({ limit: 2, windowSeconds: 86_400, by: 'user' })
  @ApiOperation({ summary: 'Export everything MultiVault holds about this account' })
  exportData(@CurrentUser('id') userId: string) {
    return this.users.exportData(userId);
  }

  @Delete('me')
  @RateLimit({ limit: 3, windowSeconds: 3600, by: 'user' })
  @ApiOperation({ summary: 'Schedule account deletion after a 30-day grace period' })
  requestDeletion(
    @CurrentUser('id') userId: string,
    @Body() dto: DeleteAccountDto,
    @Ctx() ctx: RequestContext,
  ) {
    return this.users.requestDeletion(userId, dto, ctx);
  }

  @Post('me/cancel-deletion')
  cancelDeletion(@CurrentUser('id') userId: string, @Ctx() ctx: RequestContext) {
    return this.users.cancelDeletion(userId, ctx);
  }
}
