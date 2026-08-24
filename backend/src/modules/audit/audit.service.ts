import { Injectable, Logger } from '@nestjs/common';
import { PrismaService } from '../../infra/prisma/prisma.service';
import { CryptoService } from '../../common/crypto/crypto.service';
import { newId } from '../../common/utils/id';

export type AuditEntry = {
  actorUserId?: string | null;
  action: string;
  resource: string;
  resourceId?: string | null;
  ip?: string | null;
  userAgent?: string | null;
  metadata?: Record<string, unknown>;
};

/**
 * Append-only, hash-chained audit log.
 *
 * Each row commits to the previous row's hash, so a row cannot be altered or
 * removed without breaking the chain. UPDATE/DELETE are additionally blocked by a
 * database trigger (prisma/sql/010_constraints_and_indexes.sql).
 */
@Injectable()
export class AuditService {
  private readonly logger = new Logger(AuditService.name);

  constructor(
    private readonly prisma: PrismaService,
    private readonly crypto: CryptoService,
  ) {}

  /**
   * Records an entry. Audit writes must never break the user-facing operation,
   * so failures are logged loudly and swallowed — the alternative (failing a
   * legitimate request because logging hiccuped) is worse.
   */
  async record(entry: AuditEntry): Promise<void> {
    try {
      const previous = await this.prisma.auditLog.findFirst({
        orderBy: { sequence: 'desc' },
        select: { hash: true, sequence: true },
      });

      const sequence = (previous?.sequence ?? 0n) + 1n;
      const canonical = JSON.stringify({
        sequence: sequence.toString(),
        actorUserId: entry.actorUserId ?? null,
        action: entry.action,
        resource: entry.resource,
        resourceId: entry.resourceId ?? null,
        metadata: entry.metadata ?? {},
      });
      const hash = this.crypto.sha256(`${previous?.hash ?? ''}${canonical}`);

      await this.prisma.auditLog.create({
        data: {
          id: newId(),
          actorUserId: entry.actorUserId ?? null,
          action: entry.action,
          resource: entry.resource,
          resourceId: entry.resourceId ?? null,
          ip: entry.ip ?? null,
          userAgent: entry.userAgent?.slice(0, 400) ?? null,
          metadata: (entry.metadata ?? {}) as never,
          hashPrev: previous?.hash ?? null,
          hash,
          sequence,
        },
      });
    } catch (error) {
      this.logger.error(
        `Failed to write audit entry ${entry.action}: ${(error as Error).message}`,
      );
    }
  }

  /**
   * Re-walks the chain and reports the first row whose hash does not match.
   * Run nightly; a mismatch means the table was tampered with out-of-band.
   */
  async verifyChain(limit = 10_000): Promise<{ valid: boolean; brokenAt?: string; checked: number }> {
    const rows = await this.prisma.auditLog.findMany({
      orderBy: { sequence: 'asc' },
      take: limit,
      select: {
        id: true,
        sequence: true,
        actorUserId: true,
        action: true,
        resource: true,
        resourceId: true,
        metadata: true,
        hash: true,
        hashPrev: true,
      },
    });

    let previousHash: string | null = null;
    for (const row of rows) {
      const canonical = JSON.stringify({
        sequence: row.sequence.toString(),
        actorUserId: row.actorUserId,
        action: row.action,
        resource: row.resource,
        resourceId: row.resourceId,
        metadata: row.metadata ?? {},
      });
      const expected = this.crypto.sha256(`${previousHash ?? ''}${canonical}`);
      if (expected !== row.hash || row.hashPrev !== previousHash) {
        return { valid: false, brokenAt: row.id, checked: rows.length };
      }
      previousHash = row.hash;
    }

    return { valid: true, checked: rows.length };
  }
}
