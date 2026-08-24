import { Controller, Get, Query } from '@nestjs/common';
import { ApiOperation, ApiTags } from '@nestjs/swagger';
import { Type } from 'class-transformer';
import { IsInt, IsOptional, Max, Min } from 'class-validator';
import { CurrentUser } from '../../common/decorators/current-user.decorator';
import { ActivityService } from './activity.service';
import { QueryActivityDto } from './dto/query-activity.dto';

class SummaryQueryDto {
  @IsOptional()
  @Type(() => Number)
  @IsInt()
  @Min(1)
  @Max(365)
  days = 30;
}

@ApiTags('activity')
@Controller('activity')
export class ActivityController {
  constructor(private readonly activity: ActivityService) {}

  @Get()
  @ApiOperation({ summary: 'Filterable timeline of MultiVault account events' })
  list(@CurrentUser('id') userId: string, @Query() query: QueryActivityDto) {
    return this.activity.list(userId, query);
  }

  @Get('summary')
  @ApiOperation({ summary: 'Event counts by category and severity' })
  summary(@CurrentUser('id') userId: string, @Query() query: SummaryQueryDto) {
    return this.activity.summary(userId, query.days);
  }
}
