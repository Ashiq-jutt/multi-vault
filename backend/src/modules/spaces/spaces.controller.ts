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
import { CurrentUser } from '../../common/decorators/current-user.decorator';
import { Ctx, RequestContext } from '../../common/decorators/device-context.decorator';
import { SpacesService } from './spaces.service';
import {
  CreateSpaceDto,
  DeleteSpaceQueryDto,
  ReorderSpacesDto,
  UpdateSpaceDto,
} from './dto/space.dto';

@ApiTags('spaces')
@Controller('spaces')
export class SpacesController {
  constructor(private readonly spaces: SpacesService) {}

  @Get()
  @ApiOperation({ summary: 'Spaces with live instance counts' })
  list(@CurrentUser('id') userId: string) {
    return this.spaces.list(userId);
  }

  @Post()
  create(
    @CurrentUser('id') userId: string,
    @Body() dto: CreateSpaceDto,
    @Ctx() ctx: RequestContext,
  ) {
    return this.spaces.create(userId, dto, ctx);
  }

  @Patch(':id')
  update(
    @CurrentUser('id') userId: string,
    @Param('id', ParseUUIDPipe) id: string,
    @Body() dto: UpdateSpaceDto,
    @Ctx() ctx: RequestContext,
  ) {
    return this.spaces.update(userId, id, dto, ctx);
  }

  @Delete(':id')
  @ApiOperation({ summary: 'Delete a space and move its instances elsewhere' })
  remove(
    @CurrentUser('id') userId: string,
    @Param('id', ParseUUIDPipe) id: string,
    @Query() query: DeleteSpaceQueryDto,
    @Ctx() ctx: RequestContext,
  ) {
    return this.spaces.remove(userId, id, query.reassignTo, ctx);
  }

  @Post('reorder')
  reorder(@CurrentUser('id') userId: string, @Body() dto: ReorderSpacesDto) {
    return this.spaces.reorder(userId, dto);
  }
}
