import { Controller, Get, Query } from '@nestjs/common';
import { ApiOperation, ApiPropertyOptional, ApiTags, ApiProperty } from '@nestjs/swagger';
import { Transform, Type } from 'class-transformer';
import { IsIn, IsInt, IsNotEmpty, IsOptional, IsString, Max, MaxLength, Min } from 'class-validator';
import { CurrentUser } from '../../common/decorators/current-user.decorator';
import { RateLimit } from '../../common/decorators/rate-limit.decorator';
import { SearchService, SearchType } from './search.service';

class SearchQueryDto {
  @ApiProperty({ example: 'work' })
  @IsString()
  @IsNotEmpty()
  @MaxLength(120)
  q!: string;

  @ApiPropertyOptional({ example: 'instance,space', description: 'Comma-separated result types' })
  @IsOptional()
  @Transform(({ value }) =>
    String(value)
      .split(',')
      .map((type) => type.trim())
      .filter(Boolean),
  )
  @IsIn(['instance', 'space', 'service'], { each: true })
  types: SearchType[] = [];

  @ApiPropertyOptional({ default: 10, maximum: 50 })
  @IsOptional()
  @Type(() => Number)
  @IsInt()
  @Min(1)
  @Max(50)
  limit = 10;
}

@ApiTags('search')
@Controller('search')
export class SearchController {
  constructor(private readonly search: SearchService) {}

  @Get()
  @RateLimit({ limit: 60, windowSeconds: 60, by: 'user' })
  @ApiOperation({ summary: 'Instant search across instances, spaces and services' })
  find(@CurrentUser('id') userId: string, @Query() query: SearchQueryDto) {
    return this.search.search(userId, query.q, query.types, query.limit);
  }
}
