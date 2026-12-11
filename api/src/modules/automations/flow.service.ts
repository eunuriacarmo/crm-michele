import { Injectable, Logger, OnModuleInit, OnModuleDestroy } from '@nestjs/common';
import { PrismaService } from '../../prisma/prisma.service';

/**
 * Fluxos de automação que partem de um corpo recebido por webhook (sem lead pré-existente).
 * Gatilho: { type: 'WEBHOOK_PAYLOAD', params?: { webhookId? } }
 * Condições: { field: 'payload.event', operator, value } — o campo é um caminho dentro do corpo recebido.
 * Passos (actions): UPSERT_LEAD, ADD_TAG, REMOVE_TAG, MOVE_TO_STATUS_NAME, WIN_DEAL, ADD_PRODUCT, CLONE_DEAL,
 *   SET_FIELD, WAIT, CHECK, HTTP_REQUEST, SEND_WHATSAPP_TEMPLATE (inerte: só registra, não envia).
 * Só roda automação LIGADA. Nenhuma mensagem é enviada a clientes por este motor.
 */

type Ctx = { orgId: string; leadId?: string; payload: any };

@Injectable()
export class FlowService implements OnModuleInit, OnModuleDestroy {
  private readonly logger = new Logger(FlowService.name);
  private timer?: NodeJS.Timeout;
  private rodando = false;

  constructor(private readonly prisma: PrismaService) {}

  onModuleInit() {
    this.timer = setInterval(() => this.processarEsperas().catch((e) => this.logger.error(e.message)), 30_000);
  }
  onModuleDestroy() {
    if (this.timer) clearInterval(this.timer);
  }

  // ─── Entrada ───────────────────────────────────────────────

  async runForWebhook(orgId: string, webhookId: string, payload: any): Promise<string[]> {
    const rules = await this.prisma.automationRule.findMany({
      where: { organizationId: orgId, isActive: true },
    });
    const resumo: string[] = [];
    for (const rule of rules) {
      const t = rule.trigger as any;
      if (t?.type !== 'WEBHOOK_PAYLOAD') continue;
      if (t.params?.webhookId && t.params.webhookId !== webhookId) continue;
      if (!this.condicoes((rule.conditions ?? []) as any[], payload)) continue;
      const r = await this.executar(rule.id, rule.name, rule.actions as any[], { orgId, payload }, 0);
      resumo.push(`${rule.name}: ${r}`);
    }
    return resumo;
  }

  // ─── Execução ──────────────────────────────────────────────

  private async executar(ruleId: string, ruleName: string, steps: any[], ctx: Ctx, from: number): Promise<string> {
    const inicio = Date.now();
    const feitos: any[] = [];
    let erro: string | undefined;
    let fim = 'concluída';
    try {
      for (let i = from; i < steps.length; i++) {
        const step = steps[i];
        if (step.type === 'WAIT') {
          const min = Number(step.params?.minutes ?? 0);
          await this.prisma.flowWait.create({
            data: {
              ruleId,
              leadId: ctx.leadId ?? null,
              payload: ctx.payload ?? {},
              nextIndex: i + 1,
              runAt: new Date(Date.now() + min * 60_000),
            },
          });
          feitos.push({ type: 'WAIT', result: `Esperando ${min} min` });
          fim = `esperando ${min} min`;
          break;
        }
        const res = await this.passo(step, ctx);
        feitos.push({ type: step.type, result: res.texto });
        if (res.parar) {
          fim = 'parou (condição não atendida)';
          break;
        }
      }
    } catch (e: any) {
      erro = e.message;
      fim = 'falhou';
      this.logger.error(`Fluxo "${ruleName}" falhou: ${e.message}`);
    }
    await this.prisma.automationLog.create({
      data: {
        ruleId,
        leadId: ctx.leadId ?? null,
        status: erro ? 'FAILED' : 'SUCCESS',
        executedActions: feitos,
        error: erro,
        executionTimeMs: Date.now() - inicio,
      },
    });
    if (from === 0) {
      await this.prisma.automationRule.update({
        where: { id: ruleId },
        data: { executionCount: { increment: 1 }, lastExecutedAt: new Date() },
      });
    }
    return fim;
  }

