import { Injectable, Logger, OnModuleInit } from '@nestjs/common';
import { ConfigService } from '@nestjs/config';
import * as admin from 'firebase-admin';

export type PushPayload = {
  tokens: string[];
  title: string;
  body: string;
  data?: Record<string, string>;
  /** Security alerts bypass the OS's low-priority batching. */
  highPriority?: boolean;
};

export type PushResult = {
  sent: number;
  failed: number;
  /** Tokens the provider reported as permanently invalid — safe to purge. */
  invalidTokens: string[];
};

/**
 * Firebase Cloud Messaging delivery.
 *
 * Notification bodies carry only MultiVault's own event descriptions. Nothing
 * from inside an instance — no page content, no third-party message text — is
 * ever placed in a push payload.
 */
@Injectable()
export class PushService implements OnModuleInit {
  private readonly logger = new Logger(PushService.name);
  private app: admin.app.App | null = null;

  constructor(private readonly config: ConfigService) {}

  onModuleInit() {
    if (!this.config.get<boolean>('push.enabled')) {
      this.logger.warn('Push notifications disabled (FCM_ENABLED != true)');
      return;
    }

    const projectId = this.config.get<string>('push.projectId');
    const clientEmail = this.config.get<string>('push.clientEmail');
    const privateKey = this.config.get<string>('push.privateKey');

    if (!projectId || !clientEmail || !privateKey) {
      this.logger.error('FCM enabled but credentials are incomplete — push is inactive');
      return;
    }

    this.app = admin.apps.length
      ? admin.app()
      : admin.initializeApp({
          credential: admin.credential.cert({ projectId, clientEmail, privateKey }),
        });
    this.logger.log('Firebase Cloud Messaging initialised');
  }

  get isEnabled(): boolean {
    return this.app !== null;
  }

  async send(payload: PushPayload): Promise<PushResult> {
    if (!this.app || payload.tokens.length === 0) {
      return { sent: 0, failed: 0, invalidTokens: [] };
    }

    const message: admin.messaging.MulticastMessage = {
      tokens: payload.tokens,
      notification: { title: payload.title, body: payload.body },
      data: payload.data ?? {},
      android: {
        priority: payload.highPriority ? 'high' : 'normal',
        notification: {
          channelId: payload.highPriority ? 'security' : 'general',
          defaultSound: true,
        },
      },
      apns: {
        headers: {
          'apns-priority': payload.highPriority ? '10' : '5',
          'apns-push-type': 'alert',
        },
        payload: { aps: { sound: 'default', 'interruption-level': payload.highPriority ? 'time-sensitive' : 'active' } },
      },
    };

    try {
      const response = await this.app.messaging().sendEachForMulticast(message);
      const invalidTokens: string[] = [];

      response.responses.forEach((result, index) => {
        if (result.success) return;
        const code = (result.error as { code?: string } | undefined)?.code;
        if (
          code === 'messaging/registration-token-not-registered' ||
          code === 'messaging/invalid-registration-token'
        ) {
          invalidTokens.push(payload.tokens[index]);
        } else {
          this.logger.warn(`Push failed: ${code ?? 'unknown'}`);
        }
      });

      return {
        sent: response.successCount,
        failed: response.failureCount,
        invalidTokens,
      };
    } catch (error) {
      this.logger.error(`Push delivery error: ${(error as Error).message}`);
      return { sent: 0, failed: payload.tokens.length, invalidTokens: [] };
    }
  }
}
