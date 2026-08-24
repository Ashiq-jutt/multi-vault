import { Module } from '@nestjs/common';
import { ConfigModule } from '@nestjs/config';
import { APP_FILTER, APP_GUARD, APP_INTERCEPTOR } from '@nestjs/core';
import { LoggerModule } from 'nestjs-pino';

import { configurations, validateEnv } from './config';
import { CryptoModule } from './common/crypto/crypto.module';
import { AllExceptionsFilter } from './common/filters/all-exceptions.filter';
import { JwtAuthGuard } from './common/guards/jwt-auth.guard';
import { RateLimitGuard } from './common/guards/rate-limit.guard';
import { RequestIdInterceptor } from './common/interceptors/request-id.interceptor';
import { TimeoutInterceptor } from './common/interceptors/timeout.interceptor';

import { PrismaModule } from './infra/prisma/prisma.module';
import { QueueModule } from './infra/queue/queue.module';
import { RedisModule } from './infra/redis/redis.module';
import { StorageModule } from './infra/storage/storage.module';

import { ActivityModule } from './modules/activity/activity.module';
import { AuditModule } from './modules/audit/audit.module';
import { AuthModule } from './modules/auth/auth.module';
import { BackupsModule } from './modules/backups/backups.module';
import { DevicesModule } from './modules/devices/devices.module';
import { HealthModule } from './modules/health/health.module';
import { InstancesModule } from './modules/instances/instances.module';
import { NotificationsModule } from './modules/notifications/notifications.module';
import { RealtimeModule } from './modules/realtime/realtime.module';
import { SearchModule } from './modules/search/search.module';
import { ServicesModule } from './modules/services/services.module';
import { SessionsModule } from './modules/sessions/sessions.module';
import { SharingModule } from './modules/sharing/sharing.module';
import { SpacesModule } from './modules/spaces/spaces.module';
import { SubscriptionsModule } from './modules/subscriptions/subscriptions.module';
import { SyncModule } from './modules/sync/sync.module';
import { UsersModule } from './modules/users/users.module';
import { WorkersModule } from './workers/workers.module';
import { JwtModule } from '@nestjs/jwt';

@Module({
  imports: [
    ConfigModule.forRoot({
      isGlobal: true,
      load: configurations,
      validate: validateEnv,
      cache: true,
    }),

    // Structured JSON logs with automatic redaction of anything sensitive.
    LoggerModule.forRoot({
      pinoHttp: {
        level: process.env.LOG_LEVEL ?? 'info',
        transport:
          process.env.NODE_ENV === 'development'
            ? { target: 'pino-pretty', options: { singleLine: true } }
            : undefined,
        redact: {
          paths: [
            'req.headers.authorization',
            'req.headers.cookie',
            'req.body.password',
            'req.body.newPassword',
            'req.body.currentPassword',
            'req.body.refreshToken',
            'req.body.receipt',
            'req.body.purchaseToken',
            'req.body.payload',
            'req.body.ciphertext',
            'req.body.wrappedKey',
            'req.body.inviteToken',
            'req.body.mfaCode',
            'req.body.code',
            'res.headers["set-cookie"]',
          ],
          censor: '[redacted]',
        },
        customProps: (req) => ({ requestId: req.headers['x-request-id'] }),
        // Log the few fields that aid debugging rather than dumping every
        // header on both request and response.
        serializers: {
          req: (req) => ({
            method: req.method,
            url: req.url,
            platform: req.headers['x-platform'],
            appVersion: req.headers['x-app-version'],
          }),
          res: (res) => ({ statusCode: res.statusCode }),
        },
      },
    }),

    JwtModule.register({ global: true }),

    // Infrastructure
    PrismaModule,
    RedisModule,
    QueueModule,
    StorageModule,
    CryptoModule,

    // Cross-cutting domain services (all @Global)
    AuditModule,
    ActivityModule,
    NotificationsModule,
    SubscriptionsModule,
    SessionsModule,
    RealtimeModule,

    // Feature modules
    AuthModule,
    UsersModule,
    DevicesModule,
    ServicesModule,
    SpacesModule,
    InstancesModule,
    SearchModule,
    SyncModule,
    SharingModule,
    BackupsModule,
    HealthModule,

    // Background jobs
    WorkersModule,
  ],
  providers: [
    // Order matters: authenticate first, then apply per-user rate limits.
    { provide: APP_GUARD, useClass: JwtAuthGuard },
    { provide: APP_GUARD, useClass: RateLimitGuard },
    { provide: APP_FILTER, useClass: AllExceptionsFilter },
    { provide: APP_INTERCEPTOR, useClass: RequestIdInterceptor },
    { provide: APP_INTERCEPTOR, useClass: TimeoutInterceptor },
  ],
})
export class AppModule {}
