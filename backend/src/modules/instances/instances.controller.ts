import {
  Body,
  Controller,
  Delete,
  Get,
  Param,
  ParseUUIDPipe,
  Patch,
  Post,
  Query,
} from '@nestjs/common';
import { ApiOperation, ApiTags } from '@nestjs/swagger';
import { Type } from 'class-transformer';
import { IsInt, IsOptional, Max, Min } from 'class-validator';
import { CurrentUser } from '../../common/decorators/current-user.decorator';
import { Ctx, RequestContext } from '../../common/decorators/device-context.decorator';
import { RateLimit } from '../../common/decorators/rate-limit.decorator';
import { InstancesService } from './instances.service';
import {
  CreateInstanceDto,
  DuplicateInstanceDto,
  InstanceSettingsDto,
  QueryInstancesDto,
  RecordLaunchesDto,
  ReorderInstancesDto,
  UpdateInstanceDto,
} from './dto/instance.dto';

class RecentQueryDto {
  @IsOptional()
  @Type(() => Number)
  @IsInt()
  @Min(1)
  @Max(30)
  limit = 8;
}

@ApiTags('instances')
@Controller('instances')
export class InstancesController {
  constructor(private readonly instances: InstancesService) {}

  @Get()
  @ApiOperation({ summary: 'List instances with filtering, sorting and cursor paging' })
  list(@CurrentUser('id') userId: string, @Query() query: QueryInstancesDto) {
    return this.instances.list(userId, query);
  }

  @Get('recent')
  @ApiOperation({ summary: 'Recently launched instances for the fast switcher' })
  recent(@CurrentUser('id') userId: string, @Query() query: RecentQueryDto) {
    return this.instances.recent(userId, query.limit);
  }

  @Get('favorites')
  favorites(@CurrentUser('id') userId: string) {
    return this.instances.favorites(userId);
  }

  @Get(':id')
  findOne(@CurrentUser('id') userId: string, @Param('id', ParseUUIDPipe) id: string) {
    return this.instances.findOne(userId, id);
  }

  @Post()
  @RateLimit({ limit: 30, windowSeconds: 60, by: 'user' })
  @ApiOperation({ summary: 'Create an isolated instance for a service or custom website' })
  create(
    @CurrentUser('id') userId: string,
    @Body() dto: CreateInstanceDto,
    @Ctx() ctx: RequestContext,
  ) {
    return this.instances.create(userId, dto, ctx);
  }

  @Post(':id/duplicate')
  @ApiOperation({
    summary: 'Copy an instance configuration',
    description: 'Session data is never copied — the new instance requires its own sign-in.',
  })
  duplicate(
    @CurrentUser('id') userId: string,
    @Param('id', ParseUUIDPipe) id: string,
    @Body() dto: DuplicateInstanceDto,
    @Ctx() ctx: RequestContext,
  ) {
    return this.instances.duplicate(userId, id, dto, ctx);
  }

  @Patch(':id')
  update(
    @CurrentUser('id') userId: string,
    @Param('id', ParseUUIDPipe) id: string,
    @Body() dto: UpdateInstanceDto,
    @Ctx() ctx: RequestContext,
  ) {
    return this.instances.update(userId, id, dto, ctx);
  }

  @Patch(':id/settings')
  updateSettings(
    @CurrentUser('id') userId: string,
    @Param('id', ParseUUIDPipe) id: string,
    @Body() dto: InstanceSettingsDto,
  ) {
    return this.instances.updateSettings(userId, id, dto);
  }

  @Post(':id/archive')
  archive(
    @CurrentUser('id') userId: string,
    @Param('id', ParseUUIDPipe) id: string,
    @Ctx() ctx: RequestContext,
  ) {
    return this.instances.setArchived(userId, id, true, ctx);
  }

  @Post(':id/unarchive')
  unarchive(
    @CurrentUser('id') userId: string,
    @Param('id', ParseUUIDPipe) id: string,
    @Ctx() ctx: RequestContext,
  ) {
    return this.instances.setArchived(userId, id, false, ctx);
  }

  @Post(':id/clear-session')
  @ApiOperation({ summary: 'Delete the server-side encrypted session backup for an instance' })
  clearSession(
    @CurrentUser('id') userId: string,
    @Param('id', ParseUUIDPipe) id: string,
    @Ctx() ctx: RequestContext,
  ) {
    return this.instances.clearSessionBackup(userId, id, ctx);
  }

  @Delete(':id')
  @ApiOperation({ summary: 'Delete an instance and state exactly what was removed' })
  remove(
    @CurrentUser('id') userId: string,
    @Param('id', ParseUUIDPipe) id: string,
    @Ctx() ctx: RequestContext,
  ) {
    return this.instances.remove(userId, id, ctx);
  }

  @Post('launches')
  @RateLimit({ limit: 120, windowSeconds: 60, by: 'user' })
  @ApiOperation({ summary: 'Record launches (batched, replayed from the offline queue)' })
  recordLaunches(
    @CurrentUser('id') userId: string,
    @Body() dto: RecordLaunchesDto,
    @Ctx() ctx: RequestContext,
  ) {
    return this.instances.recordLaunches(userId, dto.instanceIds, ctx);
  }

  @Post('reorder')
  reorder(@CurrentUser('id') userId: string, @Body() dto: ReorderInstancesDto) {
    return this.instances.reorder(userId, dto);
  }
}
