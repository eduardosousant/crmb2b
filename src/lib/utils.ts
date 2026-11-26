import { Lead, LeadInertiaInfo, LeadStage } from '../types';

/**
 * Formata valor monetário no padrão Real Brasileiro (BRL)
 */
export function formatBRL(value: number | string | undefined | null): string {
  const num = typeof value === 'string' ? parseFloat(value) || 0 : value || 0;
  return new Intl.NumberFormat('pt-BR', {
    style: 'currency',
    currency: 'BRL',
    minimumFractionDigits: 2,
    maximumFractionDigits: 2,
  }).format(num);
}

/**
 * Formata data em formato brasileiro
 */
export function formatDate(dateString?: string): string {
  if (!dateString) return 'Data não informada';
  try {
    const d = new Date(dateString);
    if (isNaN(d.getTime())) return dateString;
    return new Intl.DateTimeFormat('pt-BR', {
      day: '2-digit',
      month: '2-digit',
      year: 'numeric',
      hour: '2-digit',
      minute: '2-digit',
    }).format(d);
  } catch {
    return dateString;
  }
}

/**
 * Gera link do WhatsApp a partir do telefone
 */
export function getWhatsAppLink(phone: string, companyName?: string): string {
  const digits = phone.replace(/\D/g, '');
  if (!digits) return '';
  const countryDigits = digits.length <= 11 ? `55${digits}` : digits;
  const text = companyName
    ? encodeURIComponent(`Olá! Gostaria de falar sobre o projeto com a ${companyName}.`)
    : encodeURIComponent('Olá! Entrando em contato sobre a proposta comercial.');
  return `https://wa.me/${countryDigits}?text=${text}`;
}

/**
 * Calcula o status de inércia de um lead com base na última atualização (updated_at ou created_at).
 * Regra escalonada:
 * - Apenas leads ativos (exceto Ganha e Perdida) entram em inércia.
 * - 3 a 6 dias sem movimentação: 'warning' (Atenção)
 * - 7 ou mais dias sem movimentação: 'critical' (Crítico)
 */
export function getLeadInertia(lead: Lead): LeadInertiaInfo {
  const lastActivity = lead.updated_at || lead.created_at || new Date().toISOString();
  const isClosed = lead.estagio === 'Ganha' || lead.estagio === 'Perdida';

  let daysInactive = 0;
  try {
    const d = new Date(lastActivity);
    if (!isNaN(d.getTime())) {
      const diffMs = Date.now() - d.getTime();
      daysInactive = Math.max(0, Math.floor(diffMs / (1000 * 60 * 60 * 24)));
    }
  } catch {
    daysInactive = 0;
  }

  if (isClosed) {
    return {
      level: 'normal',
      daysInactive,
      isStale: false,
      label: `Encerrado (${lead.estagio})`,
      shortLabel: lead.estagio,
      lastActivityDate: lastActivity,
    };
  }

  if (daysInactive >= 7) {
    return {
      level: 'critical',
      daysInactive,
      isStale: true,
      label: `Inércia Crítica · ${daysInactive} dias sem atualização`,
      shortLabel: `Crítico · ${daysInactive}d parado`,
      lastActivityDate: lastActivity,
    };
  }

  if (daysInactive >= 3) {
    return {
      level: 'warning',
      daysInactive,
      isStale: true,
      label: `Em Atenção · ${daysInactive} dias sem atualização`,
      shortLabel: `Atenção · ${daysInactive}d sem ação`,
      lastActivityDate: lastActivity,
    };
  }

  return {
    level: 'normal',
    daysInactive,
    isStale: false,
    label:
      daysInactive === 0
        ? 'Atualizado hoje'
        : `Atualizado há ${daysInactive} ${daysInactive === 1 ? 'dia' : 'dias'}`,
    shortLabel: daysInactive === 0 ? 'Hoje' : `${daysInactive}d`,
    lastActivityDate: lastActivity,
  };
}

/**
 * Estilização semântica refinada para cada estágio comercial
 */
export function getStageConfig(stage: LeadStage): {
  colorText: string;
  badgeBg: string;
  badgeBorder: string;
  accentBar: string;
  pillBg: string;
} {
  switch (stage) {
    case 'Prospecção':
      return {
        colorText: 'text-slate-700',
        badgeBg: 'bg-slate-100',
        badgeBorder: 'border-slate-200',
        accentBar: 'bg-slate-400',
        pillBg: 'bg-slate-100 text-slate-700 border-slate-200',
      };
    case 'Primeiro Contato':
      return {
        colorText: 'text-sky-700',
        badgeBg: 'bg-sky-50',
        badgeBorder: 'border-sky-200',
        accentBar: 'bg-sky-500',
        pillBg: 'bg-sky-50 text-sky-700 border-sky-200',
      };
    case 'Proposta Enviada':
      return {
        colorText: 'text-amber-700',
        badgeBg: 'bg-amber-50',
        badgeBorder: 'border-amber-200',
        accentBar: 'bg-amber-500',
        pillBg: 'bg-amber-50 text-amber-800 border-amber-200',
      };
    case 'Negociação':
      return {
        colorText: 'text-indigo-700',
        badgeBg: 'bg-indigo-50',
        badgeBorder: 'border-indigo-200',
        accentBar: 'bg-indigo-600',
        pillBg: 'bg-indigo-50 text-indigo-700 border-indigo-200',
      };
    case 'Ganha':
      return {
        colorText: 'text-emerald-700',
        badgeBg: 'bg-emerald-50',
        badgeBorder: 'border-emerald-200',
        accentBar: 'bg-emerald-600',
        pillBg: 'bg-emerald-50 text-emerald-700 border-emerald-200',
      };
    case 'Perdida':
      return {
        colorText: 'text-rose-700',
        badgeBg: 'bg-rose-50',
        badgeBorder: 'border-rose-200',
        accentBar: 'bg-rose-500',
        pillBg: 'bg-rose-50 text-rose-700 border-rose-200',
      };
    default:
      return {
        colorText: 'text-slate-600',
        badgeBg: 'bg-slate-100',
        badgeBorder: 'border-slate-200',
        accentBar: 'bg-slate-400',
        pillBg: 'bg-slate-100 text-slate-600 border-slate-200',
      };
  }
}
