import { ApiProperty, ApiPropertyOptional } from '@nestjs/swagger';
import { UserAgentMode } from '@prisma/client';
import { Transform, Type } from 'class-transformer';
import {
  ArrayMaxSize,
  ArrayNotEmpty,
  IsArray,
  IsBoolean,
  IsEnum,
  IsHexColor,
  IsIn,
  IsInt,
  IsNotEmpty,
  IsOptional,
  IsString,
  IsUUID,
  IsUrl,
  Max,
  MaxLength,
  Min,
  ValidateNested,
} from 'class-validator';
import { PaginationQueryDto } from '../../../common/dto/pagination.dto';

const toBool = ({ value }: { value: unknown }) => value === true || value === 'true';

export class InstanceSettingsDto {
  @ApiPropertyOptional({ enum: UserAgentMode })
  @IsOptional()
  @IsEnum(UserAgentMode)
  userAgentMode?: UserAgentMode;

  @ApiPropertyOptional()
  @IsOptional()
  @IsString()
  @MaxLength(500)
  customUserAgent?: string;

  @ApiPropertyOptional()
  @IsOptional()
  @IsBoolean()
  desktopMode?: boolean;

  @ApiPropertyOptional()
  @IsOptional()
  @IsBoolean()
  javascriptEnabled?: boolean;

  @ApiPropertyOptional()
  @IsOptional()
  @IsBoolean()
  mediaAutoplay?: boolean;

  @ApiPropertyOptional()
  @IsOptional()
  @IsBoolean()
  blockThirdPartyCookies?: boolean;

  @ApiPropertyOptional()
  @IsOptional()
  @IsBoolean()
  notificationsEnabled?: boolean;

  @ApiPropertyOptional({
    description: 'Wipes this instance local session data when it is closed',
  })
  @IsOptional()
  @IsBoolean()
  clearOnExit?: boolean;

  @ApiPropertyOptional({ description: 'Temporary instance: auto-delete after N days' })
  @IsOptional()
  @Type(() => Number)
  @IsInt()
  @Min(1)
  @Max(365)
  autoDeleteAfterDays?: number;

  @ApiPropertyOptional({ description: 'Keeps the container warm for faster switching' })
  @IsOptional()
  @IsBoolean()
  keepWarm?: boolean;

  @ApiPropertyOptional({ minimum: 50, maximum: 200 })
  @IsOptional()
  @Type(() => Number)
  @IsInt()
  @Min(50)
  @Max(200)
  zoomLevel?: number;
}

export class CreateInstanceDto {
  @ApiPropertyOptional({ description: 'Catalog service id. Mutually exclusive with customUrl.' })
  @IsOptional()
  @IsUUID()
  serviceId?: string;

  @ApiPropertyOptional({
    description: 'https:// address for a custom web service. Mutually exclusive with serviceId.',
  })
  @IsOptional()
  @IsUrl(
    { protocols: ['https'], require_protocol: true },
    { message: 'Enter a full https:// address so your session is always encrypted.' },
  )
  @MaxLength(2000)
  customUrl?: string;

  @ApiProperty({ example: 'Work' })
  @IsString()
  @IsNotEmpty()
  @MaxLength(80)
  @Transform(({ value }) => String(value).trim())
  label!: string;

  @ApiPropertyOptional({ example: 'priya@company.com', description: 'A user-chosen note, not a credential' })
  @IsOptional()
  @IsString()
  @MaxLength(80)
  @Transform(({ value }) => String(value).trim())
  accountLabel?: string;

  @ApiPropertyOptional()
  @IsOptional()
  @IsString()
  @MaxLength(60)
  iconKey?: string;

  @ApiPropertyOptional()
  @IsOptional()
  @IsHexColor()
  accentColor?: string;

  @ApiPropertyOptional()
  @IsOptional()
  @IsUUID()
  spaceId?: string;

  @ApiPropertyOptional()
  @IsOptional()
  @IsBoolean()
  isFavorite?: boolean;

  @ApiPropertyOptional({ description: 'Hides this instance from the main dashboard' })
  @IsOptional()
  @IsBoolean()
  isPrivate?: boolean;

