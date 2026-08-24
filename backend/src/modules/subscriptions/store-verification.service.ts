import { Injectable, Logger } from '@nestjs/common';
import { ConfigService } from '@nestjs/config';
import { SubscriptionStatus } from '@prisma/client';
import { AppException } from '../../common/exceptions/app.exception';
import { ERROR_CODES } from '../../common/constants/error-codes';

export type VerifiedPurchase = {
  productId: string;
  originalTransactionId: string;
  status: SubscriptionStatus;
  periodStart: Date | null;
  periodEnd: Date | null;
  cancelAtPeriodEnd: boolean;
  trialEndsAt: Date | null;
  rawReceipt: string;
};

/**
 * Receipt verification against the official Apple and Google endpoints.
 *
 * Purchases are ALWAYS verified server-side. A client-reported "I bought Pro" is
 * never trusted — that is the single most common in-app-purchase bypass.
 */
@Injectable()
export class StoreVerificationService {
  private readonly logger = new Logger(StoreVerificationService.name);

  constructor(private readonly config: ConfigService) {}

  async verifyAppleReceipt(receipt: string): Promise<VerifiedPurchase> {
    const sharedSecret = this.config.get<string>('billing.appleSharedSecret');
    if (!sharedSecret) {
      throw AppException.badRequest(
        ERROR_CODES.SERVICE_UNAVAILABLE,
        'Apple purchases are not configured for this environment.',
      );
    }

    const verifyUrl = this.config.getOrThrow<string>('billing.appleVerifyUrl');
    let response = await this.postAppleReceipt(verifyUrl, receipt, sharedSecret);

    // Status 21007 means a sandbox receipt was sent to production; Apple's own
    // guidance is to retry against sandbox rather than reject.
    if (response.status === 21007) {
      response = await this.postAppleReceipt(
        'https://sandbox.itunes.apple.com/verifyReceipt',
        receipt,
        sharedSecret,
      );
    }

    if (response.status !== 0) {
      this.logger.warn(`Apple receipt rejected with status ${response.status}`);
      throw AppException.badRequest(
        ERROR_CODES.RECEIPT_INVALID,
        'We could not verify that purchase with the App Store.',
        { storeStatus: response.status },
      );
    }

    const latest = (response.latest_receipt_info ?? []).sort(
      (a, b) => Number(b.expires_date_ms ?? 0) - Number(a.expires_date_ms ?? 0),
    )[0];

    if (!latest) {
      throw AppException.badRequest(
        ERROR_CODES.RECEIPT_INVALID,
        'That receipt does not contain an active subscription.',
      );
    }

    const expiresAt = latest.expires_date_ms ? new Date(Number(latest.expires_date_ms)) : null;
    const pending = response.pending_renewal_info?.find(
      (info) => info.original_transaction_id === latest.original_transaction_id,
    );

    return {
      productId: latest.product_id,
      originalTransactionId: latest.original_transaction_id,
      status: this.resolveStatus(expiresAt, latest.cancellation_date_ms),
      periodStart: latest.purchase_date_ms ? new Date(Number(latest.purchase_date_ms)) : null,
      periodEnd: expiresAt,
      cancelAtPeriodEnd: pending?.auto_renew_status === '0',
      trialEndsAt: latest.is_trial_period === 'true' ? expiresAt : null,
      rawReceipt: receipt,
    };
  }

  async verifyGooglePurchase(
    purchaseToken: string,
    productId: string,
  ): Promise<VerifiedPurchase> {
    const serviceAccount = this.config.get<string>('billing.googleServiceAccountJson');
    if (!serviceAccount) {
      throw AppException.badRequest(
        ERROR_CODES.SERVICE_UNAVAILABLE,
        'Google Play purchases are not configured for this environment.',
      );
    }

    const packageName = this.config.getOrThrow<string>('billing.googlePackageName');
    const accessToken = await this.getGoogleAccessToken(serviceAccount);

    const url =
      `https://androidpublisher.googleapis.com/androidpublisher/v3/applications/` +
      `${encodeURIComponent(packageName)}/purchases/subscriptions/` +
      `${encodeURIComponent(productId)}/tokens/${encodeURIComponent(purchaseToken)}`;

    const response = await fetch(url, {
      headers: { Authorization: `Bearer ${accessToken}` },
    });

    if (!response.ok) {
      this.logger.warn(`Google purchase verification failed: ${response.status}`);
      throw AppException.badRequest(
        ERROR_CODES.RECEIPT_INVALID,
        'We could not verify that purchase with Google Play.',
        { storeStatus: response.status },
      );
    }

    const body = (await response.json()) as GooglePurchase;
    const expiresAt = body.expiryTimeMillis ? new Date(Number(body.expiryTimeMillis)) : null;

    return {
      productId,
      originalTransactionId: body.orderId ?? purchaseToken,
      status: this.resolveStatus(expiresAt, body.userCancellationTimeMillis),
      periodStart: body.startTimeMillis ? new Date(Number(body.startTimeMillis)) : null,
      periodEnd: expiresAt,
      cancelAtPeriodEnd: body.autoRenewing === false,
      trialEndsAt: body.paymentState === 2 ? expiresAt : null,
      rawReceipt: purchaseToken,
    };
  }

