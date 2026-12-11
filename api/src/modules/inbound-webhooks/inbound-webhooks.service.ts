import { Injectable, Logger, NotFoundException, BadRequestException } from '@nestjs/common';
import * as crypto from 'crypto';
import { PrismaService } from '../../prisma/prisma.service';
import { AutomationsService } from '../automations/automations.service';
import { FlowService } from '../automations/flow.service';
import { CreateInboundWebhookDto, UpdateInboundWebhookDto } from './dto/inbound-webhook.dto';
import { extractPayload } from './payload-extractor';

@Injectable()
export class InboundWebhooksService {
  private readonly logger = new Logger(InboundWebhooksService.name);

  constructor(
    private readonly prisma: PrismaService,
    private readonly automations: AutomationsService,
    private readonly flows: FlowService,
  ) {}

  // ─── Administração (usuário logado) ────────────────────────

  async create(orgId: string, dto: CreateInboundWebhookDto) {
    const status = await this.prisma.pipelineStatus.findFirst({
      where: { pipelineId: dto.pipelineId, isDefault: true, pipeline: { organizationId: orgId } },
    });
    if (!status) throw new BadRequestException('Funil não encontrado ou sem etapa padrão');

    return this.prisma.inboundWebhook.create({
      data: {
        organizationId: orgId,
        name: dto.name,
        provider: dto.provider ?? 'GENERIC',
        pipelineId: dto.pipelineId,
        tags: dto.tags ?? [],
        token: crypto.randomBytes(24).toString('hex'),
      },
    });
  }

  findAll(orgId: string) {
    return this.prisma.inboundWebhook.findMany({
      where: { organizationId: orgId },
      orderBy: { createdAt: 'desc' },
    });
  }

  private async findOwned(orgId: string, id: string) {
    const hook = await this.prisma.inboundWebhook.findFirst({
      where: { id, organizationId: orgId },
    });
    if (!hook) throw new NotFoundException('Webhook não encontrado');
    return hook;
  }

  async update(orgId: string, id: string, dto: UpdateInboundWebhookDto) {
    await this.findOwned(orgId, id);
    return this.prisma.inboundWebhook.update({
      where: { id },
      data: {
        ...(dto.name !== undefined && { name: dto.name }),
        ...(dto.pipelineId !== undefined && { pipelineId: dto.pipelineId }),
        ...(dto.tags !== undefined && { tags: dto.tags }),
        ...(dto.isActive !== undefined && { isActive: dto.isActive }),
      },
    });
  }

  async remove(orgId: string, id: string) {
    await this.findOwned(orgId, id);
    return this.prisma.inboundWebhook.delete({ where: { id } });
  }

  async logs(orgId: string, id: string, limit = 30) {
    await this.findOwned(orgId, id);
    return this.prisma.inboundWebhookLog.findMany({
      where: { webhookId: id },
      orderBy: { createdAt: 'desc' },
      take: Math.min(limit, 100),
    });
  }

  // ─── Recebimento (público, protegido pelo token na URL) ────

  async receive(token: string, body: unknown) {
    const hook = await this.prisma.inboundWebhook.findFirst({
      where: { token, isActive: true },
    });
    if (!hook) throw new NotFoundException();

    const extracted = extractPayload(body);
    let status = 'RECEIVED';
    let result = '';
    let error: string | undefined;

    try {
      // Webhook do tipo "FLOW": não cria lead sozinho; quem decide tudo são as automações ligadas.
      if (hook.provider === 'FLOW') {
        const feitos = await this.flows.runForWebhook(hook.organizationId, hook.id, body ?? {});
        status = feitos.length ? 'SUCCESS' : 'IGNORED';
        result = feitos.length ? feitos.join(' | ') : 'Recebido; nenhuma automação ligada serviu para este corpo.';
      } else {
        const outcome = await this.processLead(hook, extracted);
        status = outcome.leadId ? 'SUCCESS' : 'IGNORED';
        result = outcome.message;
        await this.flows.runForWebhook(hook.organizationId, hook.id, body ?? {});
      }
    } catch (err: any) {
      status = 'FAILED';
      error = err.message;
      this.logger.error(`Webhook ${hook.name} falhou: ${err.message}`);
    }

    await this.prisma.inboundWebhook.update({
      where: { id: hook.id },
      data: { receivedCount: { increment: 1 }, lastReceivedAt: new Date() },
    });
    await this.prisma.inboundWebhookLog.create({
      data: {
        webhookId: hook.id,
        event: extracted.event ?? null,
        status,
        payload: (body ?? {}) as any,
        result: result || null,
        error: error ?? null,
      },
    });

    return { ok: status !== 'FAILED', status };
  }