  @ApiPropertyOptional({ description: 'Requires Face ID / fingerprint before launching' })
  @IsOptional()
  @IsBoolean()
  requiresBiometric?: boolean;

  @ApiPropertyOptional({ type: InstanceSettingsDto })
  @IsOptional()
  @ValidateNested()
  @Type(() => InstanceSettingsDto)
  settings?: InstanceSettingsDto;
}

export class UpdateInstanceDto {
  @ApiPropertyOptional()
  @IsOptional()
  @IsString()
  @IsNotEmpty()
  @MaxLength(80)
  @Transform(({ value }) => String(value).trim())
  label?: string;

  @ApiPropertyOptional()
  @IsOptional()
  @IsString()
  @MaxLength(80)
  accountLabel?: string;

  @ApiPropertyOptional()
  @IsOptional()
  @IsString()
  @MaxLength(60)
  iconKey?: string;

  @ApiPropertyOptional()
  @IsOptional()
  @IsHexColor()
  accentColor?: string;

  @ApiPropertyOptional()
  @IsOptional()
  @IsUUID()
  spaceId?: string;

  @ApiPropertyOptional()
  @IsOptional()
  @IsBoolean()
  isFavorite?: boolean;

  @ApiPropertyOptional()
  @IsOptional()
  @IsBoolean()
  isPrivate?: boolean;

  @ApiPropertyOptional()
  @IsOptional()
  @IsBoolean()
  isHidden?: boolean;

  @ApiPropertyOptional()
  @IsOptional()
  @IsBoolean()
  requiresBiometric?: boolean;

  @ApiPropertyOptional({ description: 'Custom web service address (https only)' })
  @IsOptional()
  @IsUrl(
    { protocols: ['https'], require_protocol: true },
    { message: 'Enter a full https:// address so your session is always encrypted.' },
  )
  @MaxLength(2000)
  customUrl?: string;
}

export class DuplicateInstanceDto {
  @ApiProperty({ example: 'Client' })
  @IsString()
  @IsNotEmpty()
  @MaxLength(80)
  @Transform(({ value }) => String(value).trim())
  label!: string;

  @ApiPropertyOptional()
  @IsOptional()
  @IsUUID()
  spaceId?: string;
}

export class QueryInstancesDto extends PaginationQueryDto {
  @ApiPropertyOptional()
  @IsOptional()
  @IsUUID()
  spaceId?: string;

  @ApiPropertyOptional()
  @IsOptional()
  @IsUUID()
  serviceId?: string;

  @ApiPropertyOptional()
  @IsOptional()
  @Transform(toBool)
  @IsBoolean()
  favorite?: boolean;

  @ApiPropertyOptional({ default: false })
  @IsOptional()
  @Transform(toBool)
  @IsBoolean()
  archived?: boolean;

  @ApiPropertyOptional({ description: 'Include instances the user marked private' })
  @IsOptional()
  @Transform(toBool)
  @IsBoolean()
  includeHidden?: boolean;

  @ApiPropertyOptional()
  @IsOptional()
  @IsString()
  @MaxLength(80)
  q?: string;

  @ApiPropertyOptional({ enum: ['recent', 'name', 'created', 'manual'], default: 'manual' })
  @IsOptional()
  @IsIn(['recent', 'name', 'created', 'manual'])
  sort?: 'recent' | 'name' | 'created' | 'manual' = 'manual';
}

export class ReorderInstancesDto {
  @ApiProperty({ type: [String] })
  @IsArray()
  @ArrayNotEmpty()
  @ArrayMaxSize(500)
  // Version-agnostic on purpose: MultiVault issues UUIDv7 ids, which
  // @IsUUID('4') would reject.
  @IsUUID(undefined, { each: true })
  orderedIds!: string[];
}

/** Offline-queued launch records replayed in one call when connectivity returns. */
export class RecordLaunchesDto {
  @ApiProperty({ type: [String], description: 'Instance ids that were launched' })
  @IsArray()
  @ArrayNotEmpty()
  @ArrayMaxSize(200)
  // Version-agnostic on purpose: MultiVault issues UUIDv7 ids, which
  // @IsUUID('4') would reject.
  @IsUUID(undefined, { each: true })
  instanceIds!: string[];
}
