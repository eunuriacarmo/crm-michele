// As automações do Data Crazy, recriadas DESLIGADAS. Nenhuma contata cliente: os passos de WhatsApp são inertes.
// Onde o original não foi totalmente lido, a descrição diz "A CONFERIR" — conferir com a Michele antes de ligar.

type Passo = { type: string; params?: Record<string, any> };
type Auto = {
  name: string; folder: string; labels: string[]; description: string;
  trigger: { type: string; params?: Record<string, any> };
  conditions?: { field: string; operator: string; value?: any }[];
  actions: Passo[];
};

const wa = (template: string): Passo => ({ type: 'SEND_WHATSAPP_TEMPLATE', params: { template } });
const tag = (tagName: string): Passo => ({ type: 'ADD_TAG', params: { tagName } });
const web = { type: 'WEBHOOK_PAYLOAD' };
const eq = (field: string, value: any) => ({ field, operator: 'EQUALS', value });
const lead = (pipelineName: string, statusName?: string, map: any = { name: 'payload.name', email: 'payload.email', phone: 'payload.phone' }, phonePrefix?: string): Passo => ({
  type: 'UPSERT_LEAD', params: { pipelineName, statusName, map, phonePrefix },
});
const AV = ' Os nomes dos campos do corpo recebido (payload) e a etapa de destino são A CONFERIR com um teste real.';

const compra = (plataforma: 'HOTMART' | 'ENSINIO'): Auto => ({
  name: `Webhook › COMPRA APROVADA VSV – ${plataforma}`,
  folder: 'Novos Leads', labels: ['captura+disparo', 'datacrazy'],
  description: `Mista: captura (cria/atualiza lead, tags, ganha negócio + produto) e disparo (vsv_1_acesso_chegou; 24h depois, nao_clicou_cheguei se ainda tem a etiqueta).${AV} A checagem de utm (paid / novo_seguidor) ainda precisa ser copiada.`,
  trigger: web,
  conditions: plataforma === 'HOTMART' ? [eq('event', 'PURCHASE_APPROVED')] : [eq('data.event', 'approved')],
  actions: [
    lead('Produtos LOW ticket', 'VSV (e outros)',
      plataforma === 'HOTMART'
        ? { name: 'data.buyer.name', email: 'data.buyer.email', phone: 'data.buyer.checkout_phone' }
        : { name: 'data.student.name', email: 'data.student.email', phone: 'data.student.phone' }, '55'),
    tag(plataforma === 'HOTMART' ? 'hotmart' : 'ensinio'), tag('VSV'),
    { type: 'WIN_DEAL' }, { type: 'ADD_PRODUCT', params: { productName: 'VSV' } },
    wa('vsv_1_acesso_chegou'), tag('Cheguei VSV'),
    { type: 'WAIT', params: { minutes: 1440 } },
    { type: 'CHECK', params: { hasTag: 'Cheguei VSV' } },
    wa('nao_clicou_cheguei'),
  ],
});

const recuperar = (nome: string, quando: string, cond: Auto['conditions'], minutos: number): Auto => ({
  name: `Webhook › ${nome}`, folder: 'Novos Leads', labels: ['disparo', 'datacrazy'],
  description: `Disparo: espera ${minutos} min e manda o modelo recuperar_cliente (${quando}).${AV}`,
  trigger: web, conditions: cond,
  actions: [{ type: 'WAIT', params: { minutes: minutos } }, wa('recuperar_cliente')],
});

