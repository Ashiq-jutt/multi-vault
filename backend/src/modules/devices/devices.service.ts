import { Injectable } from '@nestjs/common';
import { Prisma, SessionRevokeReason } from '@prisma/client';
import { PrismaService } from '../../infra/prisma/prisma.service';
import { AppException } from '../../common/exceptions/app.exception';
import { RequestContext } from '../../common/decorators/device-context.decorator';
import { newId } from '../../common/utils/id';
import { ActivityService } from '../activity/activity.service';
import { ACTIVITY_TYPES } from '../activity/activity.constants';
import { AuditService } from '../audit/audit.service';
import { EntitlementsService } from '../subscriptions/entitlements.service';
import { TokenService } from '../sessions/token.service';
import { DeviceInfoDto } from '../auth/dto/auth.dto';
import { UpdateDeviceDto } from './dto/device.dto';

/**
 * Device registry for the MultiVault account itself.
 *
 * This is deliberately only about MultiVault's own devices. MultiVault does not,
 * and cannot, enumerate the devices logged into a third-party service — that data
 * is shown only when a service's official API provides it (docs/02 §5.5).
 */
@Injectable()
export class DevicesService {
  constructor(
    private readonly prisma: PrismaService,
    private readonly activity: ActivityService,
    private readonly audit: AuditService,
    private readonly entitlements: EntitlementsService,
    private readonly tokens: TokenService,
  ) {}

  /** Upserts on `installationId` so reinstalling the app does not orphan a device row. */
  async register(userId: string, info: DeviceInfoDto, ctx: RequestContext) {
    const existing = await this.prisma.device.findUnique({
      where: { userId_installationId: { userId, installationId: info.installationId } },
    });

    if (!existing) {
      const activeCount = await this.prisma.device.count({ where: { userId, revokedAt: null } });
      await this.entitlements.assertQuota(userId, 'maxDevices', activeCount, 'devices');
    }

    return this.prisma.device.upsert({
      where: { userId_installationId: { userId, installationId: info.installationId } },
      create: {
        id: newId(),
        userId,
        installationId: info.installationId,
        name: info.name,
        model: info.model ?? null,
        platform: info.platform,
        osVersion: info.osVersion ?? null,
        appVersion: info.appVersion ?? null,
        lastIp: ctx.ip,
      },
      update: {
        name: info.name,
        model: info.model ?? existing?.model ?? null,
        osVersion: info.osVersion ?? null,
        appVersion: info.appVersion ?? null,
        lastActiveAt: new Date(),
        lastIp: ctx.ip,
        revokedAt: null,
      },
      select: {
        id: true,
        name: true,
        model: true,
        platform: true,
        osVersion: true,
        appVersion: true,
        trusted: true,
        firstSeenAt: true,
        lastActiveAt: true,
      },
    });
  }

  async list(userId: string, currentDeviceId: string) {
    const devices = await this.prisma.device.findMany({
      where: { userId, revokedAt: null },
      orderBy: { lastActiveAt: 'desc' },
      select: {
        id: true,
        name: true,
        model: true,
        platform: true,
        osVersion: true,
        appVersion: true,
        trusted: true,
        firstSeenAt: true,
        lastActiveAt: true,
        lastIp: true,
        _count: { select: { sessions: { where: { revokedAt: null } } } },
      },
    });

    return devices.map((device) => ({
      ...device,
      // Only the coarse network location is exposed; the full address stays server-side.
      lastIp: this.maskIp(device.lastIp),
      activeSessions: device._count.sessions,
      isCurrent: device.id === currentDeviceId,
      _count: undefined,
    }));
  }

  async update(userId: string, deviceId: string, dto: UpdateDeviceDto) {
    await this.assertOwnership(userId, deviceId);
    return this.prisma.device.update({
      where: { id: deviceId },
      data: {
        ...(dto.name !== undefined ? { name: dto.name } : {}),
        ...(dto.trusted !== undefined ? { trusted: dto.trusted } : {}),
      },
      select: { id: true, name: true, trusted: true },
    });
  }

