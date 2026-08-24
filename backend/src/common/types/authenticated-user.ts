import { SubscriptionPlan } from '@prisma/client';

/** The principal attached to every authenticated request by JwtAuthGuard. */
export type AuthenticatedUser = {
  id: string;
  email: string;
  sessionId: string;
  deviceId: string;
  plan: SubscriptionPlan;
  tokenId: string;
};

/** JWT claims issued by AuthService. */
export type AccessTokenPayload = {
  sub: string;
  email: string;
  sid: string;
  did: string;
  plan: SubscriptionPlan;
  jti: string;
  iat?: number;
  exp?: number;
};
