export type CommercialSubTab = 'agenda' | 'propostas' | 'bi' | 'whatsapp';

export type TaskType = 'ligacao' | 'whatsapp' | 'visita' | 'proposta' | 'documento';
export type TaskPriority = 'alta' | 'media' | 'baixa';
export type TaskStatus = 'pendente' | 'concluida';

export interface CommercialTask {
  id: string;
  lead_id?: string;
  lead_nome?: string;
  titulo: string;
  tipo: TaskType;
  data_vencimento: string; // ISO string
  prioridade: TaskPriority;
  status: TaskStatus;
  notas?: string;
  empresa_nome?: string;
  responsavel_id?: string;
  responsavel_nome?: string;
  created_at: string;
  completed_at?: string;
}

export type NewCommercialTaskInput = Omit<
  CommercialTask,
  'id' | 'created_at' | 'completed_at'
>;

export type ProposalStatus = 'rascunho' | 'enviada' | 'aprovada' | 'recusada';

export interface ProposalItem {
  id: string;
  descricao: string;
  unidade: string;
  quantidade: number;
  valor_unitario: number;
}

export interface CommercialProposal {
  id: string;
  numero: string;
  lead_id?: string;
  lead_nome: string;
  contato_nome: string;
  contato_telefone?: string;
  contato_email?: string;
  processo_snirh?: string;
  municipio_uf?: string;
  vazao_info?: string;
  titulo: string;
  itens: ProposalItem[];
  desconto_percentual: number;
  valor_total: number;
  validade_dias: number;
  prazo_execucao: string;
  condicoes_pagamento: string;
  observacoes_tecnicas?: string;
  status: ProposalStatus;
  empresa_nome?: string;
  vendedor_id?: string;
  vendedor_nome?: string;
  created_at: string;
  updated_at?: string;
}

export type NewCommercialProposalInput = Omit<
  CommercialProposal,
  'id' | 'numero' | 'created_at' | 'updated_at'
>;

export type WhatsAppTemplateCategory =
  | 'outorga_vencida'
  | 'outorga_vencer'
  | 'proposta'
  | 'inercia'
  | 'visita';

export interface WhatsAppTemplate {
  id: string;
  titulo: string;
  categoria: WhatsAppTemplateCategory;
  corpo: string;
  custom?: boolean;
}

export interface ServiceCatalogItem {
  id: string;
  categoria: string;
  descricao: string;
  unidade: string;
  valor_unitario: number;
}

export const TASK_TYPE_LABELS: Record<TaskType, string> = {
  ligacao: 'Ligação',
  whatsapp: 'WhatsApp',
  visita: 'Visita Técnica',
  proposta: 'Envio de Proposta',
  documento: 'Protocolo / Documento',
};

export const TASK_PRIORITY_LABELS: Record<TaskPriority, string> = {
  alta: 'Alta',
  media: 'Média',
  baixa: 'Baixa',
};

export const PROPOSAL_STATUS_LABELS: Record<ProposalStatus, string> = {
  rascunho: 'Rascunho',
  enviada: 'Enviada',
  aprovada: 'Aprovada',
  recusada: 'Recusada',
};

export const WHATSAPP_CATEGORY_LABELS: Record<WhatsAppTemplateCategory, string> = {
  outorga_vencida: 'Outorga Vencida',
  outorga_vencer: 'Outorga a Vencer',
  proposta: 'Envio de Proposta',
  inercia: 'Retomada / Inércia',
  visita: 'Visita Técnica',
};

