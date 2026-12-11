/**
 * Cria as automações do Data Crazy, todas DESLIGADAS. Idempotente: não mexe nas que já existem (pelo nome).
 * Uso:  ORG_SLUG=meu-slug npx ts-node prisma/carga-automacoes-datacrazy.ts
 */
import 'dotenv/config';
import { PrismaClient } from '@prisma/client';
import { PrismaPg } from '@prisma/adapter-pg';
import { AUTOMACOES } from './dados/automacoes-datacrazy';

const prisma = new PrismaClient({ adapter: new PrismaPg({ connectionString: process.env.DATABASE_URL! }) });

async function main() {
  const slug = process.env.ORG_SLUG;
  const orgs = await prisma.organization.findMany({ where: slug ? { slug } : undefined });
  if (orgs.length !== 1) {
    console.error(`Encontrei ${orgs.length} organizações. Informe ORG_SLUG.`);
    process.exit(1);
  }
  let criadas = 0;
  for (const a of AUTOMACOES) {
    const ja = await prisma.automationRule.findFirst({ where: { organizationId: orgs[0].id, name: a.name } });
    if (ja) continue;
    await prisma.automationRule.create({
      data: {
        organizationId: orgs[0].id, name: a.name, description: a.description, folder: a.folder, labels: a.labels as any,
        trigger: a.trigger as any, conditions: (a.conditions ?? []) as any, actions: a.actions as any,
        isActive: false, // sempre desligada
      },
    });
    criadas++;
  }
  console.log(`Automações criadas agora: ${criadas} (todas desligadas). Total na lista: ${AUTOMACOES.length}`);
}
main().finally(() => prisma.$disconnect());