  private resolveStatus(expiresAt: Date | null, cancelledAtMs?: string | null): SubscriptionStatus {
    if (cancelledAtMs) return SubscriptionStatus.REFUNDED;
    if (!expiresAt) return SubscriptionStatus.ACTIVE;
    if (expiresAt.getTime() > Date.now()) return SubscriptionStatus.ACTIVE;

    // Stores allow a billing-retry window; treat the first 16 days past expiry as
    // grace rather than immediately stripping paid features.
    const graceMs = 16 * 86_400_000;
    return expiresAt.getTime() + graceMs > Date.now()
      ? SubscriptionStatus.IN_GRACE_PERIOD
      : SubscriptionStatus.EXPIRED;
  }

  private async postAppleReceipt(
    url: string,
    receipt: string,
    password: string,
  ): Promise<AppleVerifyResponse> {
    const response = await fetch(url, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({
        'receipt-data': receipt,
        password,
        'exclude-old-transactions': true,
      }),
    });
    if (!response.ok) {
      throw AppException.badRequest(
        ERROR_CODES.SERVICE_UNAVAILABLE,
        'The App Store is temporarily unavailable. Please try again.',
      );
    }
    return (await response.json()) as AppleVerifyResponse;
  }

  /** Service-account JWT → OAuth access token for the Android Publisher API. */
  private async getGoogleAccessToken(serviceAccountJson: string): Promise<string> {
    const credentials = JSON.parse(serviceAccountJson) as {
      client_email: string;
      private_key: string;
    };

    const now = Math.floor(Date.now() / 1000);
    const header = Buffer.from(JSON.stringify({ alg: 'RS256', typ: 'JWT' })).toString('base64url');
    const claims = Buffer.from(
      JSON.stringify({
        iss: credentials.client_email,
        scope: 'https://www.googleapis.com/auth/androidpublisher',
        aud: 'https://oauth2.googleapis.com/token',
        exp: now + 3600,
        iat: now,
      }),
    ).toString('base64url');

    const { createSign } = await import('node:crypto');
    const signer = createSign('RSA-SHA256');
    signer.update(`${header}.${claims}`);
    const signature = signer.sign(credentials.private_key, 'base64url');

    const response = await fetch('https://oauth2.googleapis.com/token', {
      method: 'POST',
      headers: { 'Content-Type': 'application/x-www-form-urlencoded' },
      body: new URLSearchParams({
        grant_type: 'urn:ietf:params:oauth:grant-type:jwt-bearer',
        assertion: `${header}.${claims}.${signature}`,
      }),
    });

    if (!response.ok) {
      throw AppException.badRequest(
        ERROR_CODES.SERVICE_UNAVAILABLE,
        'Could not reach Google Play for verification.',
      );
    }

    const body = (await response.json()) as { access_token: string };
    return body.access_token;
  }
}

type AppleVerifyResponse = {
  status: number;
  latest_receipt_info?: Array<{
    product_id: string;
    original_transaction_id: string;
    purchase_date_ms?: string;
    expires_date_ms?: string;
    cancellation_date_ms?: string;
    is_trial_period?: string;
  }>;
  pending_renewal_info?: Array<{
    original_transaction_id: string;
    auto_renew_status?: string;
  }>;
};

type GooglePurchase = {
  orderId?: string;
  startTimeMillis?: string;
  expiryTimeMillis?: string;
  userCancellationTimeMillis?: string;
  autoRenewing?: boolean;
  paymentState?: number;
};
