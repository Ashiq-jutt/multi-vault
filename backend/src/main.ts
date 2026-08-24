import { ValidationPipe, VersioningType } from '@nestjs/common';
import { ConfigService } from '@nestjs/config';
import { NestFactory } from '@nestjs/core';
import { DocumentBuilder, SwaggerModule } from '@nestjs/swagger';
import { Logger } from 'nestjs-pino';
import compression from 'compression';
import helmet from 'helmet';
import { AppModule } from './app.module';
import { PrismaService } from './infra/prisma/prisma.service';

async function bootstrap() {
  const app = await NestFactory.create(AppModule, { bufferLogs: true });
  const config = app.get(ConfigService);
  const logger = app.get(Logger);
  app.useLogger(logger);

  const isProduction = config.get<string>('app.env') === 'production';

  app.use(
    helmet({
      contentSecurityPolicy: isProduction ? undefined : false,
      crossOriginEmbedderPolicy: false,
      hsts: { maxAge: 31_536_000, includeSubDomains: true, preload: true },
      referrerPolicy: { policy: 'no-referrer' },
    }),
  );
  app.use(compression());

  const corsOrigins = config.get<string[]>('app.corsOrigins') ?? [];
  app.enableCors({
    // A mobile client sends no Origin header at all; browsers must be allow-listed.
    origin: corsOrigins.length ? corsOrigins : isProduction ? false : true,
    credentials: true,
    methods: ['GET', 'POST', 'PATCH', 'PUT', 'DELETE', 'OPTIONS'],
    allowedHeaders: [
      'Content-Type',
      'Authorization',
      'X-Device-Id',
      'X-App-Version',
      'X-Platform',
      'X-Request-Id',
      'Idempotency-Key',
    ],
    exposedHeaders: ['X-Request-Id', 'X-RateLimit-Limit', 'X-RateLimit-Remaining', 'X-RateLimit-Reset'],
    maxAge: 86_400,
  });

  app.setGlobalPrefix(config.get<string>('app.apiPrefix') ?? 'v1');
  app.enableVersioning({ type: VersioningType.URI, defaultVersion: false as never });

  app.useGlobalPipes(
    new ValidationPipe({
      whitelist: true,
      // Reject unknown fields loudly rather than dropping them silently — a typo
      // in a client field name should surface in development, not in production.
      forbidNonWhitelisted: true,
      transform: true,
      transformOptions: { enableImplicitConversion: false },
      validationError: { target: false, value: false },
    }),
  );

  // Behind an ALB, req.ip must come from X-Forwarded-For or every rate limit
  // bucket and session record would record the load balancer instead of the client.
  app.getHttpAdapter().getInstance().set('trust proxy', 1);

  if (config.get<boolean>('app.enableSwagger') && !isProduction) {
    const document = SwaggerModule.createDocument(
      app,
      new DocumentBuilder()
        .setTitle('MultiVault API')
        .setDescription(
          'Universal multi-account workspace. The API stores instance metadata and ' +
            'coordination state only — it never receives third-party credentials, and ' +
            'session vault blobs are ciphertext it cannot decrypt.',
        )
        .setVersion(config.get<string>('app.version') ?? '1.0.0')
        .addBearerAuth()
        .build(),
    );
    SwaggerModule.setup('docs', app, document, {
      swaggerOptions: { persistAuthorization: true },
    });
  }

  const prisma = app.get(PrismaService);
  await prisma.enableShutdownHooks(app);
  app.enableShutdownHooks();

  const port = config.get<number>('app.port') ?? 3000;
  await app.listen(port, '0.0.0.0');

  logger.log(`MultiVault API listening on port ${port} (${config.get('app.env')})`);
}

bootstrap().catch((error) => {
  // eslint-disable-next-line no-console
  console.error('Failed to start MultiVault API', error);
  process.exit(1);
});
