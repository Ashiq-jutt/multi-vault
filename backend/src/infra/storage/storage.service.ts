import { Injectable, Logger, OnModuleInit } from '@nestjs/common';
import { ConfigService } from '@nestjs/config';
import {
  DeleteObjectCommand,
  GetObjectCommand,
  PutObjectCommand,
  S3Client,
} from '@aws-sdk/client-s3';
import { createHash } from 'node:crypto';
import { mkdir, readFile, rm, writeFile } from 'node:fs/promises';
import { dirname, join, normalize, resolve } from 'node:path';

/**
 * Blob storage for encrypted backup payloads.
 *
 * Everything written here is already ciphertext produced on the user's device.
 * S3 adds server-side encryption on top, but the confidentiality guarantee does
 * not depend on it — a bucket compromise yields unreadable bytes.
 */
@Injectable()
export class StorageService implements OnModuleInit {
  private readonly logger = new Logger(StorageService.name);
  private readonly provider: string;
  private readonly bucket: string;
  private readonly localRoot: string;
  private s3: S3Client | null = null;

  constructor(private readonly config: ConfigService) {
    this.provider = config.get<string>('storage.provider') ?? 'local';
    this.bucket = config.get<string>('storage.bucket') ?? 'multivault-backups';
    this.localRoot = resolve(config.get<string>('storage.localPath') ?? './uploads');
  }

  onModuleInit() {
    if (this.provider === 's3') {
      this.s3 = new S3Client({ region: this.config.get<string>('storage.region') });
      this.logger.log(`Storage: S3 bucket ${this.bucket}`);
    } else {
      this.logger.warn(
        `Storage: local filesystem at ${this.localRoot}. Use STORAGE_PROVIDER=s3 in production.`,
      );
    }
  }

  async put(key: string, body: Buffer): Promise<{ key: string; checksum: string; size: number }> {
    const checksum = createHash('sha256').update(body).digest('hex');

    if (this.s3) {
      await this.s3.send(
        new PutObjectCommand({
          Bucket: this.bucket,
          Key: key,
          Body: body,
          ServerSideEncryption: 'aws:kms',
          ContentType: 'application/octet-stream',
          Metadata: { checksum },
        }),
      );
    } else {
      const path = this.localPathFor(key);
      await mkdir(dirname(path), { recursive: true });
      await writeFile(path, body);
    }

    return { key, checksum, size: body.byteLength };
  }

  async get(key: string): Promise<Buffer> {
    if (this.s3) {
      const response = await this.s3.send(
        new GetObjectCommand({ Bucket: this.bucket, Key: key }),
      );
      const chunks: Uint8Array[] = [];
      for await (const chunk of response.Body as AsyncIterable<Uint8Array>) {
        chunks.push(chunk);
      }
      return Buffer.concat(chunks);
    }
    return readFile(this.localPathFor(key));
  }

  async delete(key: string): Promise<void> {
    if (this.s3) {
      await this.s3.send(new DeleteObjectCommand({ Bucket: this.bucket, Key: key }));
      return;
    }
    await rm(this.localPathFor(key), { force: true });
  }

  keyFor(userId: string, backupId: string): string {
    return `backups/${userId}/${backupId}.mvbak`;
  }

  /**
   * Resolves a storage key to a path under the storage root, refusing anything
   * that escapes it. Keys are server-generated, but a traversal check here means
   * one future caller passing user input cannot turn into arbitrary file access.
   */
  private localPathFor(key: string): string {
    const path = resolve(join(this.localRoot, normalize(key)));
    if (!path.startsWith(this.localRoot)) {
      throw new Error('Invalid storage key');
    }
    return path;
  }
}
