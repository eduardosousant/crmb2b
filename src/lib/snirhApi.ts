import {
  ArcGisFieldMeta,
  OutorgaExpirationStatus,
  OutorgasFilters,
  OutorgaWellRecord,
  SnirhFieldMapping,
  SnirhLayerMetadata,
} from '../types/outorgas';

export const DIRECT_SNIRH_LAYER_URL =
  'https://portal1.snirh.gov.br/server/rest/services/Hosted/outorgas_estaduais_subterraneas/FeatureServer/0';

const PROXY_METADATA_URL = '/api/snirh/metadata';
const PROXY_QUERY_URL = '/api/snirh/query';

/**
 * Default field mapping verified against ANA/SNIRH outorgas_estaduais_subterraneas FeatureServer/0.
 * Dynamically refined at runtime when metadata is inspected.
 */
export const DEFAULT_FIELD_MAPPING: SnirhFieldMapping = {
  objectId: 'objectid',
  uf: 'ing_sg_ufmunicipio',
  municipio: 'ing_nm_municipio',
  finalidade: 'tfn_ds',
  requerente: 'emp_nm_responsavel',
  empreendimento: 'emp_nm_empreendimento',
  cpfCnpj: 'emp_nu_cpfcnpj',
  codigoInterferencia: 'int_cd',
  cnarh: 'int_nu_cnarh',
  numeroAto: 'out_nu_ato',
  tipoAto: 'out_tp_ato',
  dataInicio: 'out_dt_outorgainicial',
  dataFim: 'out_dt_outorgafinal',
  vazao: 'int_qt_vazaomedia',
  volumeAnual: 'int_qt_volumeanual',
  profundidade: 'asb_nu_profundidadefinal',
  orgaoGestor: 'org_nm',
  situacao: 'tsp_ds',
  tipoOutorga: 'tpo_ds',
  naturezaPonto: 'tnp_ds',
  latitudeAttr: 'int_nu_latitude',
  longitudeAttr: 'int_nu_longitude',
  dataFimType: 'esriFieldTypeString',
};

/**
 * Resolves actual column names from the ArcGIS FeatureServer/0 metadata response
 * to avoid undefined property access if field casing or naming changes.
 */
