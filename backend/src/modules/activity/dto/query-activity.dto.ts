import { ApiPropertyOptional } from '@nestjs/swagger';
import { ActivityCategory, ActivitySeverity } from '@prisma/client';
import { IsEnum, IsISO8601, IsOptional, IsString, IsUUID, MaxLength } from 'class-validator';
import { PaginationQueryDto } from '../../../common/dto/pagination.dto';

export class QueryActivityDto extends PaginationQueryDto {
  @ApiPropertyOptional({ enum: ActivityCategory })
  @IsOptional()
  @IsEnum(ActivityCategory)
  category?: ActivityCategory;

  @ApiPropertyOptional({ enum: ActivitySeverity })
  @IsOptional()
  @IsEnum(ActivitySeverity)
  severity?: ActivitySeverity;

  @ApiPropertyOptional({ example: 'instance.launched' })
  @IsOptional()
  @IsString()
  @MaxLength(60)
  type?: string;

  @ApiPropertyOptional()
  @IsOptional()
  @IsUUID()
  instanceId?: string;

  @ApiPropertyOptional({ description: 'Free-text search over title and description' })
  @IsOptional()
  @IsString()
  @MaxLength(120)
  q?: string;

  @ApiPropertyOptional({ example: '2026-08-01T00:00:00.000Z' })
  @IsOptional()
  @IsISO8601()
  from?: string;

  @ApiPropertyOptional({ example: '2026-08-24T23:59:59.000Z' })
  @IsOptional()
  @IsISO8601()
  to?: string;
}
