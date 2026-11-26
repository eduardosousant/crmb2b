export type LeadStage =
  | 'Prospecção'
  | 'Primeiro Contato'
  | 'Proposta Enviada'
  | 'Negociação'
  | 'Ganha'
  | 'Perdida';

export const LEAD_STAGES: LeadStage[] = [
  'Prospecção',
  'Primeiro Contato',
  'Proposta Enviada',
  'Negociação',
  'Ganha',
  'Perdida',
];

export type UserRole = 'super_user' | 'gestor' | 'vendedor' | 'leitor';

export interface RoleConfig {
  label: string;
  description: string;
  badgeClass: string;
}

export const USER_ROLES: Record<UserRole, RoleConfig> = {
  super_user: {
    label: 'Super Usuário (Admin)',
    description: 'Acesso total: gerencia tipos de usuários, equipes, empresas, cadastra, edita e é o único com permissão de exclusão definitiva de leads.',
    badgeClass: 'bg-purple-100 text-purple-800 border-purple-200',
  },
  gestor: {
    label: 'Gestor Comercial',
    description: 'Supervisiona o funil comercial geral da empresa ou de cada vendedor específico. Pode cadastrar, editar e declinar leads (não pode excluir definitivamente do banco).',
    badgeClass: 'bg-blue-100 text-blue-800 border-blue-200',
  },
  vendedor: {
    label: 'Vendedor / SDR',
    description: 'Possui sua carteira e funil individual de clientes. Cadastra novos leads, atualiza estágios, anexa comprovantes e pode declinar propostas da sua carteira.',
    badgeClass: 'bg-emerald-100 text-emerald-800 border-emerald-200',
  },
  leitor: {
    label: 'Visualizador (Leitor)',
    description: 'Apenas visualização das métricas, funis, cards, relatórios e comprovantes (somente leitura sem alterações).',
    badgeClass: 'bg-slate-100 text-slate-700 border-slate-200',
  },
};

export interface UserProfile {
  id: string; // uuid correspondente ao auth.users.id
  email: string;
  role: UserRole;
  nome?: string;
  telefone?: string;
  cargo?: string;
  departamento?: string;
  empresa_nome?: string; // Multi-empresa: Empresa à qual o colaborador pertence
  ativo?: boolean;
  observacoes?: string;
  created_at?: string;
  updated_at?: string;
}

export type UserFormData = {
  nome: string;
  email: string;
  role: UserRole;
  telefone?: string;
  cargo?: string;
  departamento?: string;
  empresa_nome?: string;
  ativo: boolean;
  observacoes?: string;
};

export interface Company {
  id: string;
  nome: string;
  razao_social?: string;
  cnpj?: string;
  segmento?: string;
  cidade_uf?: string;
  telefone?: string;
  email_contato?: string;
  ativo?: boolean;
  observacoes?: string;
  created_at?: string;
  updated_at?: string;
}

export type CompanyFormData = {
  nome: string;
  razao_social?: string;
  cnpj?: string;
  segmento?: string;
  cidade_uf?: string;
  telefone?: string;
  email_contato?: string;
  ativo: boolean;
  observacoes?: string;
};

export interface Lead {
  id: string;
  nome_empresa: string;
  contato_nome: string;
  telefone: string;
  email: string;
  estagio: LeadStage;
  valor_proposta: number;
  historico_conversa: string;
  proposta_pdf_url: string;
  print_conversa_url: string;
  // Campos para Multi-empresa, Multi-carteira e Declínio
  empresa_nome?: string; // Nome da empresa proprietária do negócio (Multi-tenant)
  vendedor_id?: string; // UUID do vendedor responsável pela carteira
  vendedor_nome?: string; // Nome legível do vendedor da carteira
  motivo_declinio?: string; // Motivo quando o lead é declinado/perdido
  created_at?: string;
  updated_at?: string;
}

export type NewLeadInput = Omit<Lead, 'id' | 'created_at' | 'updated_at'>;

export interface SupabaseConfig {
  url: string;
  anonKey: string;
}

export interface LeadStats {
  totalLeads: number;
  leadsAtivos: number;
  valorEmNegociacao: number;
  totalFechadoValor: number;
  totalFechadoQtd: number;
  taxaConversao: number;
}

export type InertiaLevel = 'normal' | 'warning' | 'critical';

export type InertiaFilter = 'all' | 'stale' | 'warning' | 'critical';

export interface LeadInertiaInfo {
  level: InertiaLevel;
  daysInactive: number;
  isStale: boolean;
  label: string;
  shortLabel: string;
  lastActivityDate: string;
}