export function resolveFieldMapping(metadata: SnirhLayerMetadata): SnirhFieldMapping {
  const fields = metadata.fields || [];
  const findField = (candidates: string[], fallback: string): ArcGisFieldMeta | undefined => {
    for (const candidate of candidates) {
      const exact = fields.find((f) => f.name.toLowerCase() === candidate.toLowerCase());
      if (exact) return exact;
    }
    for (const candidate of candidates) {
      const partial = fields.find((f) => f.name.toLowerCase().includes(candidate.toLowerCase()));
      if (partial) return partial;
    }
    return fields.find((f) => f.name.toLowerCase() === fallback.toLowerCase());
  };

  const dataFimField = findField(
    ['out_dt_outorgafinal', 'dt_validade', 'dt_fim', 'data_fim', 'vencimento'],
    DEFAULT_FIELD_MAPPING.dataFim
  );

  return {
    objectId:
      metadata.objectIdField ||
      findField(['objectid', 'fid', 'oid'], DEFAULT_FIELD_MAPPING.objectId)?.name ||
      DEFAULT_FIELD_MAPPING.objectId,
    uf:
      findField(['ing_sg_ufmunicipio', 'org_uf', 'sg_uf', 'uf'], DEFAULT_FIELD_MAPPING.uf)?.name ||
      DEFAULT_FIELD_MAPPING.uf,
    municipio:
      findField(['ing_nm_municipio', 'nm_municipio', 'municipio'], DEFAULT_FIELD_MAPPING.municipio)
        ?.name || DEFAULT_FIELD_MAPPING.municipio,
    finalidade:
      findField(['tfn_ds', 'finalidade', 'uso'], DEFAULT_FIELD_MAPPING.finalidade)?.name ||
      DEFAULT_FIELD_MAPPING.finalidade,
    requerente:
      findField(
        ['emp_nm_responsavel', 'requerente', 'usuario', 'titular'],
        DEFAULT_FIELD_MAPPING.requerente
      )?.name || DEFAULT_FIELD_MAPPING.requerente,
    empreendimento:
      findField(
        ['emp_nm_empreendimento', 'empreendimento', 'razao_social'],
        DEFAULT_FIELD_MAPPING.empreendimento
      )?.name || DEFAULT_FIELD_MAPPING.empreendimento,
    cpfCnpj:
      findField(['emp_nu_cpfcnpj', 'cpf_cnpj', 'cnpj'], DEFAULT_FIELD_MAPPING.cpfCnpj)?.name ||
      DEFAULT_FIELD_MAPPING.cpfCnpj,
    codigoInterferencia:
      findField(['int_cd', 'cd_interferencia'], DEFAULT_FIELD_MAPPING.codigoInterferencia)?.name ||
      DEFAULT_FIELD_MAPPING.codigoInterferencia,
    cnarh:
      findField(['int_nu_cnarh', 'cnarh', 'nu_cnarh'], DEFAULT_FIELD_MAPPING.cnarh)?.name ||
      DEFAULT_FIELD_MAPPING.cnarh,
    numeroAto:
      findField(['out_nu_ato', 'nu_processo', 'processo', 'ato'], DEFAULT_FIELD_MAPPING.numeroAto)
        ?.name || DEFAULT_FIELD_MAPPING.numeroAto,
    tipoAto:
      findField(['out_tp_ato', 'tp_ato'], DEFAULT_FIELD_MAPPING.tipoAto)?.name ||
      DEFAULT_FIELD_MAPPING.tipoAto,
    dataInicio:
      findField(
        ['out_dt_outorgainicial', 'dt_inicio', 'data_inicio'],
        DEFAULT_FIELD_MAPPING.dataInicio
      )?.name || DEFAULT_FIELD_MAPPING.dataInicio,
    dataFim: dataFimField?.name || DEFAULT_FIELD_MAPPING.dataFim,
    dataFimType: dataFimField?.type || DEFAULT_FIELD_MAPPING.dataFimType,
    vazao:
      findField(['int_qt_vazaomedia', 'vazao', 'qt_vazao'], DEFAULT_FIELD_MAPPING.vazao)?.name ||
      DEFAULT_FIELD_MAPPING.vazao,
    volumeAnual:
      findField(['int_qt_volumeanual', 'volume_anual'], DEFAULT_FIELD_MAPPING.volumeAnual)?.name ||
      DEFAULT_FIELD_MAPPING.volumeAnual,
    profundidade:
      findField(
        ['asb_nu_profundidadefinal', 'profundidade'],
        DEFAULT_FIELD_MAPPING.profundidade
      )?.name || DEFAULT_FIELD_MAPPING.profundidade,
    orgaoGestor:
      findField(['org_nm', 'orgao'], DEFAULT_FIELD_MAPPING.orgaoGestor)?.name ||
      DEFAULT_FIELD_MAPPING.orgaoGestor,
    situacao:
      findField(['tsp_ds', 'situacao'], DEFAULT_FIELD_MAPPING.situacao)?.name ||
      DEFAULT_FIELD_MAPPING.situacao,
    tipoOutorga:
      findField(['tpo_ds', 'tipo_outorga'], DEFAULT_FIELD_MAPPING.tipoOutorga)?.name ||
      DEFAULT_FIELD_MAPPING.tipoOutorga,
    naturezaPonto:
      findField(['tnp_ds', 'natureza'], DEFAULT_FIELD_MAPPING.naturezaPonto)?.name ||
      DEFAULT_FIELD_MAPPING.naturezaPonto,
    latitudeAttr:
      findField(['int_nu_latitude', 'latitude'], DEFAULT_FIELD_MAPPING.latitudeAttr)?.name ||
      DEFAULT_FIELD_MAPPING.latitudeAttr,
    longitudeAttr:
      findField(['int_nu_longitude', 'longitude'], DEFAULT_FIELD_MAPPING.longitudeAttr)?.name ||
      DEFAULT_FIELD_MAPPING.longitudeAttr,
  };
}

/**
 * Robustly parses Esri Unix timestamps (ms), Brazilian DD/MM/YYYY strings,
 * and ISO strings into a local Date object (or null if invalid/empty).
 */
