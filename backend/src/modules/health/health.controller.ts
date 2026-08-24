import { Controller, Get } from '@nestjs/common';
import { ConfigService } from '@nestjs/config';
import { ApiOperation, ApiTags } from '@nestjs/swagger';
import { Public } from '../../common/decorators/public.decorator';
import { PrismaService } from '../../infra/prisma/prisma.service';
import { RedisService } from '../../infra/redis/redis.service';
import { AuditService } from '../audit/audit.service';

@ApiTags('health')
@Controller('health')
export class HealthController {
  constructor(
    private readonly prisma: PrismaService,
    private readonly redis: RedisService,
    private readonly config: ConfigService,
    private readonly audit: AuditService,
  ) {}

  @Public()
  @Get()
  @ApiOperation({ summary: 'Liveness probe — is the process up' })
  liveness() {
    return { status: 'ok', uptime: Math.floor(process.uptime()) };
  }

  /**
   * Readiness checks dependencies, so a task with a dead database is pulled from
   * the load balancer instead of serving 500s.
   */
  @Public()
  @Get('ready')
  @ApiOperation({ summary: 'Readiness probe — are dependencies reachable' })
  async readiness() {
    const [database, cache] = await Promise.all([this.checkDatabase(), this.redis.isHealthy()]);
    const ready = database && cache;

    return {
      status: ready ? 'ready' : 'degraded',
      checks: { database, cache },
      timestamp: new Date().toISOString(),
    };
  }

  @Public()
  @Get('version')
  version() {
    return {
      name: 'MultiVault API',
      version: this.config.get<string>('app.version'),
      environment: this.config.get<string>('app.env'),
    };
  }

  /** Re-walks the audit hash chain; a mismatch means the log was tampered with. */
  @Public()
  @Get('audit-chain')
  @ApiOperation({ summary: 'Verify the tamper-evident audit hash chain' })
  auditChain() {
    return this.audit.verifyChain();
  }

  private async checkDatabase(): Promise<boolean> {
    try {
      await this.prisma.$queryRaw`SELECT 1`;
      return true;
    } catch {
      return false;
    }
  }
}
