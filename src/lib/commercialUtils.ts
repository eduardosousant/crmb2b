import { Lead, NewLeadInput } from '../types';
import { CommercialProposal, CommercialTask } from '../types/commercial';
import { OutorgaWellRecord } from '../types/outorgas';
import { formatVazao, getGoogleMapsUrl } from './snirhApi';
import { formatBRL } from './utils';

export interface ParsedLeadWellInfo {
  isFromSnirh: boolean;
  processo: string;
  municipioUf: string;
  vazao: string;
  finalidade: string;
  vigencia: string;
  cpfCnpj: string;
}

/**
 * Extracts structured SNIRH/well metadata from a lead's historico_conversa text.
 */
export function extractWellInfoFromLead(lead?: Lead | null): ParsedLeadWellInfo {
  const text = lead?.historico_conversa || '';
  const tagMatch = text.match(/\[SNIRH:([^\]]+)\]/i);
  const procMatch = text.match(/Processo\s*\/\s*Código:\s*([^\s(\n]+)/i);
  const munMatch = text.match(/Município\s*\/\s*UF:\s*([^\n]+)/i);
  const vazaoMatch = text.match(/Vazão Outorgada:\s*([^·\n]+)/i);
  const finMatch = text.match(/Finalidade:\s*([^\n]+)/i);
  const vigMatch = text.match(/Vigência:\s*([^\n]+)/i);
  const docMatch = text.match(/CPF\/CNPJ:\s*([^\n]+)/i);

  const processo = (tagMatch?.[1] || procMatch?.[1] || '').trim();
  const isFromSnirh = Boolean(
    tagMatch || text.includes('ANA/SNIRH') || text.includes('Poço Artesiano')
  );

  return {
    isFromSnirh,
    processo,
    municipioUf: munMatch?.[1]?.trim() || '',
    vazao: vazaoMatch?.[1]?.trim() || '',
    finalidade: finMatch?.[1]?.trim() || '',
    vigencia: vigMatch?.[1]?.trim() || '',
    cpfCnpj: docMatch?.[1]?.trim() || '',
  };
}

/**
 * Builds a complete CRM Lead payload from a SNIRH well record (used for both single and bulk prospecting).
 */
export function buildLeadInputFromWell(
  well: OutorgaWellRecord,
  options?: {
    vendedor_id?: string;
    vendedor_nome?: string;
    empresa_nome?: string;
  }
): NewLeadInput {
  const statusText =
    well.status === 'expired'
      ? 'Outorga VENCIDA'
      : well.status === 'expiring_90' || well.status === 'expiring_180'
      ? `Outorga a vencer em ${well.daysUntilExpiration ?? ''} dias`
      : well.status === 'valid'
      ? 'Outorga vigente'
      : 'Sem data de vencimento informada';

  const lines = [
    `[Prospecção via Base ANA/SNIRH — Poço Artesiano] [SNIRH:${well.codigoProcesso}]`,
    `Processo / Código: ${well.codigoProcesso}${well.cnarh ? ` (CNARH: ${well.cnarh})` : ''}`,
    well.tipoAto || well.orgaoGestor
      ? `Ato / Órgão: ${[well.tipoAto, well.orgaoGestor].filter(Boolean).join(' · ')}`
      : '',
    `Município / UF: ${well.municipio} / ${well.uf || '—'}`,
    `Finalidade: ${well.finalidade}`,
    `Vazão Outorgada: ${formatVazao(well.vazao)}${
      well.profundidade !== null ? ` · Profundidade: ${well.profundidade} m` : ''
    }`,
    well.volumeAnual !== null
      ? `Volume Anual Outorgado: ${new Intl.NumberFormat('pt-BR', {
          maximumFractionDigits: 2,
        }).format(well.volumeAnual)} m³`
      : '',
    `Vigência: ${well.dataInicioFormatted} até ${well.dataFimFormatted} (${statusText})`,
    well.cpfCnpj ? `CPF/CNPJ: ${well.cpfCnpj}` : '',
    well.lat !== null && well.lng !== null
      ? `Localização Google Maps: ${getGoogleMapsUrl(well.lat, well.lng)}`
      : '',
  ].filter(Boolean);

  return {
    nome_empresa: well.empreendimento || well.requerente,
    contato_nome: well.requerente,
    telefone: '',
    email: '',
    estagio: 'Prospecção',
    valor_proposta: 0,
    historico_conversa: lines.join('\n'),
    proposta_pdf_url: '',
    print_conversa_url: '',
    empresa_nome: options?.empresa_nome,
    vendedor_id: options?.vendedor_id,
    vendedor_nome: options?.vendedor_nome,
  };
}

/**
 * Replaces dynamic template tokens with real lead, well, and sender values.
 */
