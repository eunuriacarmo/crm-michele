import {
  Injectable,
  NotFoundException,
  Logger,
} from '@nestjs/common';
import { NotificationType } from '@prisma/client';
import { PrismaService } from '../../prisma/prisma.service';
import { CreateAutomationDto } from './dto/create-automation.dto';
import { UpdateAutomationDto } from './dto/update-automation.dto';
import { FlowService } from './flow.service';

const MAX_DEPTH = 3;

@Injectable()
export class AutomationsService {
  private readonly logger = new Logger(AutomationsService.name);

  constructor(
    private readonly prisma: PrismaService,
    private readonly flow: FlowService,
  ) {}

  // ─── CRUD ──────────────────────────────────────────────────

  async create(orgId: string, dto: CreateAutomationDto) {
    return this.prisma.automationRule.create({
      data: {
        organizationId: orgId,
        name: dto.name,
        pipelineId: dto.pipelineId,
        description: dto.description,
        folder: dto.folder?.trim() || null,
        labels: (dto.labels ?? []) as any,
        trigger: dto.trigger as any,
        conditions: dto.conditions as any,
        actions: dto.actions as any,
        isActive: dto.isActive ?? false,
      },
    });
  }

  async findAll(orgId: string) {
    return this.prisma.automationRule.findMany({
      where: { organizationId: orgId },
      orderBy: [{ folder: 'asc' }, { name: 'asc' }],
    });
  }

  async findOne(orgId: string, id: string) {
    const rule = await this.prisma.automationRule.findFirst({
      where: { id, organizationId: orgId },
    });
    if (!rule) throw new NotFoundException('Automation rule not found');
    return rule;
  }

  async update(orgId: string, id: string, dto: UpdateAutomationDto) {
    await this.findOne(orgId, id);

    return this.prisma.automationRule.update({
      where: { id },
      data: {
        ...(dto.name !== undefined && { name: dto.name }),
        ...(dto.pipelineId !== undefined && { pipelineId: dto.pipelineId }),
        ...(dto.description !== undefined && { description: dto.description }),
        ...(dto.folder !== undefined && { folder: dto.folder.trim() || null }),
        ...(dto.labels !== undefined && { labels: dto.labels as any }),
        ...(dto.trigger !== undefined && { trigger: dto.trigger as any }),
        ...(dto.conditions !== undefined && { conditions: dto.conditions as any }),
        ...(dto.actions !== undefined && { actions: dto.actions as any }),
        ...(dto.isActive !== undefined && { isActive: dto.isActive }),
      },
    });
  }

  async remove(orgId: string, id: string) {
    await this.findOne(orgId, id);
    return this.prisma.automationRule.delete({ where: { id } });
  }

  // ─── Logs ──────────────────────────────────────────────────

  async findLogs(orgId: string, ruleId: string, limit = 50, cursor?: string) {
    await this.findOne(orgId, ruleId);

    return this.prisma.automationLog.findMany({
      where: { ruleId },
      orderBy: { createdAt: 'desc' },
      take: limit,
      ...(cursor ? { skip: 1, cursor: { id: cursor } } : {}),
    });
  }

  // ─── Preview ───────────────────────────────────────────────

  async preview(orgId: string, id: string) {
    const rule = await this.findOne(orgId, id);
    const trigger = rule.trigger as any;
    const conditions = (rule.conditions ?? []) as any[];

    const where: any = {
      organizationId: orgId,
      deletedAt: null,
    };

    if (rule.pipelineId) {
      where.pipelineId = rule.pipelineId;
    }

    // Apply conditions to build a rough filter
    for (const cond of conditions) {
      this.applyConditionToWhere(where, cond);
    }

    const count = await this.prisma.lead.count({ where });

    return {
      ruleId: id,
      triggerType: trigger.type,
      conditionsCount: conditions.length,
      matchingLeads: count,
    };
  }

  // ─── Engine ────────────────────────────────────────────────

  /** Dispara o evento sem travar quem chamou: erro de automação nunca derruba a ação do usuário. */
  fire(leadId: string, eventType: string, eventData: Record<string, any> = {}) {
    this.evaluateRules(leadId, eventType, eventData).catch((err) =>
      this.logger.error(`Falha ao avaliar automações (${eventType}): ${err.message}`),
    );
  }

