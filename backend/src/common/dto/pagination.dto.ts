import { ApiPropertyOptional } from '@nestjs/swagger';
import { Type } from 'class-transformer';
import { IsInt, IsOptional, IsString, Max, MaxLength, Min } from 'class-validator';

/** Cursor pagination — stable under concurrent inserts, unlike offset paging. */
export class PaginationQueryDto {
  @ApiPropertyOptional({ default: 25, maximum: 100 })
  @IsOptional()
  @Type(() => Number)
  @IsInt()
  @Min(1)
  @Max(100)
  limit = 25;

  @ApiPropertyOptional({ description: 'Opaque cursor from the previous page' })
  @IsOptional()
  @IsString()
  @MaxLength(200)
  cursor?: string;
}

export class PaginatedResult<T> {
  items!: T[];
  nextCursor!: string | null;
  hasMore!: boolean;

  static from<T>(items: T[], limit: number, toCursor: (item: T) => string): PaginatedResult<T> {
    const hasMore = items.length > limit;
    const page = hasMore ? items.slice(0, limit) : items;
    return {
      items: page,
      hasMore,
      nextCursor: hasMore && page.length ? toCursor(page[page.length - 1]) : null,
    };
  }
}