  /** Retoma os passos que estavam esperando. Só continua se a automação ainda estiver ligada. */
  async processarEsperas() {
    if (this.rodando) return;
    this.rodando = true;
    try {
      const prontos = await this.prisma.flowWait.findMany({
        where: { status: 'PENDING', runAt: { lte: new Date() } },
        take: 50,
        orderBy: { runAt: 'asc' },
      });
      for (const w of prontos) {
        const rule = await this.prisma.automationRule.findUnique({ where: { id: w.ruleId } });
        if (!rule || !rule.isActive) {
          await this.prisma.flowWait.update({ where: { id: w.id }, data: { status: 'CANCELED' } });
          continue;
        }
        await this.prisma.flowWait.update({ where: { id: w.id }, data: { status: 'DONE' } });
        try {
          await this.executar(rule.id, rule.name, rule.actions as any[], { orgId: rule.organizationId, leadId: w.leadId ?? undefined, payload: w.payload }, w.nextIndex);
        } catch (e: any) {
          await this.prisma.flowWait.update({ where: { id: w.id }, data: { status: 'FAILED', error: e.message } });
        }
      }
    } finally {
      this.rodando = false;
    }
  }

  // ─── Passos ────────────────────────────────────────────────

  /** Usado também pelo motor de eventos de lead (ex.: ao ganhar um negócio). */
  executarPasso(step: any, ctx: Ctx) {
    return this.passo(step, ctx);
  }