  async evaluateRules(
    leadId: string,
    eventType: string,
    eventData: Record<string, any>,
    depth = 0,
  ) {
    if (depth >= MAX_DEPTH) {
      this.logger.warn(
        `Max automation depth (${MAX_DEPTH}) reached for lead ${leadId}. Stopping.`,
      );
      return;
    }

    const lead = await this.loadLead(leadId);
    if (!lead) return;

    const rules = await this.prisma.automationRule.findMany({
      where: {
        organizationId: lead.organizationId,
        isActive: true,
        ...(lead.pipelineId
          ? { OR: [{ pipelineId: lead.pipelineId }, { pipelineId: null }] }
          : {}),
      },
    });

    for (const rule of rules) {
      const trigger = rule.trigger as any;
      if (trigger.type !== eventType) continue;
      if (!this.matchTriggerParams(trigger.params, eventData)) continue;

      const conditions = (rule.conditions ?? []) as any[];
      if (!this.evaluateConditions(conditions, lead, eventData)) continue;

      const startTime = Date.now();
      const executedActions: any[] = [];
      let error: string | undefined;

      try {
        const actions = rule.actions as any[];
        for (const action of actions) {
          // Recarrega o lead: a ação anterior pode ter mudado etapa, responsável etc.
          const current = (await this.loadLead(leadId)) ?? lead;
          const result = await this.executeAction(action, current, {
            depth,
            ruleName: rule.name,
          });
          executedActions.push({ type: action.type, params: action.params, result });
        }
      } catch (err: any) {
        error = err.message;
        this.logger.error(
          `Automation rule ${rule.id} failed for lead ${leadId}: ${err.message}`,
        );
      }

      const executionTimeMs = Date.now() - startTime;

      await this.prisma.automationLog.create({
        data: {
          ruleId: rule.id,
          leadId,
          status: error ? 'FAILED' : 'SUCCESS',
          executedActions,
          error,
          executionTimeMs,
        },
      });

      await this.prisma.activity.create({
        data: {
          leadId,
          type: 'AUTOMATION_FIRED',
          metadata: { ruleId: rule.id, ruleName: rule.name, ok: !error, error: error ?? null },
        },
      });

      await this.prisma.automationRule.update({
        where: { id: rule.id },
        data: { executionCount: { increment: 1 }, lastExecutedAt: new Date() },
      });
    }
  }

  private loadLead(leadId: string) {
    return this.prisma.lead.findFirst({
      where: { id: leadId, deletedAt: null },
      include: {
        status: true,
        pipeline: true,
        assignee: true,
        contact: true,
        tags: { include: { tag: true } },
      },
    });
  }

  // ─── Private Helpers ───────────────────────────────────────

  private matchTriggerParams(
    params: Record<string, any> | undefined,
    eventData: Record<string, any>,
  ): boolean {
    if (!params) return true;

    for (const [key, value] of Object.entries(params)) {
      if (eventData[key] !== value) return false;
    }
    return true;
  }

  private evaluateConditions(
    conditions: any[],
    lead: any,
    eventData: Record<string, any>,
  ): boolean {
    for (const cond of conditions) {
      const fieldValue = this.resolveField(cond.field, lead, eventData);
      if (!this.evaluateOperator(fieldValue, cond.operator, cond.value)) {
        return false;
      }
    }
    return true;
  }

  private resolveField(
    field: string,
    lead: any,
    eventData: Record<string, any>,
  ): any {
    // Support dotted paths like "status.name" or "event.previousStatusId"
    if (field.startsWith('event.')) {
      return eventData[field.slice(6)];
    }

    const parts = field.split('.');
    let value = lead;
    for (const part of parts) {
      value = value?.[part];
    }
    return value;
  }

  private evaluateOperator(fieldValue: any, operator: string, condValue: any): boolean {
    switch (operator) {
      case 'EQUALS':
        return fieldValue === condValue;
      case 'NOT_EQUALS':
        return fieldValue !== condValue;
      case 'CONTAINS':
        return typeof fieldValue === 'string' && fieldValue.includes(condValue);
      case 'GT':
        return fieldValue > condValue;
      case 'LT':
        return fieldValue < condValue;
      case 'IN':
        return Array.isArray(condValue) && condValue.includes(fieldValue);
      case 'NOT_IN':
        return Array.isArray(condValue) && !condValue.includes(fieldValue);
      default:
        this.logger.warn(`Unknown condition operator: ${operator}`);
        return false;
    }
  }

