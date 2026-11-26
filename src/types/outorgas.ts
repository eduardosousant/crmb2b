export type OutorgaExpirationStatus =
  | 'expired'
  | 'expiring_90'
  | 'expiring_180'
  | 'valid'
  | 'unknown';

export type OutorgaStatusFilter =
  | 'all'
  | 'expired'
  | 'expiring_90'
  | 'expiring_180'
  | 'valid';

export interface ArcGisFieldMeta {
  name: string;
  alias?: string;
  type: string;
  length?: number;
}

export interface SnirhLayerMetadata {
  name: string;
  maxRecordCount?: number;
  objectIdField?: string;
  fields: ArcGisFieldMeta[];
}

export interface SnirhFieldMapping {
  objectId: string;
  uf: string;
  municipio: string;
  finalidade: string;
  requerente: string;
  empreendimento: string;
  cpfCnpj: string;
  codigoInterferencia: string;
  cnarh: string;
  numeroAto: string;
  tipoAto: string;
  dataInicio: string;
  dataFim: string;
  vazao: string;
  volumeAnual: string;
  profundidade: string;
  orgaoGestor: string;
  situacao: string;
  tipoOutorga: string;
  naturezaPonto: string;
  latitudeAttr: string;
  longitudeAttr: string;
  dataFimType: string;
}

export interface OutorgaWellRecord {
  id: string;
  objectId: number;
  codigoProcesso: string;
  codigoInterferencia: string;
  cnarh: string;
  numeroAto: string;
  tipoAto: string;
  uf: string;
  municipio: string;
  requerente: string;
  empreendimento: string;
  cpfCnpj: string;
  finalidade: string;
  orgaoGestor: string;
  situacao: string;
  naturezaPonto: string;
  vazao: number | null;
  volumeAnual: number | null;
  profundidade: number | null;
  dataInicioRaw: unknown;
  dataFimRaw: unknown;
  dataInicioDate: Date | null;
  dataFimDate: Date | null;
  dataInicioFormatted: string;
  dataFimFormatted: string;
  daysUntilExpiration: number | null;
  status: OutorgaExpirationStatus;
  lat: number | null;
  lng: number | null;
  rawAttributes: Record<string, unknown>;
}

export interface OutorgasFilters {
  uf: string;
  municipio: string;
  finalidade: string;
  status: OutorgaStatusFilter;
  buscaLivre: string;
}

export const BRAZILIAN_UFS = [
  'AC', 'AL', 'AM', 'AP', 'BA', 'CE', 'DF', 'ES', 'GO',
  'MA', 'MG', 'MS', 'MT', 'PA', 'PB', 'PE', 'PI', 'PR',
  'RJ', 'RN', 'RO', 'RR', 'RS', 'SC', 'SE', 'SP', 'TO',
] as const;

export const DEFAULT_FINALIDADES = [
  'Abastecimento Público',
  'Aquicultura em Tanque Escavado',
  'Consumo Humano',
  'Criação Animal',
  'Indústria',
  'Irrigação',
  'Mineração - Extração de Areia/Cascalho em Leito de Rio',
  'Mineração - Outros Processos Extrativos',
  'Outras',
] as const;
