import { ExecutionContext, createParamDecorator } from '@nestjs/common';
import { Request } from 'express';

export type RequestContext = {
  ip: string;
  userAgent: string;
  deviceInstallationId?: string;
  appVersion?: string;
  platform?: string;
  requestId: string;
};

/** Extracts the client fingerprint used for session records and audit logs. */
export const Ctx = createParamDecorator((_: unknown, ctx: ExecutionContext): RequestContext => {
  const request = ctx.switchToHttp().getRequest<Request>();
  const forwarded = request.headers['x-forwarded-for'];
  const ip =
    (typeof forwarded === 'string' ? forwarded.split(',')[0]?.trim() : undefined) ??
    request.ip ??
    request.socket.remoteAddress ??
    '0.0.0.0';

  return {
    ip,
    userAgent: (request.headers['user-agent'] as string)?.slice(0, 400) ?? 'unknown',
    deviceInstallationId: request.headers['x-device-id'] as string | undefined,
    appVersion: request.headers['x-app-version'] as string | undefined,
    platform: request.headers['x-platform'] as string | undefined,
    requestId: (request.headers['x-request-id'] as string) ?? 'unknown',
  };
});
