import { Module } from '@nestjs/common';
import { InboundWebhooksService } from './inbound-webhooks.service';
import { InboundWebhooksController, HooksReceiverController } from './inbound-webhooks.controller';
import { AutomationsModule } from '../automations/automations.module';

@Module({
  imports: [AutomationsModule],
  controllers: [InboundWebhooksController, HooksReceiverController],
  providers: [InboundWebhooksService],
})
export class InboundWebhooksModule {}
