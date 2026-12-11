-- Novos papéis: SDR (pré-vendas) e CLOSER (fechamento), com visão limitada aos próprios leads.
ALTER TYPE "MembershipRole" ADD VALUE IF NOT EXISTS 'SDR';
ALTER TYPE "MembershipRole" ADD VALUE IF NOT EXISTS 'CLOSER';