  private async processLead(
    hook: { id: string; name: string; provider: string; organizationId: string; pipelineId: string; tags: unknown },
    data: ReturnType<typeof extractPayload>,
  ): Promise<{ leadId?: string; message: string }> {
    const orgId = hook.organizationId;
    if (!data.email && !data.phone && !data.name) {
      return { message: 'Sem nome, e-mail ou telefone no corpo recebido. Nada foi criado.' };
    }

    // 1) contato: procura por e-mail, depois por telefone
    let contact = data.email
      ? await this.prisma.contact.findFirst({ where: { organizationId: orgId, email: data.email, deletedAt: null } })
      : null;
    if (!contact && data.phone) {
      contact = await this.prisma.contact.findFirst({ where: { organizationId: orgId, phone: data.phone, deletedAt: null } });
    }
    if (!contact) {
      contact = await this.prisma.contact.create({
        data: {
          organizationId: orgId,
          name: data.name || data.email || data.phone || 'Sem nome',
          email: data.email,
          phone: data.phone,
        },
      });
    }

    // 2) lead: reaproveita o mais recente deste contato no funil, senão cria
    let lead = await this.prisma.lead.findFirst({
      where: { organizationId: orgId, pipelineId: hook.pipelineId, contactId: contact.id, deletedAt: null },
      orderBy: { createdAt: 'desc' },
    });
    let created = false;
    if (!lead) {
      const first = await this.prisma.pipelineStatus.findFirst({
        where: { pipelineId: hook.pipelineId, isDefault: true },
      });
      if (!first) throw new Error('O funil deste webhook não tem etapa padrão');
      const maxPos = await this.prisma.lead.aggregate({
        where: { statusId: first.id, deletedAt: null },
        _max: { position: true },
      });
      lead = await this.prisma.lead.create({
        data: {
          organizationId: orgId,
          pipelineId: hook.pipelineId,
          statusId: first.id,
          title: contact.name,
          contactId: contact.id,
          position: (maxPos._max.position ?? -1) + 1,
        },
      });
      await this.prisma.activity.create({
        data: {
          leadId: lead.id,
          type: 'CREATED',
          metadata: { source: 'webhook', webhook: hook.name, provider: hook.provider, event: data.event ?? null },
        },
      });
      created = true;
    }

    // 3) tags fixas do webhook
    const tagNames = Array.isArray(hook.tags) ? (hook.tags as string[]) : [];
    for (const raw of tagNames) {
      const name = String(raw).trim();
      if (!name) continue;
      const tag =
        (await this.prisma.tag.findFirst({ where: { organizationId: orgId, name } })) ??
        (await this.prisma.tag.create({ data: { organizationId: orgId, name } }));
      const has = await this.prisma.leadTag.findUnique({
        where: { leadId_tagId: { leadId: lead.id, tagId: tag.id } },
      });
      if (!has) {
        await this.prisma.leadTag.create({ data: { leadId: lead.id, tagId: tag.id } });
        await this.prisma.activity.create({
          data: { leadId: lead.id, type: 'TAG_ADDED', metadata: { tagId: tag.id, tagName: tag.name, source: 'webhook' } },
        });
        this.automations.fire(lead.id, 'TAG_ADDED', { tagId: tag.id, tagName: tag.name });
      }
    }

    // 4) dispara as automações: o evento recebido e, se for novo, "lead criado"
    const eventData = { source: hook.provider, webhook: hook.name, webhookId: hook.id, event: data.event, ...data.flat };
    if (created) this.automations.fire(lead.id, 'LEAD_CREATED', { source: 'webhook' });
    this.automations.fire(lead.id, 'WEBHOOK_RECEIVED', eventData);

    return {
      leadId: lead.id,
      message: created ? `Lead criado para ${contact.name}` : `Lead existente atualizado (${contact.name})`,
    };
  }
}
