import { Body, Controller, Get, Param, ParseUUIDPipe, Patch, Post } from '@nestjs/common';
import { ApiOperation, ApiTags } from '@nestjs/swagger';
import { CurrentUser } from '../../common/decorators/current-user.decorator';
import { Ctx, RequestContext } from '../../common/decorators/device-context.decorator';
import { AuthenticatedUser } from '../../common/types/authenticated-user';
import { DevicesService } from './devices.service';
import { RegisterPushTokenDto, UpdateDeviceDto } from './dto/device.dto';

@ApiTags('devices')
@Controller('devices')
export class DevicesController {
  constructor(private readonly devices: DevicesService) {}

  @Get()
  @ApiOperation({ summary: 'Devices signed in to this MultiVault account' })
  list(@CurrentUser() user: AuthenticatedUser) {
    return this.devices.list(user.id, user.deviceId);
  }

  @Patch(':id')
  @ApiOperation({ summary: 'Rename a device or mark it trusted' })
  update(
    @CurrentUser('id') userId: string,
    @Param('id', ParseUUIDPipe) id: string,
    @Body() dto: UpdateDeviceDto,
  ) {
    return this.devices.update(userId, id, dto);
  }

  @Post(':id/revoke')
  @ApiOperation({ summary: 'Sign a device out and revoke all of its sessions' })
  revoke(
    @CurrentUser() user: AuthenticatedUser,
    @Param('id', ParseUUIDPipe) id: string,
    @Ctx() ctx: RequestContext,
  ) {
    return this.devices.revoke(user.id, id, user.deviceId, ctx);
  }

  @Post('revoke-others')
  @ApiOperation({ summary: 'Sign out every device except this one' })
  revokeOthers(@CurrentUser() user: AuthenticatedUser, @Ctx() ctx: RequestContext) {
    return this.devices.revokeOthers(user.id, user.deviceId, ctx);
  }

  @Post('push-token')
  @ApiOperation({ summary: 'Register or refresh this device push token' })
  registerPushToken(@CurrentUser() user: AuthenticatedUser, @Body() dto: RegisterPushTokenDto) {
    return this.devices.registerPushToken(user.id, user.deviceId, dto.token, dto.provider);
  }
}
