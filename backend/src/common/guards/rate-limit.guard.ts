import { CanActivate, ExecutionContext, HttpStatus, Injectable } from '@nestjs/common';
import { Reflector } from '@nestjs/core';
import { Request, Response } from 'express';
import { ERROR_CODES } from '../constants/error-codes';
import { RATE_LIMIT_PREFIX } from '../constants/cache-keys';
import { RATE_LIMIT_KEY, RateLimitOptions } from '../decorators/rate-limit.decorator';
import { AppException } from '../exceptions/app.exception';
import { AuthenticatedUser } from '../types/authenticated-user';
import { RedisService } from '../../infra/redis/redis.service';

/**
 * Distributed sliding-window rate limiter. Applied per-route via @RateLimit().
 * Counters live in Redis, so limits hold across every API task rather than
 * per-process (which an attacker could sidestep by hitting a different instance).
 */
@Injectable()
export class RateLimitGuard implements CanActivate {
  constructor(
    private readonly reflector: Reflector,
    private readonly redis: RedisService,
  ) {}

  async canActivate(context: ExecutionContext): Promise<boolean> {
    const options = this.reflector.getAllAndOverride<RateLimitOptions>(RATE_LIMIT_KEY, [
      context.getHandler(),
      context.getClass(),
    ]);
    if (!options) return true;

    const request = context.switchToHttp().getRequest<Request>();
    const response = context.switchToHttp().getResponse<Response>();
    const bucket = this.resolveBucket(request, options.by ?? 'ip');
    const route = `${request.method}:${request.route?.path ?? request.path}`;
    const key = `${RATE_LIMIT_PREFIX}${route}:${bucket}`;

    const count = await this.redis.incrementWindow(key, options.windowSeconds);
    const remaining = Math.max(0, options.limit - count);
    const resetIn = await this.redis.ttl(key);

    response.setHeader('X-RateLimit-Limit', options.limit);
    response.setHeader('X-RateLimit-Remaining', remaining);
    response.setHeader('X-RateLimit-Reset', Math.max(resetIn, 0));

    if (count > options.limit) {
      response.setHeader('Retry-After', Math.max(resetIn, 1));
      throw new AppException(
        ERROR_CODES.RATE_LIMITED,
        'Too many requests. Please slow down and try again shortly.',
        HttpStatus.TOO_MANY_REQUESTS,
        { retryAfterSeconds: Math.max(resetIn, 1) },
      );
    }

    return true;
  }

  private resolveBucket(request: Request, by: 'ip' | 'user' | 'email'): string {
    if (by === 'user') {
      const user = (request as Request & { user?: AuthenticatedUser }).user;
      if (user?.id) return `u:${user.id}`;
    }
    if (by === 'email') {
      const email = (request.body as { email?: string } | undefined)?.email;
      if (email) return `e:${email.toLowerCase()}`;
    }
    const forwarded = request.headers['x-forwarded-for'];
    const ip =
      (typeof forwarded === 'string' ? forwarded.split(',')[0]?.trim() : undefined) ??
      request.ip ??
      'unknown';
    return `ip:${ip}`;
  }
}
