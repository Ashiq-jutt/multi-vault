import { Controller, Get, Param, Query } from '@nestjs/common';
import { ApiOperation, ApiTags } from '@nestjs/swagger';
import { Platform } from '@prisma/client';
import { IsEnum, IsOptional } from 'class-validator';
import { ApiPropertyOptional } from '@nestjs/swagger';
import { ServicesService } from './services.service';

class ListServicesQueryDto {
  @ApiPropertyOptional({ enum: Platform, description: 'Filters to services supported on this OS' })
  @IsOptional()
  @IsEnum(Platform)
  platform?: Platform;
}

@ApiTags('services')
@Controller('services')
export class ServicesController {
  constructor(private readonly services: ServicesService) {}

  @Get()
  @ApiOperation({
    summary: 'Supported services and their honest isolation capabilities',
    description:
      'Each entry carries isolationLevel and, whenever isolation is not full, a ' +
      'limitationNote that the app must display to the user before they create an instance.',
  })
  list(@Query() query: ListServicesQueryDto) {
    return this.services.list(query.platform);
  }

  @Get(':slug')
  findOne(@Param('slug') slug: string, @Query() query: ListServicesQueryDto) {
    return this.services.findBySlug(slug, query.platform);
  }
}