export const WELL_SERVICE_CATALOG: ServiceCatalogItem[] = [
  {
    id: 'cat-renovacao',
    categoria: 'Regularização',
    descricao: 'Renovação de Outorga de Direito de Uso de Recursos Hídricos Subterrâneos (Elaboração + Protocolo)',
    unidade: 'serviço',
    valor_unitario: 4800,
  },
  {
    id: 'cat-outorga-nova',
    categoria: 'Regularização',
    descricao: 'Processo Completo de Outorga Nova de Poço Tubular Profundo com Relatório Hidrogeológico e ART',
    unidade: 'serviço',
    valor_unitario: 6500,
  },
  {
    id: 'cat-teste-bombeamento',
    categoria: 'Ensaio Técnico',
    descricao: 'Teste de Bombeamento (24h) com Medição de Nível Estático, Dinâmico e Recuperação + Laudo',
    unidade: 'ensaio',
    valor_unitario: 3200,
  },
  {
    id: 'cat-analise-agua',
    categoria: 'Laboratório',
    descricao: 'Análise Físico-Química e Bacteriológica Completa de Água (Portaria GM/MS nº 888)',
    unidade: 'laudo',
    valor_unitario: 950,
  },
  {
    id: 'cat-hidrometro',
    categoria: 'Monitoramento',
    descricao: 'Fornecimento e Instalação de Hidrômetro + Horímetro / Telemetria para Atendimento às Condicionantes',
    unidade: 'conjunto',
    valor_unitario: 2650,
  },
  {
    id: 'cat-manutencao',
    categoria: 'Manutenção',
    descricao: 'Limpeza Química/Mecânica, Desenvolvimento e Desinfecção de Poço Artesiano com Revisão de Bomba',
    unidade: 'serviço',
    valor_unitario: 5400,
  },
  {
    id: 'cat-perfilagem',
    categoria: 'Diagnóstico',
    descricao: 'Filmagem / Inspeção Óptica Interna de Poço Tubular com Relatório Técnico Fotográfico',
    unidade: 'serviço',
    valor_unitario: 2800,
  },
];

export const DEFAULT_WHATSAPP_TEMPLATES: WhatsAppTemplate[] = [
  {
    id: 'tpl-outorga-vencida',
    titulo: 'Abordagem Inicial — Outorga Vencida',
    categoria: 'outorga_vencida',
    corpo:
      'Olá {contato}, tudo bem? Aqui é {vendedor}, da {minha_empresa}.\n\nIdentificamos no levantamento oficial da ANA/SNIRH que a outorga do poço subterrâneo vinculada a {empresa} (Processo {processo}, em {municipio}) encontra-se vencida.\n\nPara evitar multas ambientais ou interdição do poço, cuidamos de todo o protocolo de renovação, teste de bombeamento e laudos técnicos. Posso te enviar um diagnóstico rápido sem compromisso hoje?',
  },
  {
    id: 'tpl-outorga-vencer',
    titulo: 'Alerta Preventivo — Outorga a Vencer',
    categoria: 'outorga_vencer',
    corpo:
      'Bom dia {contato}! Sou {vendedor}, da {minha_empresa}.\n\nNotamos que a outorga do poço de {empresa} em {municipio} (Processo {processo} · vazão {vazao}) está próxima do prazo de renovação junto ao órgão ambiental.\n\nProtocolar a renovação com antecedência garante a continuidade legal da captação sem perda de prioridade. Gostaria de receber um orçamento atualizado para regularizar com tranquilidade?',
  },
  {
    id: 'tpl-envio-proposta',
    titulo: 'Acompanhamento de Proposta Enviada',
    categoria: 'proposta',
    corpo:
      'Olá {contato}, tudo certo? Aqui é {vendedor} da {minha_empresa}.\n\nPassando para confirmar se conseguiu visualizar a proposta técnica que preparamos para {empresa} no valor de {valor}.\n\nSe precisar ajustar o escopo (ex.: incluir análise de água ou parcelamento das etapas), fico à disposição para alinharmos em 5 minutos!',
  },
  {
    id: 'tpl-inercia',
    titulo: 'Retomada de Lead sem Retorno (Inércia)',
    categoria: 'inercia',
    corpo:
      'Oi {contato}, espero que esteja tudo bem por aí!\n\nEstou retomando nosso contato sobre a regularização/atendimento técnico para {empresa} ({municipio}). Ainda faz sentido avançarmos com essa demanda este mês ou prefere que eu reserve uma data na próxima semana para conversarmos?',
  },
  {
    id: 'tpl-visita-tecnica',
    titulo: 'Agendamento de Visita Técnica em Campo',
    categoria: 'visita',
    corpo:
      'Olá {contato}, aqui é {vendedor} da {minha_empresa}.\n\nNossa equipe técnica estará atendendo clientes na região de {municipio} nos próximos dias. Podemos aproveitar a rota para fazer uma vistoria rápida no poço de {empresa} (Processo {processo}) sem custo de deslocamento adicional? Qual melhor dia e horário para você?',
  },
];