export function parseArcGisDate(raw: unknown): Date | null {
  if (raw === null || raw === undefined || raw === '') return null;

  // 1. Numeric Unix timestamp (Esri standard is milliseconds)
  if (typeof raw === 'number' && Number.isFinite(raw)) {
    // Handle seconds vs milliseconds defensively
    const ms = Math.abs(raw) < 1e11 ? raw * 1000 : raw;
    const d = new Date(ms);
    if (!Number.isNaN(d.getTime()) && d.getFullYear() >= 1900 && d.getFullYear() <= 2150) {
      return d;
    }
    return null;
  }

  const str = String(raw).trim();
  if (!str || str === '/' || str === '-' || str.toLowerCase() === 'null') return null;

  // 2. Numeric string Unix timestamp (e.g. "1735689600000")
  if (/^-?\d{10,14}$/.test(str)) {
    const num = Number(str);
    const ms = Math.abs(num) < 1e11 ? num * 1000 : num;
    const d = new Date(ms);
    if (!Number.isNaN(d.getTime()) && d.getFullYear() >= 1900 && d.getFullYear() <= 2150) {
      return d;
    }
  }

  // 3. Brazilian DD/MM/YYYY or DD-MM-YYYY format (used by SNIRH out_dt_outorgafinal)
  const brMatch = str.match(/^(\d{1,2})[/-](\d{1,2})[/-](\d{4})/);
  if (brMatch) {
    const day = Number(brMatch[1]);
    const month = Number(brMatch[2]);
    const year = Number(brMatch[3]);
    if (month >= 1 && month <= 12 && day >= 1 && day <= 31 && year >= 1900 && year <= 2150) {
      const d = new Date(year, month - 1, day);
      if (d.getFullYear() === year && d.getMonth() === month - 1 && d.getDate() === day) {
        return d;
      }
    }
  }

  // 4. ISO format YYYY-MM-DD
  const isoMatch = str.match(/^(\d{4})[/-](\d{1,2})[/-](\d{1,2})/);
  if (isoMatch) {
    const year = Number(isoMatch[1]);
    const month = Number(isoMatch[2]);
    const day = Number(isoMatch[3]);
    if (month >= 1 && month <= 12 && day >= 1 && day <= 31 && year >= 1900 && year <= 2150) {
      const d = new Date(year, month - 1, day);
      if (!Number.isNaN(d.getTime())) return d;
    }
  }

  // 5. Generic Date fallback
  const parsed = new Date(str);
  if (!Number.isNaN(parsed.getTime()) && parsed.getFullYear() >= 1900 && parsed.getFullYear() <= 2150) {
    return parsed;
  }

  return null;
}

export function formatDateBR(date: Date | null): string {
  if (!date || Number.isNaN(date.getTime())) return '—';
  const dd = String(date.getDate()).padStart(2, '0');
  const mm = String(date.getMonth() + 1).padStart(2, '0');
  const yyyy = date.getFullYear();
  return `${dd}/${mm}/${yyyy}`;
}

export function computeOutorgaStatus(expirationDate: Date | null): {
  status: OutorgaExpirationStatus;
  daysUntilExpiration: number | null;
} {
  if (!expirationDate) {
    return { status: 'unknown', daysUntilExpiration: null };
  }

  const today = new Date();
  today.setHours(0, 0, 0, 0);
  const exp = new Date(expirationDate.getFullYear(), expirationDate.getMonth(), expirationDate.getDate());
  const diffDays = Math.ceil((exp.getTime() - today.getTime()) / (1000 * 60 * 60 * 24));

  if (diffDays < 0) return { status: 'expired', daysUntilExpiration: diffDays };
  if (diffDays <= 90) return { status: 'expiring_90', daysUntilExpiration: diffDays };
  if (diffDays <= 180) return { status: 'expiring_180', daysUntilExpiration: diffDays };
  return { status: 'valid', daysUntilExpiration: diffDays };
}

