import { Injectable } from '@nestjs/common';
import { PrismaService } from '../../infra/prisma/prisma.service';

export type SearchType = 'instance' | 'space' | 'service';

type InstanceHit = {
  id: string;
  label: string;
  accountLabel: string | null;
  iconKey: string;
  accentColor: string;
  spaceName: string | null;
  serviceName: string | null;
  serviceSlug: string | null;
  lastUsedAt: Date | null;
  isFavorite: boolean;
  rank: number;
};

/**
 * Global instant search across instances, spaces and the service catalog.
 *
 * Ranking is explicit rather than left to similarity alone: an exact label match
 * must always outrank a fuzzy one, otherwise typing "Work" can surface "Network"
 * above the user's actual Work instance.
 */
@Injectable()
export class SearchService {
  constructor(private readonly prisma: PrismaService) {}

  async search(userId: string, rawQuery: string, types: SearchType[], limit: number) {
    const query = rawQuery.trim();
    if (query.length === 0) {
      return { query, instances: [], spaces: [], services: [], took: 0 };
    }

    const started = Date.now();
    const wanted = new Set(types.length ? types : (['instance', 'space', 'service'] as SearchType[]));

    const [instances, spaces, services] = await Promise.all([
      wanted.has('instance') ? this.searchInstances(userId, query, limit) : Promise.resolve([]),
      wanted.has('space') ? this.searchSpaces(userId, query, limit) : Promise.resolve([]),
      wanted.has('service') ? this.searchServices(query, limit) : Promise.resolve([]),
    ]);

    return { query, instances, spaces, services, took: Date.now() - started };
  }

  /**
   * Raw SQL because the ranking (exact → prefix → contains → trigram similarity)
   * cannot be expressed through the query builder, and this is the single hottest
   * user-facing query after the dashboard. Parameterised via a tagged template,
   * so the user's text is never interpolated into SQL.
   */
  private async searchInstances(userId: string, query: string, limit: number) {
    const like = `%${query}%`;
    const prefix = `${query}%`;

    return this.prisma.$queryRaw<InstanceHit[]>`
      SELECT
        i.id,
        i.label,
        i."accountLabel",
        i."iconKey",
        i."accentColor",
        s.name  AS "spaceName",
        sv.name AS "serviceName",
        sv.slug AS "serviceSlug",
        i."lastUsedAt",
        i."isFavorite",
        (CASE
          WHEN lower(i.label) = lower(${query})                    THEN 100
          WHEN lower(i.label) LIKE lower(${prefix})                THEN 80
          WHEN lower(i.label) LIKE lower(${like})                  THEN 60
          WHEN lower(coalesce(i."accountLabel", '')) LIKE lower(${like}) THEN 50
          WHEN lower(coalesce(sv.name, '')) LIKE lower(${like})    THEN 40
          ELSE (similarity(i.label, ${query}) * 30)::int
        END
        + CASE WHEN i."isFavorite" THEN 5 ELSE 0 END) AS rank
      FROM app_instances i
      LEFT JOIN spaces   s  ON s.id  = i."spaceId"
      LEFT JOIN services sv ON sv.id = i."serviceId"
      WHERE i."userId" = ${userId}::uuid
        AND i."deletedAt" IS NULL
        AND i."isHidden" = false
        AND (
          i.label ILIKE ${like}
          OR coalesce(i."accountLabel", '') ILIKE ${like}
          OR coalesce(sv.name, '') ILIKE ${like}
          OR similarity(i.label, ${query}) > 0.25
        )
      ORDER BY rank DESC, i."lastUsedAt" DESC NULLS LAST, i.label ASC
      LIMIT ${limit}
    `;
  }

  private async searchSpaces(userId: string, query: string, limit: number) {
    return this.prisma.space.findMany({
      where: {
        userId,
        deletedAt: null,
        name: { contains: query, mode: 'insensitive' },
      },
      orderBy: { position: 'asc' },
      take: limit,
      select: {
        id: true,
        name: true,
        iconKey: true,
        color: true,
        _count: { select: { instances: { where: { deletedAt: null, isArchived: false } } } },
      },
    });
  }

  private async searchServices(query: string, limit: number) {
    return this.prisma.service.findMany({
      where: {
        enabled: true,
        OR: [
          { name: { contains: query, mode: 'insensitive' } },
          { slug: { contains: query, mode: 'insensitive' } },
          { category: { contains: query, mode: 'insensitive' } },
        ],
      },
      orderBy: [{ sortOrder: 'asc' }],
      take: limit,
      select: {
        id: true,
        slug: true,
        name: true,
        iconKey: true,
        brandColor: true,
        category: true,
        isolationLevel: true,
        limitationNote: true,
      },
    });
  }
}
