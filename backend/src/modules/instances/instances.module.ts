import { Module } from '@nestjs/common';
import { ServicesModule } from '../services/services.module';
import { SpacesModule } from '../spaces/spaces.module';
import { InstancesController } from './instances.controller';
import { InstancesService } from './instances.service';

@Module({
  imports: [ServicesModule, SpacesModule],
  controllers: [InstancesController],
  providers: [InstancesService],
  exports: [InstancesService],
})
export class InstancesModule {}