export function matchesStatusFilter(
  status: OutorgaExpirationStatus,
  filter: OutorgasFilters['status']
): boolean {
  if (filter === 'all') return true;
  if (filter === 'expired') return status === 'expired';
  if (filter === 'expiring_90') return status === 'expiring_90';
  if (filter === 'expiring_180') return status === 'expiring_90' || status === 'expiring_180';
  if (filter === 'valid') return status === 'valid';
  return true;
}

/**
 * Sanitizes string values before embedding into ArcGIS SQL WHERE expressions.
 */
function sanitizeSqlTerm(value: string): string {
  return value
    .replace(/[';\\]/g, '')
    .replace(/--/g, '')
    .replace(/%/g, '')
    .trim();
}

/**
 * Generates an accent-tolerant SQL LIKE pattern for Brazilian Portuguese city/name searches
 * so searching "Cuiaba" also finds "CUIABÁ" in PostgreSQL-backed ArcGIS layers.
 */
function toAccentTolerantPattern(upperTerm: string): string {
  const normalized = upperTerm
    .normalize('NFD')
    .replace(/[\u0300-\u036f]/g, '');
  return normalized.replace(/[AEIOUC]/g, '_');
}

export function buildArcGisWhereClause(
  filters: OutorgasFilters,
  mapping: SnirhFieldMapping
): string {
  const clauses: string[] = [];

  // 1. Estado (UF)
  if (filters.uf && filters.uf !== 'TODOS') {
    const safeUf = sanitizeSqlTerm(filters.uf).toUpperCase().slice(0, 2);
    if (safeUf.length === 2) {
      clauses.push(`${mapping.uf} = '${safeUf}'`);
    }
  }

  // 2. Município (busca parcial tolerante a acentos)
  if (filters.municipio.trim()) {
    const safeMun = sanitizeSqlTerm(filters.municipio).toUpperCase();
    if (safeMun) {
      const wildcard = toAccentTolerantPattern(safeMun);
      if (safeMun.length >= 3 && wildcard !== safeMun) {
        clauses.push(
          `(UPPER(${mapping.municipio}) LIKE '%${safeMun}%' OR UPPER(${mapping.municipio}) LIKE '%${wildcard}%')`
        );
      } else {
        clauses.push(`UPPER(${mapping.municipio}) LIKE '%${safeMun}%'`);
      }
    }
  }

  // 3. Finalidade / Uso
  if (filters.finalidade && filters.finalidade !== 'TODAS') {
    const safeFin = sanitizeSqlTerm(filters.finalidade).toUpperCase();
    if (safeFin) {
      clauses.push(`UPPER(${mapping.finalidade}) LIKE '%${safeFin}%'`);
    }
  }

  // 4. Busca Livre (Requerente, Empreendimento, Processo/Ato, CNARH, CPF/CNPJ, Código)
  if (filters.buscaLivre.trim()) {
    const safeSearch = sanitizeSqlTerm(filters.buscaLivre).toUpperCase();
    if (safeSearch) {
      const searchParts: string[] = [
        `UPPER(${mapping.requerente}) LIKE '%${safeSearch}%'`,
        `UPPER(${mapping.empreendimento}) LIKE '%${safeSearch}%'`,
        `UPPER(${mapping.numeroAto}) LIKE '%${safeSearch}%'`,
        `UPPER(${mapping.cnarh}) LIKE '%${safeSearch}%'`,
        `UPPER(${mapping.cpfCnpj}) LIKE '%${safeSearch}%'`,
      ];

      // Also match accent-tolerant name for requester / enterprise
      const wildcard = toAccentTolerantPattern(safeSearch);
      if (safeSearch.length >= 4 && wildcard !== safeSearch && /[A-Z]/.test(safeSearch)) {
        searchParts.push(`UPPER(${mapping.requerente}) LIKE '%${wildcard}%'`);
        searchParts.push(`UPPER(${mapping.empreendimento}) LIKE '%${wildcard}%'`);
      }

      // If user typed digits only, also match integer int_cd directly
      if (/^\d+$/.test(safeSearch)) {
        const numericId = Number(safeSearch);
        if (Number.isSafeInteger(numericId)) {
          searchParts.push(`${mapping.codigoInterferencia} = ${numericId}`);
        }
      }

      clauses.push(`(${searchParts.join(' OR ')})`);
    }
  }

  return clauses.length > 0 ? clauses.join(' AND ') : '1=1';
}

function cleanString(val: unknown): string {
  if (val === null || val === undefined) return '';
  const str = String(val).trim();
  if (str === '/' || str === '-' || str.toLowerCase() === 'null') return '';
  return str;
}

function toNumberOrNull(val: unknown): number | null {
  if (val === null || val === undefined || val === '') return null;
  const num = Number(val);
  return Number.isFinite(num) ? num : null;
}

export function normalizeFeature(
  feature: { attributes?: Record<string, unknown>; geometry?: { x?: number; y?: number } },
  mapping: SnirhFieldMapping,
  index: number
): OutorgaWellRecord {
  const attrs = feature.attributes || {};
  const objectId = Number(attrs[mapping.objectId] ?? index);

  const codigoInterferencia = cleanString(attrs[mapping.codigoInterferencia]);
  const cnarh = cleanString(attrs[mapping.cnarh]);
  const numeroAto = cleanString(attrs[mapping.numeroAto]);
  const tipoAto = cleanString(attrs[mapping.tipoAto]);

  const codigoProcesso =
    cnarh || numeroAto || (codigoInterferencia ? `INT-${codigoInterferencia}` : `OID-${objectId}`);

  const dataInicioRaw = attrs[mapping.dataInicio];
  const dataFimRaw = attrs[mapping.dataFim];
  const dataInicioDate = parseArcGisDate(dataInicioRaw);
  const dataFimDate = parseArcGisDate(dataFimRaw);

  const { status, daysUntilExpiration } = computeOutorgaStatus(dataFimDate);

  // Extract coordinates from outSR=4326 geometry, fallback to attribute lat/lng
  const geomLat = toNumberOrNull(feature.geometry?.y);
  const geomLng = toNumberOrNull(feature.geometry?.x);
  const attrLat = toNumberOrNull(attrs[mapping.latitudeAttr]);
  const attrLng = toNumberOrNull(attrs[mapping.longitudeAttr]);

  const lat =
    geomLat !== null && Math.abs(geomLat) <= 90 && geomLat !== 0
      ? geomLat
      : attrLat !== null && Math.abs(attrLat) <= 90 && attrLat !== 0
      ? attrLat
      : null;

  const lng =
    geomLng !== null && Math.abs(geomLng) <= 180 && geomLng !== 0
      ? geomLng
      : attrLng !== null && Math.abs(attrLng) <= 180 && attrLng !== 0
      ? attrLng
      : null;

  const empreendimento = cleanString(attrs[mapping.empreendimento]);
  const requerente = cleanString(attrs[mapping.requerente]) || empreendimento || 'Não informado';

  return {
    id: `${objectId}-${codigoInterferencia || index}`,
    objectId,
    codigoProcesso,
    codigoInterferencia,
    cnarh,
    numeroAto,
    tipoAto,
    uf: cleanString(attrs[mapping.uf]).toUpperCase(),
    municipio: cleanString(attrs[mapping.municipio]) || 'Não informado',
    requerente,
    empreendimento: empreendimento || requerente,
    cpfCnpj: cleanString(attrs[mapping.cpfCnpj]),
    finalidade: cleanString(attrs[mapping.finalidade]) || 'Não informada',
    orgaoGestor: cleanString(attrs[mapping.orgaoGestor]),
    situacao: cleanString(attrs[mapping.situacao]) || cleanString(attrs[mapping.tipoOutorga]),
    naturezaPonto: cleanString(attrs[mapping.naturezaPonto]),
    vazao: toNumberOrNull(attrs[mapping.vazao]),
    volumeAnual: toNumberOrNull(attrs[mapping.volumeAnual]),
    profundidade: toNumberOrNull(attrs[mapping.profundidade]),
    dataInicioRaw,
    dataFimRaw,
    dataInicioDate,
    dataFimDate,
    dataInicioFormatted: formatDateBR(dataInicioDate),
    dataFimFormatted: formatDateBR(dataFimDate),
    daysUntilExpiration,
    status,
    lat,
    lng,
    rawAttributes: attrs,
  };
}

async function fetchJsonWithFallback(proxyUrl: string, directUrl: string): Promise<any> {
  // Prefer local server proxy first (avoids browser CORS block on portal1.snirh.gov.br)
  try {
    const res = await fetch(proxyUrl, { headers: { Accept: 'application/json' } });
    if (res.ok) {
      const json = await res.json();
      if (json?.error) {
        throw new Error(json.error.message || 'Erro retornado pela API ArcGIS da ANA/SNIRH.');
      }
      return json;
    }
    if (res.status >= 500) {
      const errBody = await res.json().catch(() => null);
      throw new Error(
        errBody?.error?.message || `Instabilidade temporária no servidor ANA/SNIRH (HTTP ${res.status}).`
      );
    }
  } catch (proxyErr) {
    // Only fall back to direct URL if proxy route itself isn't mounted (e.g. static hosting)
    if (proxyErr instanceof Error && proxyErr.message.includes('ANA/SNIRH')) {
      throw proxyErr;
    }
  }

  // Direct fallback
  const directRes = await fetch(directUrl, { headers: { Accept: 'application/json' } });
  if (!directRes.ok) {
    throw new Error(`Servidor ANA/SNIRH indisponível (HTTP ${directRes.status}).`);
  }
  const directJson = await directRes.json();
  if (directJson?.error) {
    throw new Error(directJson.error.message || 'Erro retornado pelo serviço ArcGIS.');
  }
  return directJson;
}

export async function fetchSnirhMetadata(): Promise<{
  metadata: SnirhLayerMetadata;
  mapping: SnirhFieldMapping;
}> {
  const data = await fetchJsonWithFallback(
    PROXY_METADATA_URL,
    `${DIRECT_SNIRH_LAYER_URL}?f=json`
  );
  const metadata: SnirhLayerMetadata = {
    name: data.name || 'outorgas_estaduais_subterraneas',
    maxRecordCount: data.maxRecordCount,
    objectIdField: data.objectIdField,
    fields: Array.isArray(data.fields) ? data.fields : [],
  };
  const mapping = resolveFieldMapping(metadata);
  return { metadata, mapping };
}

export async function fetchDistinctFinalidades(
  uf: string,
  mapping: SnirhFieldMapping
): Promise<string[]> {
  const where = uf && uf !== 'TODOS' ? `${mapping.uf} = '${sanitizeSqlTerm(uf).toUpperCase()}'` : '1=1';
  const params = new URLSearchParams({
    where,
    outFields: mapping.finalidade,
    returnDistinctValues: 'true',
    returnGeometry: 'false',
    f: 'json',
  });

  const data = await fetchJsonWithFallback(
    `${PROXY_QUERY_URL}?${params.toString()}`,
    `${DIRECT_SNIRH_LAYER_URL}/query?${params.toString()}`
  );

  const values = new Set<string>();
  for (const feat of data.features || []) {
    const val = cleanString(feat?.attributes?.[mapping.finalidade]);
    if (val) values.add(val);
  }
  return Array.from(values).sort((a, b) => a.localeCompare(b, 'pt-BR'));
}

export async function fetchOutorgasCount(where: string): Promise<number> {
  const params = new URLSearchParams({
    where,
    returnCountOnly: 'true',
    f: 'json',
  });

  const data = await fetchJsonWithFallback(
    `${PROXY_QUERY_URL}?${params.toString()}`,
    `${DIRECT_SNIRH_LAYER_URL}/query?${params.toString()}`
  );

  return typeof data.count === 'number' ? data.count : 0;
}

export async function fetchOutorgasPage(paramsInput: {
  where: string;
  offset: number;
  limit?: number;
  mapping: SnirhFieldMapping;
}): Promise<{
  records: OutorgaWellRecord[];
  exceededTransferLimit: boolean;
}> {
  const limit = paramsInput.limit ?? 100;
  const params = new URLSearchParams({
    where: paramsInput.where,
    outFields: '*',
    outSR: '4326',
    resultRecordCount: String(limit),
    resultOffset: String(paramsInput.offset),
    orderByFields: `${paramsInput.mapping.objectId} ASC`,
    f: 'json',
  });

  const data = await fetchJsonWithFallback(
    `${PROXY_QUERY_URL}?${params.toString()}`,
    `${DIRECT_SNIRH_LAYER_URL}/query?${params.toString()}`
  );

  const features = Array.isArray(data.features) ? data.features : [];
  const records = features.map((feat: any, idx: number) =>
    normalizeFeature(feat, paramsInput.mapping, paramsInput.offset + idx)
  );

  return {
    records,
    exceededTransferLimit: Boolean(data.exceededTransferLimit),
  };
}

export function formatVazao(value: number | null): string {
  if (value === null || !Number.isFinite(value)) return '—';
  return `${new Intl.NumberFormat('pt-BR', {
    minimumFractionDigits: 2,
    maximumFractionDigits: 2,
  }).format(value)} m³/h`;
}

export function formatCoord(val: number | null): string {
  if (val === null || !Number.isFinite(val)) return '—';
  return val.toFixed(5);
}

export function getGoogleMapsUrl(lat: number, lng: number): string {
  return `https://www.google.com/maps?q=${lat.toFixed(6)},${lng.toFixed(6)}`;
}

export function exportOutorgasToCsv(records: OutorgaWellRecord[], ufLabel: string): void {
  const headers = [
    'Codigo_Processo',
    'Codigo_Interferencia',
    'CNARH',
    'Numero_Ato',
    'UF',
    'Municipio',
    'Requerente',
    'Empreendimento',
    'CPF_CNPJ',
    'Finalidade',
    'Vazao_m3_h',
    'Volume_Anual_m3',
    'Profundidade_m',
    'Data_Inicio',
    'Data_Vencimento',
    'Status_Vencimento',
    'Dias_Ate_Vencimento',
    'Latitude',
    'Longitude',
    'Orgao_Gestor',
    'Google_Maps',
  ];

  const statusLabels: Record<OutorgaExpirationStatus, string> = {
    expired: 'Vencida',
    expiring_90: 'A vencer (ate 90 dias)',
    expiring_180: 'A vencer (ate 180 dias)',
    valid: 'Vigente',
    unknown: 'Sem data informada',
  };

  const escapeCsv = (val: unknown): string => {
    const str = val === null || val === undefined ? '' : String(val);
    if (/[",;\n\r]/.test(str)) {
      return `"${str.replace(/"/g, '""')}"`;
    }
    return str;
  };

  const rows = records.map((r) => [
    r.codigoProcesso,
    r.codigoInterferencia,
    r.cnarh,
    r.numeroAto,
    r.uf,
    r.municipio,
    r.requerente,
    r.empreendimento,
    r.cpfCnpj,
    r.finalidade,
    r.vazao !== null ? r.vazao.toFixed(2).replace('.', ',') : '',
    r.volumeAnual !== null ? r.volumeAnual.toFixed(2).replace('.', ',') : '',
    r.profundidade !== null ? r.profundidade.toFixed(2).replace('.', ',') : '',
    r.dataInicioFormatted === '—' ? '' : r.dataInicioFormatted,
    r.dataFimFormatted === '—' ? '' : r.dataFimFormatted,
    statusLabels[r.status],
    r.daysUntilExpiration !== null ? String(r.daysUntilExpiration) : '',
    r.lat !== null ? r.lat.toFixed(6) : '',
    r.lng !== null ? r.lng.toFixed(6) : '',
    r.orgaoGestor,
    r.lat !== null && r.lng !== null ? getGoogleMapsUrl(r.lat, r.lng) : '',
  ]);

  // UTF-8 BOM + semicolon separator works seamlessly in Brazilian Excel
  const csvContent =
    '\uFEFF' +
    [headers.map(escapeCsv).join(';'), ...rows.map((row) => row.map(escapeCsv).join(';'))].join(
      '\r\n'
    );

  const blob = new Blob([csvContent], { type: 'text/csv;charset=utf-8;' });
  const url = URL.createObjectURL(blob);
  const link = document.createElement('a');
  const todayStr = new Date().toISOString().slice(0, 10);
  link.href = url;
  link.setAttribute('download', `outorgas_pocos_${ufLabel.toLowerCase()}_${todayStr}.csv`);
  document.body.appendChild(link);
  link.click();
  document.body.removeChild(link);
  URL.revokeObjectURL(url);
}
