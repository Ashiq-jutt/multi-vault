import { Controller, Get, Param, ParseUUIDPipe, Post, Query } from '@nestjs/common';
import { ApiOperation, ApiTags } from '@nestjs/swagger';
import { Type } from 'class-transformer';
import { IsInt, IsOptional, Max, Min } from 'class-validator';
import { CurrentUser } from '../../common/decorators/current-user.decorator';
import { Ctx, RequestContext } from '../../common/decorators/device-context.decorator';
import { AuthenticatedUser } from '../../common/types/authenticated-user';
import { SessionsService } from './sessions.service';

class RecentQueryDto {
  @IsOptional()
  @Type(() => Number)
  @IsInt()
  @Min(1)
  @Max(100)
  limit = 20;
}

@ApiTags('sessions')
@Controller('sessions')
export class SessionsController {
  constructor(private readonly sessions: SessionsService) {}

  @Get()
  @ApiOperation({ summary: 'Active MultiVault sessions' })
  list(@CurrentUser() user: AuthenticatedUser) {
    return this.sessions.listActive(user.id, user.sessionId);
  }

  @Get('recent')
  @ApiOperation({ summary: 'Recent sign-in history including revoked sessions' })
  recent(@CurrentUser('id') userId: string, @Query() query: RecentQueryDto) {
    return this.sessions.listRecent(userId, query.limit);
  }

  @Post(':id/revoke')
  @ApiOperation({ summary: 'Revoke a single session' })
  revoke(
    @CurrentUser('id') userId: string,
    @Param('id', ParseUUIDPipe) id: string,
    @Ctx() ctx: RequestContext,
  ) {
    return this.sessions.revoke(userId, id, ctx);
  }
}
