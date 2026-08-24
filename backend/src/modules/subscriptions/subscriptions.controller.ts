import { Body, Controller, Get, Post } from '@nestjs/common';
import { ApiOperation, ApiTags } from '@nestjs/swagger';
import { Ctx, RequestContext } from '../../common/decorators/device-context.decorator';
import { CurrentUser } from '../../common/decorators/current-user.decorator';
import { RateLimit } from '../../common/decorators/rate-limit.decorator';
import { EntitlementsService } from './entitlements.service';
import { SubscriptionsService } from './subscriptions.service';
import { VerifyAppleReceiptDto, VerifyGooglePurchaseDto } from './dto/verify-purchase.dto';

@ApiTags('subscriptions')
@Controller('subscriptions')
export class SubscriptionsController {
  constructor(
    private readonly subscriptions: SubscriptionsService,
    private readonly entitlements: EntitlementsService,
  ) {}

  @Get('me')
  @ApiOperation({ summary: 'Current plan, entitlements and usage' })
  getMine(@CurrentUser('id') userId: string) {
    return this.subscriptions.getMine(userId);
  }

  @Get('plans')
  @ApiOperation({ summary: 'Server-driven plan and limit matrix' })
  listPlans() {
    return this.subscriptions.listPlans();
  }

  @Post('verify/apple')
  @RateLimit({ limit: 10, windowSeconds: 60, by: 'user' })
  @ApiOperation({ summary: 'Verify an App Store receipt server-side' })
  verifyApple(
    @CurrentUser('id') userId: string,
    @Body() dto: VerifyAppleReceiptDto,
    @Ctx() ctx: RequestContext,
  ) {
    return this.subscriptions.verifyApple(userId, dto.receipt, ctx.ip);
  }

  @Post('verify/google')
  @RateLimit({ limit: 10, windowSeconds: 60, by: 'user' })
  @ApiOperation({ summary: 'Verify a Google Play purchase server-side' })
  verifyGoogle(
    @CurrentUser('id') userId: string,
    @Body() dto: VerifyGooglePurchaseDto,
    @Ctx() ctx: RequestContext,
  ) {
    return this.subscriptions.verifyGoogle(userId, dto.purchaseToken, dto.productId, ctx.ip);
  }

  @Get('entitlements')
  @ApiOperation({ summary: 'Resolved feature flags and quotas for this user' })
  entitlementsForUser(@CurrentUser('id') userId: string) {
    return this.entitlements.forUser(userId);
  }
}
