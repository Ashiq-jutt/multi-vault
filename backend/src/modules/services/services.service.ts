import { Injectable } from '@nestjs/common';
import { IsolationLevel, Platform, Service } from '@prisma/client';
import { PrismaService } from '../../infra/prisma/prisma.service';
import { RedisService } from '../../infra/redis/redis.service';
import { AppException } from '../../common/exceptions/app.exception';
import { CACHE_TTL, SERVICES_CATALOG_KEY } from '../../common/constants/cache-keys';

/**
 * The service catalog: what MultiVault supports, and — just as importantly —
 * exactly how far that support goes on each platform.
 *
 * `limitationNote` is surfaced verbatim in the UI. A database CHECK constraint
 * rejects any non-FULL service without one, so an over-promising card cannot
 * reach a user even by mistake.
 */
@Injectable()
export class ServicesService {
  constructor(
    private readonly prisma: PrismaService,
    private readonly redis: RedisService,
  ) {}

  async list(platform?: Platform) {
    const services = await this.redis.remember(
      SERVICES_CATALOG_KEY,
      CACHE_TTL.SERVICES_CATALOG,
      async () =>
        this.prisma.service.findMany({
          where: { enabled: true },
          orderBy: [{ sortOrder: 'asc' }, { name: 'asc' }],
        }),
    );

    const visible = platform
      ? services.filter((service) =>
          platform === Platform.IOS ? service.iosSupported : service.androidSupported,
        )
      : services;

    return {
      services: visible.map((service) => this.present(service, platform)),
      categories: [...new Set(visible.map((service) => service.category))],
    };
  }

  async findBySlug(slug: string, platform?: Platform) {
    const service = await this.prisma.service.findFirst({ where: { slug, enabled: true } });
    if (!service) throw AppException.notFound('Service');
    return this.present(service, platform);
  }

  async findById(id: string) {
    const service = await this.prisma.service.findFirst({ where: { id, enabled: true } });
    if (!service) throw AppException.notFound('Service');
    return service;
  }

  async invalidateCache() {
    await this.redis.del(SERVICES_CATALOG_KEY);
  }

  /**
   * Shapes a catalog row for the client, adding the fields the UI needs to render
   * an honest capability badge without duplicating this logic on the device.
   */
  private present(service: Service, platform?: Platform) {
    const supportedHere =
      platform === Platform.IOS
        ? service.iosSupported
        : platform === Platform.ANDROID
          ? service.androidSupported
          : true;

    return {
      id: service.id,
      slug: service.slug,
      name: service.name,
      category: service.category,
      iconKey: service.iconKey,
      brandColor: service.brandColor,
      baseUrl: service.baseUrl,
      isolationStrategy: service.isolationStrategy,
      isolationLevel: service.isolationLevel,
      limitationNote: service.limitationNote,
      defaultUserAgent: service.defaultUserAgent,
      capabilities: service.capabilities,
      officialApiDocs: service.officialApiDocs,
      androidPackage: service.androidPackage,
      iosScheme: service.iosScheme,
      supportedOnPlatform: supportedHere,
      /** Drives the badge on every service card. */
      badge: this.badgeFor(service.isolationLevel),
      /** True when the user must sign in inside the isolated container itself. */
      requiresInAppLogin: service.isolationStrategy === 'WEBVIEW',
      /** True when MultiVault can only hand off to an installed app. */
      handoffOnly: service.isolationLevel === IsolationLevel.HANDOFF_ONLY,
    };
  }

  private badgeFor(level: IsolationLevel): { label: string; tone: 'success' | 'warning' | 'neutral' } {
    switch (level) {
      case IsolationLevel.FULL:
        return { label: 'Full isolation', tone: 'success' };
      case IsolationLevel.LIMITED:
        return { label: 'Limited', tone: 'warning' };
      case IsolationLevel.HANDOFF_ONLY:
        return { label: 'Hand-off only', tone: 'neutral' };
    }
  }
}
