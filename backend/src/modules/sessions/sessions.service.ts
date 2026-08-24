import { Injectable } from '@nestjs/common';
import { SessionRevokeReason } from '@prisma/client';
import { PrismaService } from '../../infra/prisma/prisma.service';
import { AppException } from '../../common/exceptions/app.exception';
import { RequestContext } from '../../common/decorators/device-context.decorator';
import { ActivityService } from '../activity/activity.service';
import { ACTIVITY_TYPES } from '../activity/activity.constants';
import { AuditService } from '../audit/audit.service';
import { TokenService } from './token.service';

/**
 * Read and revoke the refresh-token sessions belonging to the MultiVault account.
 * Third-party service sessions are never listed here — MultiVault has no visibility
 * into them (docs/02-platform-capabilities.md §5.5).
 */
@Injectable()
export class SessionsService {
  constructor(
    private readonly prisma: PrismaService,
    private readonly tokens: TokenService,
    private readonly activity: ActivityService,
    private readonly audit: AuditService,
  ) {}

  async listActive(userId: string, currentSessionId: string) {
    const sessions = await this.prisma.session.findMany({
      where: { userId, revokedAt: null, expiresAt: { gt: new Date() } },
      orderBy: { lastUsedAt: 'desc' },
      select: {
        id: true,
        createdAt: true,
        lastUsedAt: true,
        expiresAt: true,
        ip: true,
        userAgent: true,
        device: { select: { id: true, name: true, platform: true, model: true } },
      },
    });

    return sessions.map((session) => ({
      ...session,
      ip: this.maskIp(session.ip),
      isCurrent: session.id === currentSessionId,
    }));
  }

  /** Recent sign-in history, including revoked sessions, for the Security Center. */
  async listRecent(userId: string, limit = 20) {
    const sessions = await this.prisma.session.findMany({
      where: { userId },
      orderBy: { createdAt: 'desc' },
      take: Math.min(limit, 100),
      select: {
        id: true,
        createdAt: true,
        lastUsedAt: true,
        revokedAt: true,
        revokedReason: true,
        ip: true,
        device: { select: { name: true, platform: true, model: true } },
      },
    });

    return sessions.map((session) => ({ ...session, ip: this.maskIp(session.ip) }));
  }

  async revoke(userId: string, sessionId: string, ctx: RequestContext) {
    const session = await this.prisma.session.findFirst({
      where: { id: sessionId, userId },
      select: { id: true, deviceId: true, revokedAt: true },
    });
    if (!session) throw AppException.notFound('Session');
    if (session.revokedAt) return { alreadyRevoked: true };

    await this.tokens.revokeSession(sessionId, SessionRevokeReason.USER_REVOKED);

    await this.activity.record({
      userId,
      type: ACTIVITY_TYPES.SESSION_REVOKED,
      deviceId: session.deviceId,
      ip: ctx.ip,
    });
    await this.audit.record({
      actorUserId: userId,
      action: 'session.revoked',
      resource: 'session',
      resourceId: sessionId,
      ip: ctx.ip,
    });

    return { alreadyRevoked: false };
  }

  private maskIp(ip: string | null): string | null {
    if (!ip) return null;
    if (ip.includes(':')) return `${ip.split(':').slice(0, 3).join(':')}:••••`;
    const octets = ip.split('.');
    return octets.length === 4 ? `${octets[0]}.${octets[1]}.${octets[2]}.•••` : null;
  }
}
