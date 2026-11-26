import React, { useState } from 'react';
import { Lead } from '../types';
import { formatBRL } from '../lib/utils';
import {
  X,
  AlertTriangle,
  FileX,
  MessageSquare,
  Building2,
  DollarSign,
  CheckCircle2,
} from 'lucide-react';

interface DeclineLeadModalProps {
  isOpen: boolean;
  lead: Lead | null;
  onClose: () => void;
  onConfirmDecline: (leadId: string, motivo: string) => Promise<void>;
}

const COMMON_DECLINE_REASONS = [
  'Preço / Orçamento fora do limite (Budget)',
  'Optou por solução da concorrência',
  'Projeto postergado / Sem prioridade no trimestre',
  'Sem retorno após múltiplos follow-ups (Incontactável)',
  'Fora do Perfil de Cliente Ideal (ICP)',
  'Diretoria vetou investimento em Capex',
  'Outro motivo específico',
];

export const DeclineLeadModal: React.FC<DeclineLeadModalProps> = ({
  isOpen,
  lead,
  onClose,
  onConfirmDecline,
}) => {
  const [selectedReason, setSelectedReason] = useState<string>(COMMON_DECLINE_REASONS[0]);
  const [customReason, setCustomReason] = useState<string>('');
  const [isSubmitting, setIsSubmitting] = useState<boolean>(false);
  const [error, setError] = useState<string | null>(null);

  if (!isOpen || !lead) return null;

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setError(null);

    const motivoFinal =
      selectedReason === 'Outro motivo específico'
        ? customReason.trim()
        : customReason.trim()
        ? `${selectedReason}: ${customReason.trim()}`
        : selectedReason;

    if (!motivoFinal) {
      setError('Por favor, informe ou selecione o motivo do declínio do lead.');
      return;
    }

    setIsSubmitting(true);
    try {
      await onConfirmDecline(lead.id, motivoFinal);
      onClose();
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Falha ao declinar o lead.');
    } finally {
      setIsSubmitting(false);
    }
  };

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center p-3 sm:p-4 bg-slate-900/50 backdrop-blur-xs overflow-y-auto">
      <div className="bg-white border border-slate-200 rounded-2xl w-full max-w-lg my-6 overflow-hidden shadow-2xl flex flex-col animate-in fade-in zoom-in-95 duration-150">
        {/* Header */}
        <div className="px-6 py-4 border-b border-slate-100 flex items-center justify-between bg-amber-50/60 shrink-0">
          <div className="flex items-center gap-2.5">
            <div className="w-10 h-10 rounded-xl bg-amber-100 border border-amber-200 flex items-center justify-center text-amber-700">
              <FileX className="w-5 h-5" />
            </div>
            <div>
              <h2 className="text-base font-bold text-slate-900">
                Declinar Lead Comercial
              </h2>
              <p className="text-xs text-slate-500">
                O lead será movido para o estágio <strong>Perdida</strong> com justificativa auditável
              </p>
            </div>
          </div>
          <button
            type="button"
            onClick={onClose}
            className="p-1.5 text-slate-400 hover:text-slate-700 hover:bg-slate-100 rounded-xl transition-colors cursor-pointer"
          >
            <X className="w-5 h-5" />
          </button>
        </div>

        {/* Lead Summary Info */}
        <div className="px-6 py-3 bg-slate-50 border-b border-slate-200/80 flex items-center justify-between gap-3 text-xs">
          <div className="min-w-0">
            <span className="text-[11px] text-slate-400 block font-medium">Empresa</span>
            <span className="font-bold text-slate-800 truncate block">
              {lead.nome_empresa}
            </span>
          </div>
          <div className="text-right shrink-0">
            <span className="text-[11px] text-slate-400 block font-medium">Valor em Proposta</span>
            <span className="font-mono font-bold text-slate-700">
              {formatBRL(lead.valor_proposta)}
            </span>
          </div>
        </div>

        {/* Form Body */}
        <form onSubmit={handleSubmit} className="p-6 flex flex-col gap-4">
          {error && (
            <div className="p-3 bg-rose-50 border border-rose-200 text-rose-800 rounded-xl text-xs flex items-center gap-2">
              <AlertTriangle className="w-4 h-4 shrink-0 text-rose-600" />
              <span>{error}</span>
            </div>
          )}

          <div>
            <label className="block text-xs font-bold text-slate-700 mb-1.5">
              Motivo Principal do Declínio *
            </label>
            <div className="space-y-1.5">
              {COMMON_DECLINE_REASONS.map((reason) => (
                <label
                  key={reason}
                  className={`flex items-center gap-2.5 p-2.5 rounded-xl border text-xs cursor-pointer transition-all ${
                    selectedReason === reason
                      ? 'bg-amber-50/80 border-amber-300 text-amber-900 font-semibold shadow-2xs'
                      : 'border-slate-200 hover:bg-slate-50 text-slate-700'
                  }`}
                >
                  <input
                    type="radio"
                    name="declineReason"
                    value={reason}
                    checked={selectedReason === reason}
                    onChange={() => setSelectedReason(reason)}
                    className="text-amber-600 focus:ring-amber-500 w-3.5 h-3.5"
                  />
                  <span>{reason}</span>
                </label>
              ))}
            </div>
          </div>

          <div>
            <label className="block text-xs font-bold text-slate-700 mb-1">
              Observações e Detalhes Adicionais (opcional)
            </label>
            <textarea
              value={customReason}
              onChange={(e) => setCustomReason(e.target.value)}
              placeholder="Ex: Cliente elogiou a proposta técnica, mas a diretoria congelou o capex de 2026. Alinhar contato em Janeiro..."
              rows={3}
              className="w-full bg-slate-50 border border-slate-200 rounded-xl p-2.5 text-xs text-slate-900 placeholder-slate-400 focus:outline-none focus:ring-2 focus:ring-amber-500/20 focus:border-amber-500 focus:bg-white transition-all font-mono"
            />
          </div>

          <div className="p-3 bg-slate-50 border border-slate-200 rounded-xl text-[11.5px] text-slate-500 flex items-start gap-2">
            <MessageSquare className="w-4 h-4 text-slate-400 shrink-0 mt-0.5" />
            <span>
              Ao declinar, o histórico da conversa receberá uma entrada automática com a data, o seu nome e o motivo do declínio para prestação de contas. O lead não será excluído do banco.
            </span>
          </div>

          {/* Footer buttons */}
          <div className="pt-2 flex items-center justify-end gap-2.5">
            <button
              type="button"
              onClick={onClose}
              disabled={isSubmitting}
              className="px-4 py-2 text-xs font-semibold text-slate-600 hover:text-slate-900 hover:bg-slate-100 rounded-xl transition-colors cursor-pointer"
            >
              Cancelar
            </button>
            <button
              type="submit"
              disabled={isSubmitting}
              className="px-4 py-2 bg-amber-600 hover:bg-amber-500 disabled:opacity-50 text-white font-bold text-xs rounded-xl transition-all shadow-xs flex items-center gap-1.5 cursor-pointer"
            >
              <span>{isSubmitting ? 'Declinando...' : 'Confirmar Declínio do Lead'}</span>
            </button>
          </div>
        </form>
      </div>
    </div>
  );
};
