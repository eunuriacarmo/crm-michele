// Estrutura lida do Data Crazy (somente leitura) em 10/12/2026.
// Nomes idênticos aos originais. Nada aqui contata clientes.

export const PASTAS_E_FUNIS: { pasta: string; funil: string; etapas: string[] }[] = [
  { pasta: 'Leads', funil: 'Leads', etapas: ['novo seguidor', 'novo seguidor: não qualificou', 'novo seguidor: qualificado', 'Conversando Quizz lead antigo', 'SE', 'lançamento START 17.12', 'outras aulas gratuitas'] },
  { pasta: 'Leads', funil: 'funil de produtos', etapas: ['VSV', 'ebook', 'mapa objeções', 'PAP'] },
  { pasta: 'Quem já comprou', funil: 'Produtos LOW ticket', etapas: ['Ebook Script', 'Workshop', 'Mapa Objeções', 'PAP', 'VSV (e outros)', 'CheckUp Preenchido', 'Sessão estratégica'] },
  { pasta: 'DOING', funil: 'Jornada LIV', etapas: ['LIV START', 'LIV PRO', 'LIV MASTER', 'renovações'] },
  { pasta: 'disparos', funil: 'VSV e disparos', etapas: ['cheguei'] },
];

// [nome, grupo, descrição]
export const TAGS: [string, string?, string?][] = [
  ['erro1712'], ['Cheguei VSV'],
  ['Paula', 'Atenção VSV', 'alunos que preencheram e podem estar com dados errados'],
  ['17.12.26 conf', 'inscrição'], ['convite 1712', 'disparo'], ['arena free'], ['erro recupera'], ['recupera'],
  ['Com telefone', 'Qualificação'], ['Sem telefone', 'Qualificação'], ['NÃO ENVIAR'],
  ['ebook order', 'order bumper'], ['ensinio', 'plataforma'], ['hotmart', 'plataforma'],
  ['convite 2910', 'disparo'], ['erro disparo', 'disparo'], ['29.10.26', 'inscrição'],
  ['inativo mentoria', 'mentoria'], ['ativo mentoria', 'mentoria'], ['VSV0', 'VSV assistido'],
  ['Teste Tigers'], ['VSV Recife', 'produto entrada'], ['acompanhar'], ['CESV'], ['lead antigo'],
  ['agendar SE', 'SE'], ['QUIZZ'], ['automação'], ['aluno ENS'], ['robô'], ['pág indisponível'],
  ['Lead START'], ['isca'], ['parceiro', 'parceiro'], ['order objeções LIV', 'order bumper'],
  ['isca problema', 'isca'], ['Q não identificado', 'qualificação'], ['VSV', 'produto entrada'],
  ['não avançou', 'qualificação'], ['Q bancário', 'qualificação'], ['NO SHOW'], ['checkup'],
  ['Q3 MAG', 'qualificação'], ['Lead PRO', 'mentoria'], ['Lead MASTER', 'mentoria'], ['FUP', 'FUP'],
  ['Q3 Prudential', 'Qualificação'], ['Q3 Metlife', 'Qualificação'], ['Q1 quero aprender', 'Qualificação'],
  ['Q2 já tenho apólices', 'Qualificação'], ['PAP', 'produto entrada'], ['Caos gravado', 'produto entrada'],
  ['Caos vivo', 'produto entrada'], ['Como conduzir', 'Masterclass'], ['order VG'], ['Workshop', 'produto entrada'],
  ['order 10 sabotadores'], ['order abordagem 2.0', 'produto entrada'], ['LIV START'], ['LIV MASTER'], ['LIV PRO'],
  ['novo lead', 'lead'], ['ebook 1', 'produto entrada'], ['ebook 2', 'produto entrada'], ['mapa obj', 'produto entrada'],
];

// [nome, sku, preço em reais]
export const PRODUTOS: [string, string, number][] = [
  ['LIV Master', 'mentoria', 4000], ['renovação pix', 'renovação', 997], ['order invalidez', 'order bumper', 85.71],
  ['order bumper objeções', 'order bumper', 146.98], ['VSV', 'produto de entrada', 39.27],
  ['Imersão Caos Gravado', 'Imersão', 60.48], ['PAP', 'PAP', 238.79], ['Imersão Caos ao vivo', 'Imersão', 28.95],
  ['Master como conduzir', 'Masterclass', 0], ['Imersão Masterclass', 'Imersão ou Masterclass', 0],
  ['Workshop', 'Workshop', 0], ['Mapa Objeções', 'Objeções', 0], ['LIV PRO', 'Jornada LIV', 0],
  ['LIV START', 'Jornada LIV', 0], ['Ebook 2', 'Ebook Script', 44.42], ['Ebook 1', 'Ebook', 0], ['Saúde', 'Saúde', 0],
];

// [nome, observação obrigatória?]
export const MOTIVOS_DE_PERDA: [string, boolean][] = [
  ['só queria dicas', true], ['FUP - sem retorno', true], ['FUP - financeiro', true], ['sem retorno', false],
  ['exclusividade seguradora', true], ['reembolso', true], ['sem perfil', false], ['demitido', true],
  ['conflitos em casa', false], ['Preço', false], ['Preço e disponibilidade', false], ['Sem interesse', false],
];
