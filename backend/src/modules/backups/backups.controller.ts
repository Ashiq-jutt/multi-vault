import { Body, Controller, Delete, Get, Param, ParseUUIDPipe, Post } from '@nestjs/common';
import { ApiOperation, ApiTags } from '@nestjs/swagger';
import { CurrentUser } from '../../common/decorators/current-user.decorator';
import { Ctx, RequestContext } from '../../common/decorators/device-context.decorator';
import { RateLimit } from '../../common/decorators/rate-limit.decorator';
import { AuthenticatedUser } from '../../common/types/authenticated-user';
import { BackupsService } from './backups.service';
import { CreateBackupDto, RestoreBackupDto } from './dto/backup.dto';

@ApiTags('backups')
@Controller('backups')
export class BackupsController {
  constructor(private readonly backups: BackupsService) {}

  @Get()
  @ApiOperation({ summary: 'Backup history and status' })
  list(@CurrentUser('id') userId: string) {
    return this.backups.list(userId);
  }

  @Get('settings')
  getSettings(@CurrentUser('id') userId: string) {
    return this.backups.getSettings(userId);
  }

  @Post()
  @RateLimit({ limit: 10, windowSeconds: 3600, by: 'user' })
  @ApiOperation({
    summary: 'Upload an encrypted backup',
    description: 'The payload is ciphertext created on the device; the server never decrypts it.',
  })
  create(
    @CurrentUser() user: AuthenticatedUser,
    @Body() dto: CreateBackupDto,
    @Ctx() ctx: RequestContext,
  ) {
    return this.backups.create(user.id, dto, user.deviceId, ctx);
  }

  @Post(':id/restore')
  @RateLimit({ limit: 5, windowSeconds: 3600, by: 'user' })
  @ApiOperation({ summary: 'Fetch a verified backup payload for on-device restore' })
  restore(
    @CurrentUser('id') userId: string,
    @Param('id', ParseUUIDPipe) id: string,
    @Body() dto: RestoreBackupDto,
    @Ctx() ctx: RequestContext,
  ) {
    return this.backups.prepareRestore(userId, id, dto, ctx);
  }

  @Delete(':id')
  remove(
    @CurrentUser('id') userId: string,
    @Param('id', ParseUUIDPipe) id: string,
    @Ctx() ctx: RequestContext,
  ) {
    return this.backups.remove(userId, id, ctx);
  }
}
