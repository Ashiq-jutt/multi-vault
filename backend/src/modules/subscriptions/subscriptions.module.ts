import { Global, Module } from '@nestjs/common';
import { NotificationsModule } from '../notifications/notifications.module';
import { EntitlementsService } from './entitlements.service';
import { StoreVerificationService } from './store-verification.service';
import { SubscriptionsController } from './subscriptions.controller';
import { SubscriptionsService } from './subscriptions.service';

@Global()
@Module({
  imports: [NotificationsModule],
  controllers: [SubscriptionsController],
  providers: [SubscriptionsService, EntitlementsService, StoreVerificationService],
  exports: [SubscriptionsService, EntitlementsService],
})
export class SubscriptionsModule {}