  private async executeAction(
    action: any,
    lead: any,
    ctx: { depth: number; ruleName: string },
  ): Promise<string> {
    const p = action.params ?? {};

    switch (action.type) {
      case 'MOVE_TO_STATUS': {
        const status = await this.prisma.pipelineStatus.findFirst({
          where: { id: p.statusId, pipelineId: lead.pipelineId },
        });
        if (!status) throw new Error('A etapa escolhida não pertence ao funil deste lead');
        if (lead.statusId === status.id) return `Já estava na etapa "${status.name}"`;

        const maxPos = await this.prisma.lead.aggregate({
          where: { statusId: status.id, deletedAt: null },
          _max: { position: true },
        });
        const now = new Date();
        const won = status.isFinal && status.isWon;
        await this.prisma.lead.update({
          where: { id: lead.id },
          data: {
            statusId: status.id,
            position: (maxPos._max.position ?? -1) + 1,
            lastActivityAt: now,
            lastStatusChangedAt: now,
            version: { increment: 1 },
            ...(won ? { wonAt: now } : {}),
            ...(status.isFinal && !status.isWon ? { lostAt: now } : {}),
          },
        });
        await this.prisma.activity.create({
          data: {
            leadId: lead.id,
            type: won ? 'LEAD_WON' : 'STATUS_CHANGED',
            metadata: { fromStatusId: lead.statusId, toStatusId: status.id, automatic: true },
          },
        });
        const data = { fromStatusId: lead.statusId, toStatusId: status.id };
        await this.evaluateRules(lead.id, 'LEAD_MOVED', data, ctx.depth + 1);
        if (won) await this.evaluateRules(lead.id, 'LEAD_WON', data, ctx.depth + 1);
        return `Movido para a etapa "${status.name}"`;
      }

      case 'ASSIGN_TO': {
        const member = await this.prisma.membership.findFirst({
          where: { userId: p.assigneeId, organizationId: lead.organizationId },
        });
        if (!member) throw new Error('O responsável escolhido não faz parte da organização');
        if (lead.assigneeId === p.assigneeId) return 'Já era o responsável';

        await this.prisma.lead.update({
          where: { id: lead.id },
          data: {
            assigneeId: p.assigneeId,
            lastActivityAt: new Date(),
            version: { increment: 1 },
          },
        });
        await this.prisma.activity.create({
          data: {
            leadId: lead.id,
            type: 'ASSIGNED',
            metadata: { assigneeId: p.assigneeId, automatic: true },
          },
        });
        await this.prisma.notification.create({
          data: {
            organizationId: lead.organizationId,
            recipientId: p.assigneeId,
            type: NotificationType.LEAD_ASSIGNED,
            title: 'Novo lead para você',
            body: `${lead.title} foi atribuído a você pela automação "${ctx.ruleName}"`,
            metadata: { leadId: lead.id },
          },
        });
        await this.evaluateRules(
          lead.id,
          'LEAD_ASSIGNED',
          { assigneeId: p.assigneeId },
          ctx.depth + 1,
        );
        return 'Responsável atribuído';
      }

      case 'ADD_TAG': {
        const tag = await this.findOrCreateTag(lead.organizationId, p);
        const exists = await this.prisma.leadTag.findUnique({
          where: { leadId_tagId: { leadId: lead.id, tagId: tag.id } },
        });
        if (exists) return `A tag "${tag.name}" já estava no lead`;

        await this.prisma.leadTag.create({ data: { leadId: lead.id, tagId: tag.id } });
        await this.prisma.activity.create({
          data: {
            leadId: lead.id,
            type: 'TAG_ADDED',
            metadata: { tagId: tag.id, tagName: tag.name, automatic: true },
          },
        });
        await this.evaluateRules(
          lead.id,
          'TAG_ADDED',
          { tagId: tag.id, tagName: tag.name },
          ctx.depth + 1,
        );
        return `Tag "${tag.name}" adicionada`;
      }

      case 'REMOVE_TAG': {
        const tag = await this.prisma.tag.findFirst({
          where: {
            organizationId: lead.organizationId,
            ...(p.tagId ? { id: p.tagId } : { name: p.tagName }),
          },
        });
        if (!tag) return 'Tag não encontrada, nada a remover';
        const removed = await this.prisma.leadTag.deleteMany({
          where: { leadId: lead.id, tagId: tag.id },
        });
        if (removed.count > 0) {
          await this.prisma.activity.create({
            data: {
              leadId: lead.id,
              type: 'TAG_REMOVED',
              metadata: { tagId: tag.id, tagName: tag.name, automatic: true },
            },
          });
        }
        return removed.count > 0 ? `Tag "${tag.name}" removida` : 'O lead não tinha essa tag';
      }

      case 'SET_FIELD': {
        const update = this.buildFieldUpdate(p.field, p.value);
        await this.prisma.lead.update({
          where: { id: lead.id },
          data: { ...update, lastActivityAt: new Date(), version: { increment: 1 } },
        });
        await this.prisma.activity.create({
          data: {
            leadId: lead.id,
            type: 'FIELD_UPDATED',
            metadata: { field: p.field, value: p.value, automatic: true },
          },
        });
        return `Campo ${p.field} alterado para ${p.value}`;
      }

      case 'SEND_NOTIFICATION': {
        const recipientId = p.userId ?? lead.assigneeId;
        if (!recipientId) return 'Sem destinatário (o lead não tem responsável), notificação não enviada';
        await this.prisma.notification.create({
          data: {
            organizationId: lead.organizationId,
            recipientId,
            type: NotificationType.AUTOMATION,
            title: p.title ?? ctx.ruleName,
            body: p.message ?? `A automação "${ctx.ruleName}" rodou para ${lead.title}`,
            metadata: { leadId: lead.id },
          },
        });
        return 'Notificação enviada';
      }

      default: {
        // Passos novos (produto, clonar negócio, ganhar, WhatsApp inerte…) ficam no motor de fluxos.
        const r = await this.flow.executarPasso(action, { orgId: lead.organizationId, leadId: lead.id, payload: {} });
        return r.texto;
      }
    }
  }