export const AUTOMACOES: Auto[] = [
  { name: 'Webhook › Resposta seguidor = 1', folder: 'Novos Leads', labels: ['captura', 'datacrazy'],
    description: `Captura: ramo "resposta seguidor = 1" (checa nome/etapa, move etapa + etiqueta, grava telefone).${AV} Etapa de destino ainda não copiada.`,
    trigger: web, conditions: [eq('resposta_seguidor', '1')], actions: [lead('Leads', 'novo seguidor'), tag('Q1 quero aprender')] },
  { name: 'Webhook › Resposta seguidor = 2', folder: 'Novos Leads', labels: ['captura', 'datacrazy'],
    description: `Captura: ramo "resposta seguidor = 2".${AV} Etapa de destino ainda não copiada.`,
    trigger: web, conditions: [eq('resposta_seguidor', '2')], actions: [lead('Leads', 'novo seguidor'), tag('Q2 já tenho apólices')] },
  { name: 'Webhook › Primeira terceira = sim', folder: 'Novos Leads', labels: ['captura', 'datacrazy'],
    description: `Captura: ramo "primeira terceira = sim".${AV} Passos ainda não copiados.`,
    trigger: web, conditions: [eq('primeira_terceira', 'sim')], actions: [lead('Leads', 'novo seguidor')] },
  { name: 'Webhook › Resposta seguidor = 3', folder: 'Novos Leads', labels: ['captura', 'datacrazy'],
    description: `Captura: ramo "resposta seguidor = 3" (guarda o telefone do seguidor).${AV} Etapa de destino ainda não copiada.`,
    trigger: web, conditions: [eq('resposta_seguidor', '3')], actions: [lead('Leads', 'novo seguidor')] },
  { name: 'Webhook › Quizz', folder: 'Novos Leads', labels: ['captura+disparo', 'datacrazy'],
    description: `Mista: mapeia nome, e-mail, telefone, origem, 11 respostas do quizz e notas; cria lead, 2 etiquetas e manda followup_quizz.${AV} Faltam mapear as 11 respostas e as notas em campos adicionais.`,
    trigger: web, conditions: [eq('quizz_origem', 'Quizz')],
    actions: [lead('Leads', 'Conversando Quizz lead antigo'), tag('QUIZZ'), tag('lead antigo'), wa('followup_quizz')] },
  compra('HOTMART'),
  compra('ENSINIO'),
  recuperar('PURCHASE_BILLET_PRINTED (boleto)', 'boleto impresso', [eq('event', 'PURCHASE_BILLET_PRINTED')], 3),
  recuperar('PURCHASE_OUT_OF_SHOPPING_CART (carrinho)', 'abandono de carrinho Hotmart', [eq('event', 'PURCHASE_OUT_OF_SHOPPING_CART')], 3),
  recuperar('cart_abandoned (Ensinio)', 'abandono de carrinho Ensinio', [eq('data.event', 'cart_abandoned')], 5),
  { name: 'Webhook › form-aula-especial', folder: 'Novos Leads', labels: ['captura', 'datacrazy'],
    description: `Captura: formulário da aula especial. Cria lead, etiqueta e negócio. A chamada de API do original (endereço) ainda precisa ser copiada.${AV}`,
    trigger: web, conditions: [eq('form.name', 'form-aula-especial')], actions: [lead('Leads', 'lançamento START 17.12'), tag('17.12.26 conf')] },
  { name: 'Webhook › Origem aula-especial (site)', folder: 'Novos Leads', labels: ['captura', 'datacrazy'],
    description: `Captura: origem https://michelegrave.com/wp/aula-especial/. Pendência do original: "Inscrição da aula 17/12 - confirmação e convite para o grupo do whatsapp. ver a questão de criar e-mail".${AV}`,
    trigger: web, conditions: [eq('origem', 'https://michelegrave.com/wp/aula-especial/')], actions: [lead('Leads', 'lançamento START 17.12'), tag('17.12.26 conf')] },
  { name: 'Webhook › Respondeu CheckUp VSV', folder: 'Novos Leads', labels: ['captura+disparo', 'datacrazy'],
    description: `Mista: espera 7 dias, cria lead/etiquetas/negócio e manda vsv_3_respondeu_checkup.${AV}`,
    trigger: web, conditions: [eq('origem', 'VSV CheckUp LIV')],
    actions: [{ type: 'WAIT', params: { minutes: 10080 } }, lead('Produtos LOW ticket', 'CheckUp Preenchido'), tag('checkup'), wa('vsv_3_respondeu_checkup')] },

  // As 4 que não nascem de webhook
  { name: 'Novo Lead Pipeline', folder: 'Novos Leads', labels: ['captura', 'datacrazy'],
    description: 'Captura: quando chega mensagem com "quizz" ou "quiz", cria lead, negócio e etiqueta. Depende do WhatsApp ligado (gatilho ainda não ativo). Passos A CONFERIR.',
    trigger: { type: 'WHATSAPP_MESSAGE', params: { contains: ['quizz', 'quiz'] } }, actions: [] },
  { name: 'Bem vindo - Instagram', folder: 'Novos Leads', labels: ['captura', 'datacrazy'],
    description: 'Captura: quando chega a mensagem "Continuar! 👈", cria lead, etiqueta e negócio e preenche o nome. Depende do WhatsApp ligado. Passos A CONFERIR.',
    trigger: { type: 'WHATSAPP_MESSAGE', params: { contains: ['Continuar! 👈'] } }, actions: [] },
  { name: 'negócios ganhos', folder: 'negócios', labels: ['captura', 'datacrazy'],
    description: 'Captura: quando um negócio é ganho, confere a etapa (5 checagens), clona o negócio, põe etiqueta e adiciona o produto. As 5 checagens e os destinos ainda precisam ser copiados do Data Crazy (A CONFERIR).',
    trigger: { type: 'LEAD_WON' }, actions: [] },
  { name: 'disparos', folder: 'vendas', labels: ['disparo', 'datacrazy'],
    description: 'Disparo manual: manda o modelo msg01_1012 e aplica 2 etiquetas (quais: A CONFERIR). Só liga com WhatsApp conectado e autorização da Michele.',
    trigger: { type: 'MANUAL' }, actions: [wa('msg01_1012')] },
];