  private async passo(step: any, ctx: Ctx): Promise<{ texto: string; parar?: boolean }> {
    const p = step.params ?? {};
    switch (step.type) {
      case 'UPSERT_LEAD':
        return { texto: await this.upsertLead(p, ctx) };

      case 'ADD_TAG': {
        const lead = this.exigeLead(ctx);
        const tag = await this.etiqueta(ctx.orgId, this.valor(p.tagName, ctx));
        await this.prisma.leadTag.upsert({
          where: { leadId_tagId: { leadId: lead, tagId: tag.id } },
          update: {},
          create: { leadId: lead, tagId: tag.id },
        });
        return { texto: `Etiqueta "${tag.name}" adicionada` };
      }

      case 'REMOVE_TAG': {
        const lead = this.exigeLead(ctx);
        const tag = await this.prisma.tag.findFirst({ where: { organizationId: ctx.orgId, name: p.tagName } });
        if (tag) await this.prisma.leadTag.deleteMany({ where: { leadId: lead, tagId: tag.id } });
        return { texto: `Etiqueta "${p.tagName}" removida` };
      }

      case 'MOVE_TO_STATUS_NAME': {
        const lead = await this.leadAtual(ctx);
        const status = await this.prisma.pipelineStatus.findFirst({
          where: { pipelineId: lead.pipelineId, name: p.statusName },
        });
        if (!status) throw new Error(`Etapa "${p.statusName}" não existe neste funil`);
        await this.moverLead(lead.id, status.id);
        return { texto: `Movido para "${status.name}"` };
      }

      case 'WIN_DEAL': {
        const lead = await this.leadAtual(ctx);
        const ganho = await this.prisma.pipelineStatus.findFirst({ where: { pipelineId: lead.pipelineId, isFinal: true, isWon: true } });
        const now = new Date();
        await this.prisma.lead.update({
          where: { id: lead.id },
          data: { ...(ganho ? { statusId: ganho.id, lastStatusChangedAt: now } : {}), wonAt: now, lastActivityAt: now, version: { increment: 1 } },
        });
        await this.prisma.activity.create({ data: { leadId: lead.id, type: 'LEAD_WON', metadata: { automatic: true } } });
        return { texto: 'Negócio ganho' };
      }

      case 'ADD_PRODUCT': {
        const lead = this.exigeLead(ctx);
        const prod = await this.prisma.product.findFirst({ where: { organizationId: ctx.orgId, name: p.productName } });
        if (!prod) throw new Error(`Produto "${p.productName}" não cadastrado`);
        const ja = await this.prisma.leadProduct.findFirst({ where: { leadId: lead, productId: prod.id } });
        if (!ja) await this.prisma.leadProduct.create({ data: { leadId: lead, productId: prod.id, priceCents: prod.priceCents } });
        return { texto: `Produto "${prod.name}" adicionado` };
      }

      case 'CLONE_DEAL': {
        const origem = await this.leadAtual(ctx);
        const funil = await this.prisma.pipeline.findFirst({ where: { organizationId: ctx.orgId, name: p.pipelineName, deletedAt: null } });
        if (!funil) throw new Error(`Funil "${p.pipelineName}" não existe`);
        const etapa = p.statusName
          ? await this.prisma.pipelineStatus.findFirst({ where: { pipelineId: funil.id, name: p.statusName } })
          : await this.prisma.pipelineStatus.findFirst({ where: { pipelineId: funil.id, isDefault: true } });
        if (!etapa) throw new Error('Etapa de destino não encontrada');
        const copia = await this.prisma.lead.create({
          data: {
            organizationId: ctx.orgId, pipelineId: funil.id, statusId: etapa.id, contactId: origem.contactId,
            title: origem.title, assigneeId: origem.assigneeId, estimatedValue: origem.estimatedValue,
          },
        });
        ctx.leadId = copia.id;
        return { texto: `Negócio clonado para "${funil.name}" / "${etapa.name}"` };
      }

      case 'SET_FIELD': {
        const lead = this.exigeLead(ctx);
        if (!['title', 'priority', 'temperature', 'estimatedValue'].includes(p.field)) throw new Error(`Campo "${p.field}" não permitido`);
        await this.prisma.lead.update({ where: { id: lead }, data: { [p.field]: this.valor(p.value, ctx) } as any });
        return { texto: `Campo ${p.field} atualizado` };
      }

      case 'CHECK': {
        // Ex.: depois de esperar, só continua se o lead ainda tem a etiqueta X.
        const lead = ctx.leadId ? await this.leadAtual(ctx) : null;
        const ok = await this.checagem(p, ctx, lead);
        return ok ? { texto: 'Condição atendida, segue' } : { texto: 'Condição não atendida, fluxo encerrado', parar: true };
      }

      case 'HTTP_REQUEST': {
        const url = this.valor(p.url, ctx);
        if (!/^https?:\/\//.test(url)) throw new Error('Endereço inválido');
        const resp = await fetch(url, {
          method: p.method ?? 'POST',
          headers: { 'Content-Type': 'application/json', ...(p.headers ?? {}) },
          body: (p.method ?? 'POST') === 'GET' ? undefined : JSON.stringify(this.mapear(p.body ?? ctx.payload, ctx)),
        });
        return { texto: `Chamada de API respondeu ${resp.status}` };
      }

      case 'SEND_WHATSAPP_TEMPLATE':
        // INERTE de propósito: WhatsApp só será ligado por último, com o CRM pronto.
        return { texto: `WhatsApp NÃO conectado: modelo "${p.template}" não foi enviado` };

      default:
        throw new Error(`Tipo de passo desconhecido: ${step.type}`);
    }
  }

  // ─── Apoio ─────────────────────────────────────────────────

  private async upsertLead(p: any, ctx: Ctx): Promise<string> {
    const nome = this.valor(p.map?.name, ctx);
    const email = this.valor(p.map?.email, ctx)?.toString().trim().toLowerCase() || null;
    let tel = this.valor(p.map?.phone, ctx)?.toString().replace(/\D/g, '') || null;
    if (tel && p.phonePrefix && !tel.startsWith(p.phonePrefix)) tel = p.phonePrefix + tel;
    if (!nome && !email && !tel) throw new Error('Corpo sem nome, e-mail ou telefone');

    const funil = await this.prisma.pipeline.findFirst({ where: { organizationId: ctx.orgId, name: p.pipelineName, deletedAt: null } });
    if (!funil) throw new Error(`Funil "${p.pipelineName}" não existe`);
    const etapa = p.statusName
      ? await this.prisma.pipelineStatus.findFirst({ where: { pipelineId: funil.id, name: p.statusName } })
      : await this.prisma.pipelineStatus.findFirst({ where: { pipelineId: funil.id, isDefault: true } });
    if (!etapa) throw new Error('Etapa inicial não encontrada');

    let contato = email ? await this.prisma.contact.findFirst({ where: { organizationId: ctx.orgId, email, deletedAt: null } }) : null;
    if (!contato && tel) contato = await this.prisma.contact.findFirst({ where: { organizationId: ctx.orgId, phone: tel, deletedAt: null } });
    if (!contato) {
      contato = await this.prisma.contact.create({ data: { organizationId: ctx.orgId, name: nome || email || tel!, email, phone: tel } });
    } else if (p.updateContact !== false) {
      await this.prisma.contact.update({
        where: { id: contato.id },
        data: { ...(nome && { name: nome }), ...(email && !contato.email && { email }), ...(tel && !contato.phone && { phone: tel }) },
      });
    }

    let lead = await this.prisma.lead.findFirst({
      where: { organizationId: ctx.orgId, pipelineId: funil.id, contactId: contato.id, deletedAt: null },
      orderBy: { createdAt: 'desc' },
    });
    let criado = false;
    if (!lead) {
      const max = await this.prisma.lead.aggregate({ where: { statusId: etapa.id, deletedAt: null }, _max: { position: true } });
      lead = await this.prisma.lead.create({
        data: {
          organizationId: ctx.orgId, pipelineId: funil.id, statusId: etapa.id, contactId: contato.id,
          title: contato.name, position: (max._max.position ?? -1) + 1,
        },
      });
      await this.prisma.activity.create({ data: { leadId: lead.id, type: 'CREATED', metadata: { source: 'automação' } } });
      criado = true;
    }
    ctx.leadId = lead.id;
    return criado ? `Lead criado (${contato.name})` : `Lead existente reaproveitado (${contato.name})`;
  }

  private async checagem(p: any, ctx: Ctx, lead: any): Promise<boolean> {
    if (p.hasTag) {
      if (!lead) return false;
      const t = await this.prisma.tag.findFirst({ where: { organizationId: ctx.orgId, name: p.hasTag } });
      if (!t) return false;
      return !!(await this.prisma.leadTag.findUnique({ where: { leadId_tagId: { leadId: lead.id, tagId: t.id } } }));
    }
    if (p.notHasTag) {
      if (!lead) return true;
      const t = await this.prisma.tag.findFirst({ where: { organizationId: ctx.orgId, name: p.notHasTag } });
      if (!t) return true;
      return !(await this.prisma.leadTag.findUnique({ where: { leadId_tagId: { leadId: lead.id, tagId: t.id } } }));
    }
    if (p.conditions) return this.condicoes(p.conditions, ctx.payload);
    return true;
  }

  private async moverLead(leadId: string, statusId: string) {
    const max = await this.prisma.lead.aggregate({ where: { statusId, deletedAt: null }, _max: { position: true } });
    const now = new Date();
    await this.prisma.lead.update({
      where: { id: leadId },
      data: { statusId, position: (max._max.position ?? -1) + 1, lastActivityAt: now, lastStatusChangedAt: now, version: { increment: 1 } },
    });
    await this.prisma.activity.create({ data: { leadId, type: 'STATUS_CHANGED', metadata: { toStatusId: statusId, automatic: true } } });
  }

  private async etiqueta(orgId: string, name: string) {
    return (
      (await this.prisma.tag.findFirst({ where: { organizationId: orgId, name } })) ??
      (await this.prisma.tag.create({ data: { organizationId: orgId, name } }))
    );
  }

  private exigeLead(ctx: Ctx): string {
    if (!ctx.leadId) throw new Error('Este passo precisa de um lead: coloque "Criar ou atualizar lead" antes');
    return ctx.leadId;
  }

  private async leadAtual(ctx: Ctx) {
    const id = this.exigeLead(ctx);
    const lead = await this.prisma.lead.findFirst({ where: { id, deletedAt: null } });
    if (!lead) throw new Error('Lead não encontrado');
    return lead;
  }

  /** "payload.a.b" → valor dentro do corpo; texto comum fica como está; "{{payload.x}}" dentro de texto é trocado. */
  private valor(v: any, ctx: Ctx): any {
    if (typeof v !== 'string') return v;
    if (v.startsWith('payload.')) return this.caminho(ctx.payload, v.slice(8));
    return v.replace(/\{\{\s*payload\.([^}\s]+)\s*\}\}/g, (_, c) => String(this.caminho(ctx.payload, c) ?? ''));
  }

