import { Module } from '@nestjs/common';
import { DevicesModule } from '../devices/devices.module';
import { SpacesModule } from '../spaces/spaces.module';
import { AuthController } from './auth.controller';
import { AuthService } from './auth.service';
import { MfaService } from './mfa.service';

@Module({
  imports: [DevicesModule, SpacesModule],
  controllers: [AuthController],
  providers: [AuthService, MfaService],
  exports: [MfaService],
})
export class AuthModule {}
