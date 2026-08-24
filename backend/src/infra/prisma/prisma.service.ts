import { INestApplication, Injectable, Logger, OnModuleDestroy, OnModuleInit } from '@nestjs/common';
import { ConfigService } from '@nestjs/config';
import { Prisma, PrismaClient } from '@prisma/client';

@Injectable()
export class PrismaService extends PrismaClient implements OnModuleInit, OnModuleDestroy {
  private readonly logger = new Logger(PrismaService.name);
  private readonly slowQueryMs: number;

  constructor(config: ConfigService) {
    const logQueries = config.get<boolean>('database.logQueries') ?? false;
    super({
      datasources: { db: { url: config.getOrThrow<string>('database.url') } },
      log: logQueries
        ? [{ emit: 'event', level: 'query' }, 'warn', 'error']
        : [{ emit: 'event', level: 'query' }, 'error'],
    });
    this.slowQueryMs = config.get<number>('database.slowQueryMs') ?? 200;
  }

  async onModuleInit() {
    await this.$connect();

    // Surface slow queries rather than letting them quietly degrade the dashboard.
    (this as unknown as { $on: (e: 'query', cb: (ev: Prisma.QueryEvent) => void) => void }).$on(
      'query',
      (event) => {
        if (event.duration >= this.slowQueryMs) {
          this.logger.warn(
            `Slow query (${event.duration}ms): ${event.query.slice(0, 300)}`,
          );
        }
      },
    );

    this.logger.log('Database connected');
  }

  async onModuleDestroy() {
    await this.$disconnect();
  }

  /** Graceful shutdown so in-flight requests finish before the process exits. */
  async enableShutdownHooks(app: INestApplication) {
    process.on('beforeExit', async () => {
      await app.close();
    });
  }

  /**
   * Runs `fn` inside a serializable transaction, retrying on serialization
   * failures. Used by the flows in docs/03-database-schema.md §Transactional
   * invariants where two concurrent writers could otherwise both pass a limit
   * check.
   */
  async withSerializableTransaction<T>(
    fn: (tx: Prisma.TransactionClient) => Promise<T>,
    retries = 3,
  ): Promise<T> {
    let lastError: unknown;
    for (let attempt = 0; attempt < retries; attempt++) {
      try {
        return await this.$transaction(fn, {
          isolationLevel: Prisma.TransactionIsolationLevel.Serializable,
          maxWait: 5000,
          timeout: 15000,
        });
      } catch (error) {
        lastError = error;
        const isSerializationFailure =
          error instanceof Prisma.PrismaClientKnownRequestError && error.code === 'P2034';
        if (!isSerializationFailure) throw error;
        this.logger.debug(`Serialization failure, retry ${attempt + 1}/${retries}`);
      }
    }
    throw lastError;
  }
}
