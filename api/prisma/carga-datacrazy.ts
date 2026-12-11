/**
 * Carga da estrutura do Data Crazy no CRM (funis com pastas e etapas, etiquetas, produtos, motivos de perda).
 * Pode rodar várias vezes: só cria o que ainda não existe e NUNCA apaga nem altera o que já existe.
 * Não cria leads e não liga nenhuma automação.
 *
 * Uso:  ORG_SLUG=meu-slug npx ts-node prisma/carga-datacrazy.ts
 * (sem ORG_SLUG, usa a única organização do banco; se houver mais de uma, pede para escolher)
 */
import 'dotenv/config';
import { PrismaClient } from '@prisma/client';
import { PrismaPg } from '@prisma/adapter-pg';
import { PASTAS_E_FUNIS, TAGS, PRODUTOS, MOTIVOS_DE_PERDA } from './dados/datacrazy';

const prisma = new PrismaClient({ adapter: new PrismaPg({ connectionString: process.env.DATABASE_URL! }) });

const CORES = ['#6366F1', '#3B82F6', '#06B6D4', '#10B981', '#F59E0B', '#F97316', '#EF4444', '#8B5CF6'];

async function main() {
  const slug = process.env.ORG_SLUG;
  const orgs = await prisma.organization.findMany({ where: slug ? { slug } : undefined });
  if (orgs.length !== 1) {
    console.error(`Encontrei ${orgs.length} organizações. Informe ORG_SLUG. Opções: ${(await prisma.organization.findMany()).map((o) => o.slug).join(', ')}`);
    process.exit(1);
  }
  const orgId = orgs[0].id;
  const novos = { pastas: 0, funis: 0, etiquetas: 0, produtos: 0, motivos: 0 };

  // Pastas e funis
  const pastaId = new Map<string, string>();
  for (const { pasta } of PASTAS_E_FUNIS) {
    if (pastaId.has(pasta)) continue;
    let p = await prisma.pipelineFolder.findFirst({ where: { organizationId: orgId, name: pasta } });
    if (!p) {
      p = await prisma.pipelineFolder.create({ data: { organizationId: orgId, name: pasta, position: pastaId.size } });
      novos.pastas++;
    }
    pastaId.set(pasta, p.id);
  }
  let posicaoFunil = await prisma.pipeline.count({ where: { organizationId: orgId, deletedAt: null } });
  for (const f of PASTAS_E_FUNIS) {
    const ja = await prisma.pipeline.findFirst({ where: { organizationId: orgId, name: f.funil, deletedAt: null } });
    if (ja) continue;
    await prisma.pipeline.create({
      data: {
        organizationId: orgId,
        name: f.funil,
        position: posicaoFunil++,
        folderId: pastaId.get(f.pasta),
        statuses: {
          create: f.etapas.map((nome, i) => ({ name: nome, color: CORES[i % CORES.length], position: i, isDefault: i === 0, isMeeting: nome === 'SE' || nome === 'Sessão estratégica' })),
        },
      },
    });
    novos.funis++;
  }

  // Etiquetas
  for (const [name, group, description] of TAGS) {
    const ja = await prisma.tag.findUnique({ where: { organizationId_name: { organizationId: orgId, name } } });
    if (ja) continue;
    await prisma.tag.create({ data: { organizationId: orgId, name, group: group ?? null, description: description ?? null } });
    novos.etiquetas++;
  }

  // Produtos
  for (const [name, sku, preco] of PRODUTOS) {
    const ja = await prisma.product.findFirst({ where: { organizationId: orgId, name } });
    if (ja) continue;
    await prisma.product.create({ data: { organizationId: orgId, name, sku, priceCents: Math.round(preco * 100) } });
    novos.produtos++;
  }

  // Motivos de perda
  let posMotivo = await prisma.lossReason.count({ where: { organizationId: orgId } });
  for (const [name, requiresNote] of MOTIVOS_DE_PERDA) {
    const ja = await prisma.lossReason.findFirst({ where: { organizationId: orgId, name } });
    if (ja) continue;
    await prisma.lossReason.create({ data: { organizationId: orgId, name, requiresNote, position: posMotivo++ } });
    novos.motivos++;
  }

  console.log('Carga concluída. Criados agora:', novos);
}

main().finally(() => prisma.$disconnect());
