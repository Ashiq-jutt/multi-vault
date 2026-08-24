import { Body, Controller, Get, Param, ParseUUIDPipe, Post } from '@nestjs/common';
import { ApiOperation, ApiTags } from '@nestjs/swagger';
import { CurrentUser } from '../../common/decorators/current-user.decorator';
import { Ctx, RequestContext } from '../../common/decorators/device-context.decorator';
import { RateLimit } from '../../common/decorators/rate-limit.decorator';
import { SharingService } from './sharing.service';
import { CreateShareDto, RedeemShareDto } from './dto/share.dto';

@ApiTags('sharing')
@Controller('shares')
export class SharingController {
  constructor(private readonly sharing: SharingService) {}

  @Post()
  @RateLimit({ limit: 20, windowSeconds: 3600, by: 'user' })
  @ApiOperation({
    summary: 'Share an instance with time-boxed, revocable access',
    description: 'Shares configuration and access. Never a third-party password.',
  })
  create(
    @CurrentUser('id') userId: string,
    @Body() dto: CreateShareDto,
    @Ctx() ctx: RequestContext,
  ) {
    return this.sharing.create(userId, dto, ctx);
  }

  @Get('sent')
  listSent(@CurrentUser('id') userId: string) {
    return this.sharing.listSent(userId);
  }

  @Get('received')
  listReceived(@CurrentUser('id') userId: string) {
    return this.sharing.listReceived(userId);
  }

  @Post('redeem')
  @RateLimit({ limit: 10, windowSeconds: 3600, by: 'user' })
  @ApiOperation({ summary: 'Redeem an invite token' })
  redeem(
    @CurrentUser('id') userId: string,
    @Body() dto: RedeemShareDto,
    @Ctx() ctx: RequestContext,
  ) {
    return this.sharing.redeem(userId, dto.inviteToken, ctx);
  }

  @Post(':id/revoke')
  @ApiOperation({ summary: 'Revoke a share immediately' })
  revoke(
    @CurrentUser('id') userId: string,
    @Param('id', ParseUUIDPipe) id: string,
    @Ctx() ctx: RequestContext,
  ) {
    return this.sharing.revoke(userId, id, ctx);
  }

  @Get(':id/access-log')
  @ApiOperation({ summary: 'Who used this share, and when' })
  accessLog(@CurrentUser('id') userId: string, @Param('id', ParseUUIDPipe) id: string) {
    return this.sharing.accessLog(userId, id);
  }
}