export function interpolateWhatsAppTemplate(
  templateBody: string,
  params: {
    lead?: Lead | null;
    vendedorNome?: string;
    minhaEmpresa?: string;
  }
): string {
  const lead = params.lead;
  const wellInfo = extractWellInfoFromLead(lead);

  const firstName = lead?.contato_nome
    ? lead.contato_nome.split('(')[0].trim()
    : 'Cliente';

  const replacements: Record<string, string> = {
    '{empresa}': lead?.nome_empresa || 'sua empresa',
    '{contato}': firstName,
    '{processo}': wellInfo.processo || 'da outorga',
    '{municipio}': wellInfo.municipioUf || 'sua região',
    '{vazao}': wellInfo.vazao || 'não informada',
    '{valor}': lead?.valor_proposta ? formatBRL(lead.valor_proposta) : 'a definir',
    '{vendedor}': params.vendedorNome || 'Consultor Técnico',
    '{minha_empresa}': params.minhaEmpresa || 'nossa equipe',
  };

  let output = templateBody;
  Object.entries(replacements).forEach(([token, value]) => {
    output = output.split(token).join(value);
  });

  return output;
}

/**
 * Builds a clean wa.me link with encoded message and Brazilian country code normalization.
 */
export function buildWhatsAppDirectUrl(phone: string, message: string): string | null {
  const cleaned = (phone || '').replace(/\D/g, '');
  if (!cleaned) return null;
  const normalized =
    cleaned.length <= 11 && !cleaned.startsWith('55') ? `55${cleaned}` : cleaned;
  return `https://wa.me/${normalized}?text=${encodeURIComponent(message)}`;
}

/**
 * Builds a concise WhatsApp summary text for a commercial proposal.
 */
export function buildProposalWhatsAppSummary(
  proposal: Pick<
    CommercialProposal,
    | 'numero'
    | 'titulo'
    | 'lead_nome'
    | 'contato_nome'
    | 'processo_snirh'
    | 'municipio_uf'
    | 'itens'
    | 'desconto_percentual'
    | 'valor_total'
    | 'validade_dias'
    | 'prazo_execucao'
    | 'condicoes_pagamento'
  >,
  emissoraNome: string
): string {
  const itemsText = proposal.itens
    .map(
      (item, idx) =>
        `${idx + 1}. ${item.descricao} (${item.quantidade} ${item.unidade}) — ${formatBRL(
          item.quantidade * item.valor_unitario
        )}`
    )
    .join('\n');

  const lines = [
    `Olá ${proposal.contato_nome || 'tudo bem'}!`,
    `Segue o resumo da *Proposta Comercial ${proposal.numero}* elaborada pela *${emissoraNome}* para *${proposal.lead_nome}*:`,
    '',
    `*Escopo:* ${proposal.titulo}`,
    proposal.processo_snirh ? `*Processo / Poço:* ${proposal.processo_snirh}` : '',
    proposal.municipio_uf ? `*Localidade:* ${proposal.municipio_uf}` : '',
    '',
    '*Serviços inclusos:*',
    itemsText,
    '',
    proposal.desconto_percentual > 0
      ? `*Desconto especial:* ${proposal.desconto_percentual}%`
      : '',
    `*Investimento Total:* ${formatBRL(proposal.valor_total)}`,
    `*Prazo estimado:* ${proposal.prazo_execucao}`,
    `*Condições de pagamento:* ${proposal.condicoes_pagamento}`,
    `*Validade da proposta:* ${proposal.validade_dias} dias`,
    '',
    'Posso te enviar o PDF formal agora ou tirar alguma dúvida sobre as etapas?',
  ].filter((line) => line !== undefined);

  return lines.join('\n').replace(/\n{3,}/g, '\n\n');
}

export type TaskUrgency = 'overdue' | 'today' | 'upcoming' | 'completed';

export function getTaskUrgency(task: CommercialTask): TaskUrgency {
  if (task.status === 'concluida') return 'completed';
  const due = new Date(task.data_vencimento);
  if (Number.isNaN(due.getTime())) return 'upcoming';

  const now = new Date();
  const startOfToday = new Date(now.getFullYear(), now.getMonth(), now.getDate());
  const endOfToday = new Date(now.getFullYear(), now.getMonth(), now.getDate(), 23, 59, 59, 999);

  if (due.getTime() < startOfToday.getTime()) return 'overdue';
  if (due.getTime() <= endOfToday.getTime()) return 'today';
  return 'upcoming';
}

export function formatTaskDateTime(iso: string): string {
  const d = new Date(iso);
  if (Number.isNaN(d.getTime())) return '—';
  return d.toLocaleString('pt-BR', {
    day: '2-digit',
    month: '2-digit',
    year: 'numeric',
    hour: '2-digit',
    minute: '2-digit',
  });
}

export function formatShortDate(iso: string): string {
  const d = new Date(iso);
  if (Number.isNaN(d.getTime())) return '—';
  return d.toLocaleDateString('pt-BR', {
    day: '2-digit',
    month: '2-digit',
    year: 'numeric',
  });
}
