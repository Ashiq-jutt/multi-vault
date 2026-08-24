import { ApiProperty, ApiPropertyOptional } from '@nestjs/swagger';
import { ThemePreference } from '@prisma/client';
import { Transform, Type } from 'class-transformer';
import {
  IsBoolean,
  IsEnum,
  IsHexColor,
  IsIn,
  IsInt,
  IsNotEmpty,
  IsOptional,
  IsString,
  Max,
  MaxLength,
  Min,
} from 'class-validator';

export class UpdateProfileDto {
  @ApiPropertyOptional()
  @IsOptional()
  @IsString()
  @IsNotEmpty()
  @MaxLength(80)
  @Transform(({ value }) => String(value).trim())
  displayName?: string;

  @ApiPropertyOptional()
  @IsOptional()
  @IsString()
  @MaxLength(120)
  avatarKey?: string;

  @ApiPropertyOptional({ example: 'en' })
  @IsOptional()
  @IsString()
  @MaxLength(10)
  locale?: string;
}

export class UpdatePreferencesDto {
  @ApiPropertyOptional({ enum: ThemePreference })
  @IsOptional()
  @IsEnum(ThemePreference)
  theme?: ThemePreference;

  @ApiPropertyOptional()
  @IsOptional()
  @IsHexColor()
  accentColor?: string;

  @ApiPropertyOptional({ enum: ['grid', 'list'] })
  @IsOptional()
  @IsIn(['grid', 'list'])
  defaultViewMode?: string;

  @ApiPropertyOptional({ enum: ['recent', 'name', 'created', 'manual'] })
  @IsOptional()
  @IsIn(['recent', 'name', 'created', 'manual'])
  defaultSort?: string;

  @ApiPropertyOptional()
  @IsOptional()
  @IsBoolean()
  hapticsEnabled?: boolean;

  @ApiPropertyOptional()
  @IsOptional()
  @IsBoolean()
  reduceMotion?: boolean;

  @ApiPropertyOptional({ description: 'Opts out of anonymous product analytics' })
  @IsOptional()
  @IsBoolean()
  analyticsOptOut?: boolean;

  @ApiPropertyOptional({ description: 'Blocks screenshots on sensitive screens where the OS allows it' })
  @IsOptional()
  @IsBoolean()
  screenshotProtect?: boolean;

  @ApiPropertyOptional({ description: '0 locks immediately', minimum: 0, maximum: 3600 })
  @IsOptional()
  @Type(() => Number)
  @IsInt()
  @Min(0)
  @Max(3600)
  autoLockSeconds?: number;

  @ApiPropertyOptional()
  @IsOptional()
  @IsBoolean()
  lockOnBackground?: boolean;

  @ApiPropertyOptional()
  @IsOptional()
  @IsBoolean()
  lockAfterRestart?: boolean;

  @ApiPropertyOptional()
  @IsOptional()
  @IsBoolean()
  biometricUnlock?: boolean;

  @ApiPropertyOptional({ description: 'Enables end-to-end encrypted session sync (Pro)' })
  @IsOptional()
  @IsBoolean()
  encryptedSyncOptIn?: boolean;
}

export class DeleteAccountDto {
  @ApiProperty()
  @IsString()
  @IsNotEmpty()
  password!: string;

  @ApiPropertyOptional({ description: 'Required when 2FA is enabled' })
  @IsOptional()
  @IsString()
  @MaxLength(20)
  mfaCode?: string;
}
