import { ApiProperty, ApiPropertyOptional } from '@nestjs/swagger';
import { SyncEntity, SyncOperation } from '../sync.types';
import { Type } from 'class-transformer';
import {
  ArrayMaxSize,
  IsArray,
  IsBase64,
  IsEnum,
  IsISO8601,
  IsInt,
  IsNotEmpty,
  IsObject,
  IsOptional,
  IsString,
  IsUUID,
  MaxLength,
  Min,
  ValidateNested,
} from 'class-validator';

export class SyncPullQueryDto {
  @ApiPropertyOptional({ description: 'ISO timestamp cursor from the previous pull' })
  @IsOptional()
  @IsISO8601()
  since?: string;
}

export class SyncMutationDto {
  @ApiProperty({ enum: SyncEntity })
  @IsEnum(SyncEntity)
  entity!: SyncEntity;

  @ApiProperty({ enum: SyncOperation })
  @IsEnum(SyncOperation)
  op!: SyncOperation;

  @ApiProperty()
  @IsUUID()
  id!: string;

  @ApiProperty({ description: 'Row version the client last observed; drives conflict detection' })
  @IsInt()
  @Min(0)
  baseVersion!: number;

  @ApiPropertyOptional({ description: 'Changed fields only' })
  @IsOptional()
  @IsObject()
  payload?: Record<string, unknown>;

  @ApiProperty({ description: 'Client-side timestamp of the change' })
  @IsISO8601()
  changedAt!: string;
}

export class SyncPushDto {
  @ApiProperty({ type: [SyncMutationDto] })
  @IsArray()
  @ArrayMaxSize(500)
  @ValidateNested({ each: true })
  @Type(() => SyncMutationDto)
  mutations!: SyncMutationDto[];
}

/**
 * Opt-in encrypted session vault upload.
 *
 * The server receives ciphertext and nothing else. There is no field here for a
 * key, a passphrase, or a plaintext cookie — by design.
 */
export class UploadSessionBlobDto {
  @ApiProperty()
  @IsUUID()
  instanceId!: string;

  @ApiProperty({ description: 'Base64 XChaCha20-Poly1305 ciphertext produced on-device' })
  @IsBase64()
  @MaxLength(2_000_000)
  ciphertext!: string;

  @ApiProperty({ description: 'Base64 24-byte nonce' })
  @IsBase64()
  @MaxLength(64)
  nonce!: string;

  @ApiProperty({ example: 'xchacha20poly1305' })
  @IsString()
  @IsNotEmpty()
  @MaxLength(40)
  algorithm!: string;

  @ApiProperty({ description: 'KDF parameters so another device can derive the same key' })
  @IsObject()
  keyDerivation!: Record<string, unknown>;

  @ApiProperty({ description: 'SHA-256 of the plaintext, computed on-device' })
  @IsString()
  @MaxLength(64)
  checksum!: string;
}
