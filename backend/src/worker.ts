import { NestFactory } from '@nestjs/core';
import { Logger } from 'nestjs-pino';
import { AppModule } from './app.module';

/**
 * Dedicated worker entrypoint.
 *
 * Runs the same module graph without binding an HTTP port, so queue processing
 * can be scaled independently of API traffic. `npm run worker`.
 */
async function bootstrap() {
  const app = await NestFactory.createApplicationContext(AppModule, { bufferLogs: true });
  const logger = app.get(Logger);
  app.useLogger(logger);
  app.enableShutdownHooks();

  logger.log('MultiVault worker started');
}

bootstrap().catch((error) => {
  // eslint-disable-next-line no-console
  console.error('Failed to start MultiVault worker', error);
  process.exit(1);
});
