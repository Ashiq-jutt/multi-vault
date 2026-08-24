import { ApiProperty, ApiPropertyOptional } from '@nestjs/swagger';
import { Transform } from 'class-transformer';
import {
  ArrayMaxSize,
  ArrayNotEmpty,
  IsArray,
  IsBoolean,
  IsHexColor,
  IsNotEmpty,
  IsOptional,
  IsString,
  IsUUID,
  MaxLength,
} from 'class-validator';

export class CreateSpaceDto {
  @ApiProperty({ example: 'Clients' })
  @IsString()
  @IsNotEmpty()
  @MaxLength(60)
  @Transform(({ value }) => String(value).trim())
  name!: string;

  @ApiPropertyOptional({ example: 'briefcase' })
  @IsOptional()
  @IsString()
  @MaxLength(60)
  iconKey?: string;

  @ApiPropertyOptional({ example: '#5B5BD6' })
  @IsOptional()
  @IsHexColor()
  color?: string;
}

export class UpdateSpaceDto {
  @ApiPropertyOptional()
  @IsOptional()
  @IsString()
  @IsNotEmpty()
  @MaxLength(60)
  @Transform(({ value }) => String(value).trim())
  name?: string;

  @ApiPropertyOptional()
  @IsOptional()
  @IsString()
  @MaxLength(60)
  iconKey?: string;

  @ApiPropertyOptional()
  @IsOptional()
  @IsHexColor()
  color?: string;

  @ApiPropertyOptional()
  @IsOptional()
  @IsBoolean()
  isFavorite?: boolean;
}

export class ReorderSpacesDto {
  @ApiProperty({ type: [String], description: 'Space ids in their new display order' })
  @IsArray()
  @ArrayNotEmpty()
  @ArrayMaxSize(200)
  // Version-agnostic on purpose: MultiVault issues UUIDv7 ids, which
  // @IsUUID('4') would reject.
  @IsUUID(undefined, { each: true })
  orderedIds!: string[];
}

export class DeleteSpaceQueryDto {
  @ApiPropertyOptional({
    description: 'Space to move this space instances into. Defaults to the default space.',
  })
  @IsOptional()
  @IsUUID()
  reassignTo?: string;
}
