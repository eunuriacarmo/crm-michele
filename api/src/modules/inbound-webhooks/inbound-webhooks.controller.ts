import {
  Controller, Get, Post, Patch, Delete, Body, Param, Query, HttpCode, HttpStatus, SetMetadata,
} from '@nestjs/common';
import { SkipThrottle } from '@nestjs/throttler';
import { InboundWebhooksService } from './inbound-webhooks.service';
import { CreateInboundWebhookDto, UpdateInboundWebhookDto } from './dto/inbound-webhook.dto';
import { CurrentOrg } from '../../common/decorators/current-user.decorator';
import { Roles } from '../../common/decorators/roles.decorator';
import { IS_PUBLIC_KEY } from '../../common/decorators/public.decorator';

/** Gerenciamento: precisa estar logado como ADMIN. */
@Controller('inbound-webhooks')
export class InboundWebhooksController {
  constructor(private readonly service: InboundWebhooksService) {}

  @Post() @Roles('ADMIN')
  create(@CurrentOrg() orgId: string, @Body() dto: CreateInboundWebhookDto) {
    return this.service.create(orgId, dto);
  }

  @Get() @Roles('ADMIN')
  findAll(@CurrentOrg() orgId: string) {
    return this.service.findAll(orgId);
  }

  @Patch(':id') @Roles('ADMIN')
  update(@CurrentOrg() orgId: string, @Param('id') id: string, @Body() dto: UpdateInboundWebhookDto) {
    return this.service.update(orgId, id, dto);
  }

  @Delete(':id') @Roles('ADMIN')
  remove(@CurrentOrg() orgId: string, @Param('id') id: string) {
    return this.service.remove(orgId, id);
  }

  @Get(':id/logs') @Roles('ADMIN')
  logs(@CurrentOrg() orgId: string, @Param('id') id: string, @Query('limit') limit?: string) {
    return this.service.logs(orgId, id, limit ? Number(limit) : 30);
  }
}

/** Endereço público que as outras plataformas chamam. O token na URL é o segredo. */
@Controller('hooks')
@SetMetadata(IS_PUBLIC_KEY, true)
@SkipThrottle()
export class HooksReceiverController {
  constructor(private readonly service: InboundWebhooksService) {}

  @Post(':token')
  @HttpCode(HttpStatus.OK)
  receive(@Param('token') token: string, @Body() body: unknown) {
    return this.service.receive(token, body);
  }
}