  private mapear(v: any, ctx: Ctx): any {
    if (Array.isArray(v)) return v.map((x) => this.mapear(x, ctx));
    if (v && typeof v === 'object') return Object.fromEntries(Object.entries(v).map(([k, x]) => [k, this.mapear(x, ctx)]));
    return this.valor(v, ctx);
  }

  private caminho(obj: any, path: string): any {
    return path.split('.').reduce((acc, k) => (acc == null ? undefined : acc[k]), obj);
  }

  private condicoes(conds: any[], payload: any): boolean {
    return conds.every((c) => {
      const campo = String(c.field ?? '');
      const atual = campo.startsWith('payload.') ? this.caminho(payload, campo.slice(8)) : this.caminho(payload, campo);
      const n = (x: any) => (x == null ? '' : String(x).trim().toLowerCase());
      switch (c.operator) {
        case 'EQUALS': return n(atual) === n(c.value);
        case 'NOT_EQUALS': return n(atual) !== n(c.value);
        case 'CONTAINS': return n(atual).includes(n(c.value));
        case 'EXISTS': return atual !== undefined && atual !== null && atual !== '';
        case 'NOT_EXISTS': return atual === undefined || atual === null || atual === '';
        case 'GT': return Number(atual) > Number(c.value);
        case 'LT': return Number(atual) < Number(c.value);
        case 'IN': return Array.isArray(c.value) && c.value.map(n).includes(n(atual));
        case 'NOT_IN': return Array.isArray(c.value) && !c.value.map(n).includes(n(atual));
        default: return false;
      }
    });
  }
}
