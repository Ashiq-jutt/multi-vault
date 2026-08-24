import { Logger } from '@nestjs/common';
import { ConfigService } from '@nestjs/config';
import { JwtService } from '@nestjs/jwt';
import {
  OnGatewayConnection,
  OnGatewayDisconnect,
  WebSocketGateway,
  WebSocketServer,
} from '@nestjs/websockets';
import { Server, Socket } from 'socket.io';
import { RedisService } from '../../infra/redis/redis.service';
import { REVOKED_TOKEN_PREFIX } from '../../common/constants/cache-keys';
import { AccessTokenPayload } from '../../common/types/authenticated-user';

type AuthedSocket = Socket & { data: { userId?: string; deviceId?: string; sessionId?: string } };

/**
 * Realtime channel for cross-device coordination.
 *
 * It carries notifications *that* something changed — never the changed data
 * itself — so a socket is not a second, weaker path to a user's content.
 */
@WebSocketGateway({
  namespace: '/realtime',
  cors: { origin: true, credentials: true },
  transports: ['websocket'],
})
export class RealtimeGateway implements OnGatewayConnection, OnGatewayDisconnect {
  private readonly logger = new Logger(RealtimeGateway.name);

  @WebSocketServer()
  server!: Server;

  constructor(
    private readonly jwt: JwtService,
    private readonly config: ConfigService,
    private readonly redis: RedisService,
  ) {}

  async handleConnection(client: AuthedSocket) {
    const token =
      (client.handshake.auth?.token as string | undefined) ??
      (client.handshake.headers.authorization as string | undefined)?.replace(/^Bearer /i, '');

    if (!token) {
      client.disconnect(true);
      return;
    }

    try {
      const payload = await this.jwt.verifyAsync<AccessTokenPayload>(token, {
        publicKey: this.config.getOrThrow<string>('auth.jwtPublicKey'),
        algorithms: ['RS256'],
        issuer: this.config.getOrThrow<string>('auth.jwtIssuer'),
        audience: this.config.getOrThrow<string>('auth.jwtAudience'),
      });

      // The socket honours the same deny-list as the REST guard, so a revoked
      // session cannot keep a long-lived channel open.
      if (await this.redis.client.exists(`${REVOKED_TOKEN_PREFIX}${payload.sid}`)) {
        client.disconnect(true);
        return;
      }

      client.data.userId = payload.sub;
      client.data.deviceId = payload.did;
      client.data.sessionId = payload.sid;

      await client.join(`user:${payload.sub}`);
      await client.join(`device:${payload.did}`);
    } catch {
      client.disconnect(true);
    }
  }

  handleDisconnect(client: AuthedSocket) {
    if (client.data.userId) {
      this.logger.debug(`Socket disconnected for user ${client.data.userId}`);
    }
  }

  /** Broadcasts to every device of a user, optionally skipping the originating one. */
  emitToUser(userId: string, event: string, payload: unknown, exceptDeviceId?: string) {
    const room = this.server.to(`user:${userId}`);
    if (exceptDeviceId) {
      room.except(`device:${exceptDeviceId}`).emit(event, payload);
    } else {
      room.emit(event, payload);
    }
  }

  emitToDevice(deviceId: string, event: string, payload: unknown) {
    this.server.to(`device:${deviceId}`).emit(event, payload);
  }

  /** Tells a device its session was revoked so it can clear tokens immediately. */
  notifySessionRevoked(deviceId: string, reason: string) {
    this.emitToDevice(deviceId, 'session.revoked', { reason, at: new Date().toISOString() });
  }
}
