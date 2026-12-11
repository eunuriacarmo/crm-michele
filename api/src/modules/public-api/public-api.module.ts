import { Module } from '@nestjs/common';
import { PublicApiController } from './public-api.controller';
import { ApiKeysModule } from '../api-keys/api-keys.module';
import { LeadTrackingModule } from '../lead-tracking/lead-tracking.module';
import { AutomationsModule } from '../automations/automations.module';

@Module({
  imports: [ApiKeysModule, LeadTrackingModule, AutomationsModule],
  controllers: [PublicApiController],
})
export class PublicApiModule {}
