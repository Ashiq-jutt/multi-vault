import { Body, Controller, Get, Param, ParseUUIDPipe, Post, Query } from '@nestjs/common';
import { ApiOperation, ApiTags } from '@nestjs/swagger';
import { CurrentUser } from '../../common/decorators/current-user.decorator';
import { RateLimit } from '../../common/decorators/rate-limit.decorator';
import { AuthenticatedUser } from '../../common/types/authenticated-user';
import { SyncService } from './sync.service';
import { SyncPullQueryDto, SyncPushDto, UploadSessionBlobDto } from './dto/sync.dto';

@ApiTags('sync')
@Controller('sync')
export class SyncController {
  constructor(private readonly sync: SyncService) {}

  @Get('pull')
  @RateLimit({ limit: 60, windowSeconds: 60, by: 'user' })
  @ApiOperation({ summary: 'Delta pull of metadata changed since a cursor' })
  pull(@CurrentUser() user: AuthenticatedUser, @Query() query: SyncPullQueryDto) {
    return this.sync.pull(user.id, user.deviceId, query.since);
  }

  @Post('push')
  @RateLimit({ limit: 60, windowSeconds: 60, by: 'user' })
  @ApiOperation({ summary: 'Push local mutations; returns any conflicts resolved' })
  push(@CurrentUser() user: AuthenticatedUser, @Body() dto: SyncPushDto) {
    return this.sync.push(user.id, user.deviceId, dto.mutations);
  }

  @Get('status')
  status(@CurrentUser() user: AuthenticatedUser) {
    return this.sync.status(user.id, user.deviceId);
  }

  @Post('session-blob')
  @RateLimit({ limit: 60, windowSeconds: 300, by: 'user' })
  @ApiOperation({
    summary: 'Upload an end-to-end encrypted session blob',
    description:
      'The server stores ciphertext only. It holds no key and cannot decrypt this data.',
  })
  uploadSessionBlob(@CurrentUser('id') userId: string, @Body() dto: UploadSessionBlobDto) {
    return this.sync.uploadSessionBlob(userId, dto);
  }

  @Get('session-blob/:instanceId')
  @ApiOperation({ summary: 'Fetch the encrypted session blob for an instance' })
  getSessionBlob(
    @CurrentUser('id') userId: string,
    @Param('instanceId', ParseUUIDPipe) instanceId: string,
  ) {
    return this.sync.getSessionBlob(userId, instanceId);
  }
}
