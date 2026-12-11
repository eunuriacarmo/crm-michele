import {
  Injectable,
  CanActivate,
  ExecutionContext,
  ForbiddenException,
} from '@nestjs/common';
import { PrismaService } from '../../prisma/prisma.service';
import { ehRestrito, etapaVisivel } from '../lead-scope';

/**
 * Para SDR e Closer: só deixa acessar leads atribuídos a eles e dentro das etapas
 * da função deles. Administradores (OWNER, ADMIN, MANAGER, MEMBER) não são afetados.
 * Roda depois do OrgMemberGuard, que preenche request.user.role.
 */
@Injectable()
export class LeadScopeGuard implements CanActivate {
  constructor(private readonly prisma: PrismaService) {}

  async canActivate(context: ExecutionContext): Promise<boolean> {
    const req = context.switchToHttp().getRequest();
    const user = req.user;
    if (!user || !ehRestrito(user.role)) return true;

    const rota: string = req.route?.path || '';
    const metodo: string = req.method;

    // Importar e exportar leads: só administradores.
    if (rota.startsWith('/leads/import') || rota.startsWith('/leads/export')) {
      throw new ForbiddenException('Apenas administradores podem importar ou exportar leads.');
    }

    // Ações em lote
    if (rota.startsWith('/leads/bulk')) {
      const ids: string[] = Array.isArray(req.body?.leadIds) ? req.body.leadIds : [];
      for (const id of ids) await this.checarLead(user, id);
      if (rota.endsWith('/assign')) await this.checarAtribuicao(user, req.body?.assigneeId);
      if (rota.endsWith('/delete')) this.negar();
      return true;
    }

    const leadId: string | undefined =
      req.params?.leadId ?? (rota.startsWith('/leads/:id') ? req.params?.id : undefined);
    if (!leadId) return true;

    await this.checarLead(user, leadId);

    if (rota.endsWith('/assign')) await this.checarAtribuicao(user, req.body?.assigneeId);
    // Excluir lead: só administradores.
    if (metodo === 'DELETE' && rota === '/leads/:id') this.negar();
    return true;
  }

  private negar(): never {
    throw new ForbiddenException('Você não tem permissão para fazer isso.');
  }

  private async checarLead(user: any, leadId: string) {
    const lead = await this.prisma.lead.findFirst({
      where: { id: leadId, organizationId: user.orgId, deletedAt: null },
      select: {
        assigneeId: true,
        status: { select: { position: true, pipelineId: true } },
      },
    });
    // Mesma resposta para "não existe" e "não é seu", para não revelar leads de outros.
    if (!lead || lead.assigneeId !== user.sub) this.negar();
    const reuniao = await this.prisma.pipelineStatus.findFirst({
      where: { pipelineId: lead!.status.pipelineId, isMeeting: true },
      orderBy: { position: 'asc' },
      select: { position: true },
    });
    if (!etapaVisivel(user.role, lead!.status.position, reuniao?.position)) this.negar();
  }

  // SDR pode passar o lead para um Closer (é a entrega da venda). Closer não reatribui.
  private async checarAtribuicao(user: any, assigneeId?: string | null) {
    if (user.role !== 'SDR' || !assigneeId) this.negar();
    const alvo = await this.prisma.membership.findUnique({
      where: { userId_organizationId: { userId: assigneeId!, organizationId: user.orgId } },
      select: { role: true },
    });
    if (alvo?.role !== 'CLOSER') this.negar();
  }
}
