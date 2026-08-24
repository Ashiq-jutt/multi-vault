import { ApiProperty, ApiPropertyOptional } from '@nestjs/swagger';
import { BackupType } from '@prisma/client';
import { Type } from 'class-transformer';
import {
  IsBase64,
  IsBoolean,
  IsEnum,
  IsIn,
  IsInt,
  IsNotEmpty,
  IsOptional,
  IsString,
  Max,
  MaxLength,
  Min,
} from 'class-validator';

export class CreateBackupDto {
  @ApiPropertyOptional({ enum: BackupType, default: BackupType.MANUAL })
  @IsOptional()
  @IsEnum(BackupType)
  type?: BackupType;

  @ApiProperty({ description: 'Base64 ciphertext produced on the device' })
  @IsBase64()
  @MaxLength(14_000_000)
  payload!: string;

  @ApiProperty({ description: 'SHA-256 of the plaintext, computed on-device' })
  @IsString()
  @MaxLength(64)
  checksum!: string;

  @ApiProperty({ description: 'Item counts for the backup card', example: { spaces: 6, instances: 24 } })
  @IsOptional()
  itemCounts?: Record<string, number>;

  @ApiPropertyOptional()
  @IsOptional()
  @IsString()
  @MaxLength(40)
  appVersion?: string;
}

export class RestoreBackupDto {
  @ApiProperty({ enum: ['merge', 'replace'], default: 'merge' })
  @IsIn(['merge', 'replace'])
  strategy: 'merge' | 'replace' = 'merge';
}

export class UpdateBackupSettingsDto {
  @ApiPropertyOptional()
  @IsOptional()
  @IsBoolean()
  autoBackupEnabled?: boolean;

  @ApiPropertyOptional({ enum: ['daily', 'weekly', 'monthly'] })
  @IsOptional()
  @IsIn(['daily', 'weekly', 'monthly'])
  frequency?: 'daily' | 'weekly' | 'monthly';

  @ApiPropertyOptional({ minimum: 7, maximum: 365 })
  @IsOptional()
  @Type(() => Number)
  @IsInt()
  @Min(7)
  @Max(365)
  retentionDays?: number;
}
