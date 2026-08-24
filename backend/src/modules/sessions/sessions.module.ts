import { Global, Module } from '@nestjs/common';
import { JwtModule } from '@nestjs/jwt';
import { SessionsController } from './sessions.controller';
import { SessionsService } from './sessions.service';
import { TokenService } from './token.service';

/**
 * Owns token issuance/rotation as well as session read/revoke, so that both
 * `auth` and `devices` can depend on it without a circular import.
 */
@Global()
@Module({
  imports: [JwtModule.register({})],
  controllers: [SessionsController],
  providers: [TokenService, SessionsService],
  exports: [TokenService, SessionsService],
})
export class SessionsModule {}
