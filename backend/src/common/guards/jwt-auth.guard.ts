import { CanActivate, ExecutionContext, Injectable } from '@nestjs/common';
import { ConfigService } from '@nestjs/config';
import { Reflector } from '@nestjs/core';
import { JwtService } from '@nestjs/jwt';
import { Request } from 'express';
import { ERROR_CODES } from '../constants/error-codes';
import { IS_PUBLIC_KEY } from '../decorators/public.decorator';
import { AppException } from '../exceptions/app.exception';
import { AccessTokenPayload, AuthenticatedUser } from '../types/authenticated-user';
import { RedisService } from '../../infra/redis/redis.service';
import { REVOKED_TOKEN_PREFIX } from '../constants/cache-keys';

/**
 * Verifies the RS256 access token and checks the Redis deny-list, so a revoked
 * session stops working immediately rather than after the 15-minute TTL.
 */
@Injectable()
export class JwtAuthGuard implements CanActivate {
  constructor(
    private readonly jwt: JwtService,
    private readonly reflector: Reflector,
    private readonly config: ConfigService,
    private readonly redis: RedisService,
  ) {}

  async canActivate(context: ExecutionContext): Promise<boolean> {
    const isPublic = this.reflector.getAllAndOverride<boolean>(IS_PUBLIC_KEY, [
      context.getHandler(),
      context.getClass(),
    ]);
    if (isPublic) return true;

    const request = context.switchToHttp().getRequest<Request>();
    const token = this.extractToken(request);
    if (!token) {
      throw AppException.unauthorized(ERROR_CODES.TOKEN_INVALID, 'Authentication required');
    }

    let payload: AccessTokenPayload;
    try {
      payload = await this.jwt.verifyAsync<AccessTokenPayload>(token, {
        publicKey: this.config.getOrThrow<string>('auth.jwtPublicKey'),
        algorithms: ['RS256'],
        issuer: this.config.getOrThrow<string>('auth.jwtIssuer'),
        audience: this.config.getOrThrow<string>('auth.jwtAudience'),
      });
    } catch (error) {
      const expired = error instanceof Error && error.name === 'TokenExpiredError';
      throw AppException.unauthorized(
        expired ? ERROR_CODES.TOKEN_EXPIRED : ERROR_CODES.TOKEN_INVALID,
        expired ? 'Your session expired' : 'Invalid authentication token',
      );
    }

    // Instant revocation: the session id is added to the deny-list on logout,
    // device revoke, password change and refresh-token reuse detection.
    const revoked = await this.redis.client.exists(`${REVOKED_TOKEN_PREFIX}${payload.sid}`);
    if (revoked) {
      throw AppException.unauthorized(
        ERROR_CODES.SESSION_REVOKED,
        'This session was signed out. Please sign in again.',
      );
    }

    const user: AuthenticatedUser = {
      id: payload.sub,
      email: payload.email,
      sessionId: payload.sid,
      deviceId: payload.did,
      plan: payload.plan,
      tokenId: payload.jti,
    };
    (request as Request & { user: AuthenticatedUser }).user = user;
    return true;
  }

  private extractToken(request: Request): string | null {
    const header = request.headers.authorization;
    if (!header) return null;
    const [scheme, value] = header.split(' ');
    return scheme?.toLowerCase() === 'bearer' && value ? value : null;
  }
}
