import { Injectable, InternalServerErrorException } from '@nestjs/common';
import { ConfigService } from '@nestjs/config';
import * as argon2 from 'argon2';
import {
  createCipheriv,
  createDecipheriv,
  createHash,
  randomBytes,
  timingSafeEqual,
} from 'node:crypto';

const ARGON2_OPTIONS: argon2.Options = {
  type: argon2.argon2id,
  memoryCost: 65536, // 64 MiB
  timeCost: 3,
  parallelism: 4,
};

/**
 * All symmetric crypto used by the API.
 *
 * What this class deliberately CANNOT do: decrypt a user's session vault. Those
 * blobs are encrypted on the device with a key derived from the user's own
 * passphrase, which never reaches the server. See docs/05-security.md §3.
 */
@Injectable()
export class CryptoService {
  private readonly pepper: string;
  private readonly dataKey: Buffer;

  constructor(config: ConfigService) {
    this.pepper = config.getOrThrow<string>('auth.passwordPepper');
    const hex = config.getOrThrow<string>('crypto.dataEncryptionKey');
    this.dataKey = Buffer.from(hex, 'hex');
    if (this.dataKey.length !== 32) {
      throw new InternalServerErrorException(
        'DATA_ENCRYPTION_KEY must decode to exactly 32 bytes',
      );
    }
  }

  // ---- passwords -----------------------------------------------------------

  async hashPassword(password: string): Promise<string> {
    return argon2.hash(this.peppered(password), ARGON2_OPTIONS);
  }

  async verifyPassword(hash: string, password: string): Promise<boolean> {
    try {
      return await argon2.verify(hash, this.peppered(password));
    } catch {
      return false;
    }
  }

  /** Whether a stored hash was produced with weaker parameters and should be upgraded. */
  needsRehash(hash: string): boolean {
    return argon2.needsRehash(hash, ARGON2_OPTIONS);
  }

  private peppered(password: string): string {
    return `${password}${this.pepper}`;
  }

  // ---- opaque tokens -------------------------------------------------------

  /** Cryptographically-random URL-safe token (refresh tokens, share invites). */
  generateToken(bytes = 32): string {
    return randomBytes(bytes).toString('base64url');
  }

  /** Refresh/invite tokens are stored only as a SHA-256 digest. */
  hashToken(token: string): string {
    return createHash('sha256').update(token).digest('hex');
  }

  /** Constant-time comparison for anything secret. */
  safeEqual(a: string, b: string): boolean {
    const bufA = Buffer.from(a);
    const bufB = Buffer.from(b);
    if (bufA.length !== bufB.length) return false;
    return timingSafeEqual(bufA, bufB);
  }

  /** Argon2id hash for MFA recovery codes — they are low-entropy, so a fast hash is unsafe. */
  async hashRecoveryCode(code: string): Promise<string> {
    return argon2.hash(code.toUpperCase().replace(/[^A-Z0-9]/g, ''), ARGON2_OPTIONS);
  }

  async verifyRecoveryCode(hash: string, code: string): Promise<boolean> {
    try {
      return await argon2.verify(hash, code.toUpperCase().replace(/[^A-Z0-9]/g, ''));
    } catch {
      return false;
    }
  }

  // ---- envelope encryption (MFA secrets at rest) --------------------------

  /**
   * AES-256-GCM. Output: `v1.<iv>.<authTag>.<ciphertext>`, all base64url.
   * The version prefix lets us rotate algorithms without a migration outage.
   */
  encrypt(plaintext: string): string {
    const iv = randomBytes(12);
    const cipher = createCipheriv('aes-256-gcm', this.dataKey, iv);
    const ciphertext = Buffer.concat([cipher.update(plaintext, 'utf8'), cipher.final()]);
    const authTag = cipher.getAuthTag();
    return [
      'v1',
      iv.toString('base64url'),
      authTag.toString('base64url'),
      ciphertext.toString('base64url'),
    ].join('.');
  }

  decrypt(payload: string): string {
    const [version, ivB64, tagB64, dataB64] = payload.split('.');
    if (version !== 'v1' || !ivB64 || !tagB64 || !dataB64) {
      throw new InternalServerErrorException('Malformed ciphertext envelope');
    }
    const decipher = createDecipheriv(
      'aes-256-gcm',
      this.dataKey,
      Buffer.from(ivB64, 'base64url'),
    );
    decipher.setAuthTag(Buffer.from(tagB64, 'base64url'));
    return Buffer.concat([
      decipher.update(Buffer.from(dataB64, 'base64url')),
      decipher.final(),
    ]).toString('utf8');
  }

  // ---- misc ---------------------------------------------------------------

  sha256(input: string | Buffer): string {
    return createHash('sha256').update(input).digest('hex');
  }

  randomBytes(size: number): Buffer {
    return randomBytes(size);
  }

  /** Per-user salt handed to the client for E2EE key derivation. */
  generateVaultSalt(): Buffer {
    return randomBytes(16);
  }

  /** Human-transcribable recovery codes: 10 groups of `XXXX-XXXX`. */
  generateRecoveryCodes(count = 10): string[] {
    const alphabet = 'ABCDEFGHJKLMNPQRSTUVWXYZ23456789'; // no I/O/0/1
    const codes: string[] = [];
    for (let i = 0; i < count; i++) {
      const bytes = randomBytes(8);
      const chars = Array.from(bytes, (b) => alphabet[b % alphabet.length]);
      codes.push(`${chars.slice(0, 4).join('')}-${chars.slice(4).join('')}`);
    }
    return codes;
  }
}
