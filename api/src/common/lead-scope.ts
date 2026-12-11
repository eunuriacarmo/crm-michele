// Regras de visão limitada para SDR e Closer.
//
// - SDR (pré-vendas): só vê os leads atribuídos a ele, nas etapas ANTES da etapa
//   marcada como "reunião" (isMeeting) do funil.
// - Closer: só vê os leads atribuídos a ele, da etapa de reunião em diante
//   (inclui Ganho e Perdido).
// - Se o funil não tem etapa marcada como reunião, os dois veem todas as etapas,
//   mas sempre só os leads atribuídos a eles.

export const RESTRITOS = ['SDR', 'CLOSER'];

export function ehRestrito(role?: string): boolean {
  return !!role && RESTRITOS.includes(role);
}

/** A etapa (posição) é visível para o papel, dado a posição da etapa de reunião do funil? */
export function etapaVisivel(
  role: string,
  posicaoEtapa: number,
  posicaoReuniao: number | null | undefined,
): boolean {
  if (posicaoReuniao === null || posicaoReuniao === undefined) return true;
  if (role === 'SDR') return posicaoEtapa < posicaoReuniao;
  if (role === 'CLOSER') return posicaoEtapa >= posicaoReuniao;
  return true;
}

/** Filtro de etapa para listagens (Prisma). Retorna undefined quando não restringe. */
export function filtroEtapa(
  role: string,
  posicaoReuniao: number | null | undefined,
) {
  if (posicaoReuniao === null || posicaoReuniao === undefined) return undefined;
  if (role === 'SDR') return { position: { lt: posicaoReuniao } };
  if (role === 'CLOSER') return { position: { gte: posicaoReuniao } };
  return undefined;
}
