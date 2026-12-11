import { Module } from '@nestjs/common';
import { AutomationsService } from './automations.service';
import { FlowService } from './flow.service';
import { AutomationsController } from './automations.controller';

@Module({
  controllers: [AutomationsController],
  providers: [AutomationsService, FlowService],
  exports: [AutomationsService, FlowService],
})
export class AutomationsModule {}