  /**
   * Signs a device out. Revoking the calling device is allowed — it is the
   * "sign out everywhere including here" path — but the caller is told so the
   * client can clear its own tokens rather than looping on 401s.
   */
  async revoke(userId: string, deviceId: string, currentDeviceId: string, ctx: RequestContext) {
    const device = await this.assertOwnership(userId, deviceId);

    // Routed through TokenService so the access tokens are deny-listed in Redis
    // straight away; marking the rows revoked alone would leave them usable for
    // the remaining 15 minutes of their TTL.
    const revokedSessions = await this.tokens.revokeAllForDevice(
      deviceId,
      SessionRevokeReason.DEVICE_REMOVED,
    );

    await this.prisma.device.update({
      where: { id: deviceId },
      data: { revokedAt: new Date(), pushToken: null },
    });

    await this.activity.record({
      userId,
      type: ACTIVITY_TYPES.DEVICE_REVOKED,
      description: `${device.name} was signed out`,
      deviceId,
      ip: ctx.ip,
    });
    await this.audit.record({
      actorUserId: userId,
      action: 'device.revoked',
      resource: 'device',
      resourceId: deviceId,
      ip: ctx.ip,
      metadata: { sessionsRevoked: revokedSessions },
    });

    return { revokedSessions, wasCurrentDevice: deviceId === currentDeviceId };
  }

  async revokeOthers(userId: string, currentDeviceId: string, ctx: RequestContext) {
    const devices = await this.prisma.device.findMany({
      where: { userId, revokedAt: null, id: { not: currentDeviceId } },
      select: { id: true },
    });

    if (devices.length === 0) return { revokedDevices: 0, revokedSessions: 0 };

    const deviceIds = devices.map((device) => device.id);
    const revokedCounts = await Promise.all(
      deviceIds.map((id) => this.tokens.revokeAllForDevice(id, SessionRevokeReason.USER_REVOKED)),
    );
    const revokedSessions = revokedCounts.reduce((total, count) => total + count, 0);

    await this.prisma.device.updateMany({
      where: { id: { in: deviceIds } },
      data: { revokedAt: new Date(), pushToken: null },
    });

    await this.activity.record({
      userId,
      type: ACTIVITY_TYPES.DEVICES_REVOKED_ALL,
      description: `${devices.length} device(s) signed out`,
      ip: ctx.ip,
    });
    await this.audit.record({
      actorUserId: userId,
      action: 'device.revoked_others',
      resource: 'device',
      ip: ctx.ip,
      metadata: { devices: devices.length, sessions: revokedSessions },
    });

    return { revokedDevices: devices.length, revokedSessions };
  }

  async registerPushToken(userId: string, deviceId: string, token: string, provider: string) {
    await this.assertOwnership(userId, deviceId);

    // A push token is unique to one install; clear it from any stale row so a
    // reinstalled device does not receive another account's notifications.
    await this.prisma.device.updateMany({
      where: { pushToken: token, id: { not: deviceId } },
      data: { pushToken: null },
    });

    await this.prisma.device.update({
      where: { id: deviceId },
      data: { pushToken: token, pushProvider: provider, lastActiveAt: new Date() },
    });

    return { ok: true };
  }

  async clearPushToken(deviceId: string) {
    await this.prisma.device.updateMany({
      where: { id: deviceId },
      data: { pushToken: null },
    });
  }

  async touch(deviceId: string, ip?: string) {
    await this.prisma.device.updateMany({
      where: { id: deviceId },
      data: { lastActiveAt: new Date(), ...(ip ? { lastIp: ip } : {}) },
    });
  }

  /** Active push tokens for a user, for notification fan-out. */
  async pushTokensFor(userId: string): Promise<string[]> {
    const devices = await this.prisma.device.findMany({
      where: { userId, revokedAt: null, pushToken: { not: null } },
      select: { pushToken: true },
    });
    return devices.map((device) => device.pushToken).filter((token): token is string => !!token);
  }

  private async assertOwnership(userId: string, deviceId: string) {
    const device = await this.prisma.device.findFirst({
      where: { id: deviceId, userId },
      select: { id: true, name: true },
    });
    if (!device) throw AppException.notFound('Device');
    return device;
  }

  /** Keeps a recognisable network hint without exposing a precise address. */
  private maskIp(ip: string | null): string | null {
    if (!ip) return null;
    if (ip.includes(':')) {
      const groups = ip.split(':');
      return `${groups.slice(0, 3).join(':')}:••••`;
    }
    const octets = ip.split('.');
    return octets.length === 4 ? `${octets[0]}.${octets[1]}.${octets[2]}.•••` : null;
  }
}