  private async findOrCreateTag(orgId: string, p: any) {
    if (p.tagId) {
      const tag = await this.prisma.tag.findFirst({
        where: { id: p.tagId, organizationId: orgId },
      });
      if (!tag) throw new Error('Tag não encontrada');
      return tag;
    }
    const name = String(p.tagName ?? '').trim();
    if (!name) throw new Error('Informe tagId ou tagName');
    const existing = await this.prisma.tag.findFirst({
      where: { organizationId: orgId, name },
    });
    if (existing) return existing;
    return this.prisma.tag.create({ data: { organizationId: orgId, name } });
  }

  private buildFieldUpdate(field: string, value: any): Record<string, any> {
    switch (field) {
      case 'priority':
        if (!['LOW', 'MEDIUM', 'HIGH', 'URGENT'].includes(value)) throw new Error('Prioridade inválida');
        return { priority: value };
      case 'temperature':
        if (!['COLD', 'WARM', 'HOT'].includes(value)) throw new Error('Temperatura inválida');
        return { temperature: value };
      case 'estimatedValue': {
        const n = Number(value);
        if (!Number.isFinite(n)) throw new Error('Valor inválido');
        return { estimatedValue: Math.round(n) };
      }
      case 'title':
        if (!String(value ?? '').trim()) throw new Error('Título vazio');
        return { title: String(value) };
      case 'lostReason':
        return { lostReason: String(value ?? '') };
      default:
        throw new Error(`Campo não permitido em automações: ${field}`);
    }
  }

  private applyConditionToWhere(where: any, cond: any): void {
    // Best-effort mapping of conditions to Prisma where clauses for preview
    const field = cond.field;
    if (field.startsWith('event.')) return; // Can't filter by event data

    switch (cond.operator) {
      case 'EQUALS':
        where[field] = cond.value;
        break;
      case 'NOT_EQUALS':
        where[field] = { not: cond.value };
        break;
      case 'CONTAINS':
        where[field] = { contains: cond.value, mode: 'insensitive' };
        break;
      case 'IN':
        where[field] = { in: cond.value };
        break;
      case 'NOT_IN':
        where[field] = { notIn: cond.value };
        break;
      case 'GT':
        where[field] = { gt: cond.value };
        break;
      case 'LT':
        where[field] = { lt: cond.value };
        break;
    }
  }
}
