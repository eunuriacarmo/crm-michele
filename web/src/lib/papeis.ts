// Papéis (funções) do CRM, em português.
export const NOMES_PAPEIS: Record<string, string> = {
  OWNER: 'Administrador (principal)',
  ADMIN: 'Administrador',
  MANAGER: 'Gerente',
  MEMBER: 'Membro',
  SDR: 'SDR',
  CLOSER: 'Closer',
};

export const DESCRICAO_PAPEIS: Record<string, string> = {
  ADMIN: 'Vê e configura tudo: equipe, funis, automações, API e backup.',
  SDR: 'Vê só os leads atribuídos a ele, nas etapas antes da reunião. Sem receita, vendas ou painel geral.',
  CLOSER: 'Vê só os leads atribuídos a ele, da reunião agendada até Ganho/Perdido.',
};

export function nomePapel(papel?: string): string {
  return (papel && NOMES_PAPEIS[papel]) || papel || '';
}

/** SDR e Closer têm visão limitada: não veem painel geral, equipe nem configurações. */
export function ehRestrito(papel?: string): boolean {
  return papel === 'SDR' || papel === 'CLOSER';
}
