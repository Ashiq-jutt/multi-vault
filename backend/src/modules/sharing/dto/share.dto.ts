import { ApiProperty, ApiPropertyOptional } from '@nestjs/swagger';
import { SharePermission } from '@prisma/client';
import { Transform, Type } from 'class-transformer';
import {
  IsBase64,
  IsBoolean,
  IsEmail,
  IsEnum,
  IsInt,
  IsNotEmpty,
  IsOptional,
  IsString,
  IsUUID,
  Max,
  MaxLength,
  Min,
} from 'class-validator';

export class CreateShareDto {
  @ApiProperty()
  @IsUUID()
  instanceId!: string;

  @ApiPropertyOptional({ description: 'Recipient MultiVault email. Omit for a link share.' })
  @IsOptional()
  @IsEmail()
  @MaxLength(254)
  @Transform(({ value }) => String(value).trim().toLowerCase())
  recipientEmail?: string;

  @ApiProperty({ enum: SharePermission, default: SharePermission.USE })
  @IsEnum(SharePermission)
  permission: SharePermission = SharePermission.USE;

  @ApiProperty({ minimum: 1, maximum: 720, description: 'Expiry in hours (max 30 days)' })
  @Type(() => Number)
  @IsInt()
  @Min(1)
  @Max(720)
  expiresInHours!: number;

  @ApiPropertyOptional({ minimum: 1, maximum: 100 })
  @IsOptional()
  @Type(() => Number)
  @IsInt()
  @Min(1)
  @Max(100)
  maxUses?: number;

  @ApiPropertyOptional({
    description:
      'Include an end-to-end encrypted session blob re-wrapped to the recipient. ' +
      'Requires the Team plan on both accounts.',
  })
  @IsOptional()
  @IsBoolean()
  includeSession?: boolean;

  @ApiPropertyOptional({ description: 'Session key sealed to the recipient public key (base64)' })
  @IsOptional()
  @IsBase64()
  @MaxLength(1000)
  wrappedKey?: string;

  @ApiPropertyOptional()
  @IsOptional()
  @IsString()
  @MaxLength(300)
  message?: string;
}

export class RedeemShareDto {
  @ApiProperty()
  @IsString()
  @IsNotEmpty()
  @MaxLength(200)
  inviteToken!: string;
}
