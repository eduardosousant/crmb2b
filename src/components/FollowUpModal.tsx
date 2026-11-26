import React, { useState, useEffect } from 'react';
import { Lead, LeadStage, LEAD_STAGES } from '../types';
import { formatBRL, getLeadInertia, getWhatsAppLink } from '../lib/utils';
import {
  X,
  Clock,
  AlertTriangle,
  MessageSquarePlus,
  Send,
  Phone,
  ExternalLink,
  CheckCircle2,
  Building2,
} from 'lucide-react';

interface FollowUpModalProps {
  isOpen: boolean;
  lead: Lead | null;
  onClose: () => void;
  onConfirmFollowUp: (leadId: string, note: string, newStage?: LeadStage) => Promise<void>;
}

const QUICK_FOLLOWUP_TEMPLATES = [
  'Realizado contato via WhatsApp para acompanhamento da proposta; cliente informou que dará retorno até o final da semana.',
  'Reunião de alinhamento realizada com o decisor técnico; aguardando validação final do departamento de compras.',
  'Tentativa de contato por telefone e mensagem enviada solicitando atualização sobre o cronograma de aprovação.',
  'Enviada apresentação complementar e condições comerciais revisadas conforme solicitado pelo cliente.',
];

export const FollowUpModal: React.FC<FollowUpModalProps> = ({
  isOpen,
  lead,
  onClose,
  onConfirmFollowUp,
}) => {
  const [note, setNote] = useState('');
  const [selectedStage, setSelectedStage] = useState<LeadStage>('Prospecção');
  const [isSubmitting, setIsSubmitting] = useState(false);
  const [error, setError] = useState<string | null>(null);

  useEffect(() => {
    if (lead && isOpen) {
      setNote('');
      setSelectedStage(lead.estagio);
      setError(null);
    }
  }, [lead, isOpen]);

  if (!isOpen || !lead) return null;

  const inertia = getLeadInertia(lead);
  const waLink = getWhatsAppLink(lead.telefone, lead.nome_empresa);

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!note.trim()) {
      setError('Descreva brevemente a interação ou tentativa de contato realizada.');
      return;
    }

    setIsSubmitting(true);
    setError(null);

    try {
      const stageChanged = selectedStage !== lead.estagio ? selectedStage : undefined;
      await onConfirmFollowUp(lead.id, note.trim(), stageChanged);
      onClose();
    } catch (err: unknown) {
      const msg = err instanceof Error ? err.message : 'Erro ao registrar acompanhamento';
      setError(msg);
    } finally {
      setIsSubmitting(false);
    }
  };

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center p-2.5 sm:p-4 bg-slate-900/60 backdrop-blur-xs overflow-y-auto">
      <div className="bg-white border border-slate-200 rounded-2xl w-full max-w-lg my-auto overflow-hidden shadow-2xl flex flex-col max-h-[94vh]">
        {/* Header */}
        <div className="px-4 sm:px-6 py-3.5 sm:py-4 border-b border-slate-200 bg-slate-50 flex items-center justify-between shrink-0">
          <div className="flex items-center gap-2.5 min-w-0">
            <div className="w-8 h-8 sm:w-9 sm:h-9 rounded-xl bg-emerald-600 text-white flex items-center justify-center shadow-2xs shrink-0">
              <MessageSquarePlus className="w-4 h-4" />
            </div>
            <div className="min-w-0">
              <h2 className="text-xs sm:text-sm font-bold text-slate-900 truncate">
                Registrar Follow-up Comercial
              </h2>
              <p className="text-[11px] sm:text-xs text-slate-500 truncate">
                Atualiza o histórico do cliente e zera a inércia
              </p>
            </div>
          </div>
          <button
            type="button"
            onClick={onClose}
            className="p-1.5 text-slate-400 hover:text-slate-700 hover:bg-slate-200/70 rounded-xl transition-colors cursor-pointer shrink-0"
          >
            <X className="w-4 h-4" />
          </button>
        </div>

        {/* Body */}
        <form onSubmit={handleSubmit} className="p-4 sm:p-6 space-y-4 overflow-y-auto">
          {/* Resumo do Lead & Status de Inércia */}
          <div className="p-3 sm:p-3.5 bg-slate-50 border border-slate-200 rounded-xl flex flex-col gap-2">
            <div className="flex items-start justify-between gap-2">
              <div className="min-w-0">
                <div className="flex items-center gap-1.5 text-xs font-bold text-slate-900 truncate">
                  <Building2 className="w-3.5 h-3.5 text-slate-400 shrink-0" />
                  <span className="truncate">{lead.nome_empresa}</span>
                </div>
                <p className="text-[11px] text-slate-500 mt-0.5 truncate">
                  Contato: {lead.contato_nome} {lead.vendedor_nome ? `· Resp: ${lead.vendedor_nome}` : ''}
                </p>
              </div>
              <div className="text-right shrink-0">
                <span className="text-xs font-bold font-mono tabular-nums text-emerald-700 block">
                  {formatBRL(lead.valor_proposta)}
                </span>
                {inertia.isStale && (
                  <span
                    className={`inline-flex items-center gap-1 text-[10.5px] font-semibold mt-0.5 ${
                      inertia.level === 'critical' ? 'text-rose-700' : 'text-amber-700'
                    }`}
                  >
                    {inertia.level === 'critical' ? (
                      <AlertTriangle className="w-3 h-3 shrink-0" />
                    ) : (
                      <Clock className="w-3 h-3 shrink-0" />
                    )}
                    <span className="font-mono tabular-nums">{inertia.shortLabel}</span>
                  </span>
                )}
              </div>
            </div>

            {waLink && (
              <div className="pt-2 border-t border-slate-200/70 flex flex-wrap items-center justify-between gap-1 text-xs">
                <span className="text-slate-500 flex items-center gap-1 text-[11px]">
                  <Phone className="w-3 h-3 text-slate-400" />
                  {lead.telefone}
                </span>
                <a
                  href={waLink}
                  target="_blank"
                  rel="noopener noreferrer"
                  className="inline-flex items-center gap-1 text-[11px] font-semibold text-emerald-700 hover:text-emerald-800 hover:underline"
                >
                  <span>Acionar no WhatsApp</span>
                  <ExternalLink className="w-3 h-3" />
                </a>
              </div>
            )}
          </div>

          {error && (
            <div className="p-3 bg-rose-50 border border-rose-200 rounded-xl text-xs text-rose-800">
              {error}
            </div>
          )}

          {/* Sugestões Rápidas */}
          <div>
            <label className="block text-[11px] font-semibold text-slate-600 mb-1.5">
              Sugestões rápidas de registro (toque para preencher):
            </label>
            <div className="flex flex-col gap-1.5">
              {QUICK_FOLLOWUP_TEMPLATES.map((tpl, idx) => (
                <button
                  key={idx}
                  type="button"
                  onClick={() => setNote(tpl)}
                  className="text-left text-[11px] text-slate-600 hover:text-slate-900 bg-slate-50 hover:bg-emerald-50/70 border border-slate-200 hover:border-emerald-300 rounded-lg px-2.5 py-1.5 transition-colors cursor-pointer line-clamp-1"
                >
                  {tpl}
                </button>
              ))}
            </div>
          </div>

          {/* Nota de Follow-up */}
          <div>
            <label className="block text-xs font-semibold text-slate-700 mb-1.5">
              Descrição do Acompanhamento / Interação *
            </label>
            <textarea
              rows={3}
              required
              value={note}
              onChange={(e) => setNote(e.target.value)}
              placeholder="Descreva o retorno do cliente, próximos passos ou tentativa de contato..."
              className="w-full bg-slate-50 border border-slate-200 rounded-xl p-3 text-xs text-slate-900 placeholder-slate-400 focus:outline-none focus:ring-2 focus:ring-emerald-500/20 focus:border-emerald-500 focus:bg-white transition-all"
            />
          </div>

          {/* Atualizar Estágio Opcionalmente */}
          <div>
            <label className="block text-xs font-semibold text-slate-700 mb-1.5">
              Estágio da Oportunidade
            </label>
            <select
              value={selectedStage}
              onChange={(e) => setSelectedStage(e.target.value as LeadStage)}
              className="w-full bg-slate-50 border border-slate-200 rounded-xl px-3 py-2 text-xs font-medium text-slate-800 focus:outline-none focus:border-emerald-500 cursor-pointer"
            >
              {LEAD_STAGES.filter((s) => s !== 'Perdida').map((st) => (
                <option key={st} value={st}>
                  {st} {st === lead.estagio ? '(Atual)' : ''}
                </option>
              ))}
            </select>
          </div>

          {/* Actions */}
          <div className="flex flex-col-reverse sm:flex-row items-stretch sm:items-center justify-end gap-2 pt-2 border-t border-slate-100">
            <button
              type="button"
              onClick={onClose}
              className="px-4 py-2 text-xs font-semibold text-slate-600 hover:text-slate-900 hover:bg-slate-100 rounded-xl transition-colors cursor-pointer text-center"
            >
              Cancelar
            </button>
            <button
              type="submit"
              disabled={isSubmitting}
              className="flex items-center justify-center gap-1.5 px-4 py-2 text-xs font-semibold text-white bg-emerald-600 hover:bg-emerald-500 rounded-xl transition-all shadow-xs cursor-pointer disabled:opacity-50"
            >
              <Send className="w-3.5 h-3.5" />
              <span>{isSubmitting ? 'Salvando...' : 'Registrar Follow-up'}</span>
            </button>
          </div>
        </form>
      </div>
    </div>
  );
};
