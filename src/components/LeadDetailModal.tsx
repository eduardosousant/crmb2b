import React, { useState } from 'react';
import { Lead } from '../types';
import { formatBRL, formatDate, getWhatsAppLink, getStageConfig, getLeadInertia } from '../lib/utils';
import { useAuth } from '../context/AuthContext';
import {
  X,
  FileText,
  Image as ImageIcon,
  ExternalLink,
  Phone,
  Mail,
  User,
  Building2,
  Copy,
  Check,
  Calendar,
  DollarSign,
  Clock,
  AlertTriangle,
  MessageSquarePlus,
  CalendarClock,
  MessageCircle,
} from 'lucide-react';
import { CommercialSubTab } from '../types/commercial';

interface LeadDetailModalProps {
  lead: Lead | null;
  onClose: () => void;
  onEdit: (lead: Lead) => void;
  onDecline?: (lead: Lead) => void;
  onRegisterFollowUp?: (lead: Lead) => void;
  onOpenCommercialTool?: (tab: CommercialSubTab, lead: Lead) => void;
}

export const LeadDetailModal: React.FC<LeadDetailModalProps> = ({
  lead,
  onClose,
  onEdit,
  onDecline,
  onRegisterFollowUp,
  onOpenCommercialTool,
}) => {
  const { canEditLeads, canDeclineLeads } = useAuth();
  const [copied, setCopied] = useState(false);
  const [activeTab, setActiveTab] = useState<'transcricao' | 'pdf' | 'print'>('transcricao');

  if (!lead) return null;

  const stageStyle = getStageConfig(lead.estagio);
  const waLink = getWhatsAppLink(lead.telefone, lead.nome_empresa);
  const inertia = getLeadInertia(lead);

  const handleCopyTranscript = () => {
    if (!lead.historico_conversa) return;
    navigator.clipboard.writeText(lead.historico_conversa);
    setCopied(true);
    setTimeout(() => setCopied(false), 2000);
  };

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center p-2 sm:p-4 bg-slate-900/40 backdrop-blur-xs overflow-y-auto">
      <div className="bg-white border border-slate-200 rounded-2xl w-full max-w-3xl my-2 sm:my-8 overflow-hidden shadow-2xl flex flex-col max-h-[94vh]">
        {/* Header */}
        <div className="px-4 sm:px-6 py-3.5 sm:py-4 border-b border-slate-100 flex flex-col sm:flex-row sm:items-start justify-between gap-3 bg-white shrink-0">
          <div className="flex items-start justify-between gap-2">
            <div className="min-w-0">
              <div className="flex flex-wrap items-center gap-1.5 sm:gap-2 mb-1">
                <span className={`w-2.5 h-2.5 rounded-full ${stageStyle.accentBar}`} />
                <span className="text-xs font-semibold text-slate-700">
                  {lead.estagio}
                </span>
                <span className="text-slate-300">·</span>
                <span className="text-xs text-slate-500">
                  Cadastrado em {formatDate(lead.created_at)}
                </span>
                {inertia.isStale && (
                  <>
                    <span className="text-slate-300">·</span>
                    <span
                      className={`inline-flex items-center gap-1 px-2 py-0.5 rounded-md text-[11px] font-bold font-mono tabular-nums border ${
                        inertia.level === 'critical'
                          ? 'bg-rose-50 text-rose-800 border-rose-200'
                          : 'bg-amber-50 text-amber-800 border-amber-200'
                      }`}
                    >
                      {inertia.level === 'critical' ? (
                        <AlertTriangle className="w-3 h-3 text-rose-600" />
                      ) : (
                        <Clock className="w-3 h-3 text-amber-600" />
                      )}
                      <span>{inertia.label}</span>
                    </span>
                  </>
                )}
              </div>
              <h2 className="text-base sm:text-lg font-bold text-slate-900 flex items-center gap-2 truncate">
                <Building2 className="w-5 h-5 text-emerald-600 shrink-0" />
                <span className="truncate">{lead.nome_empresa}</span>
              </h2>
            </div>

            <button
              type="button"
              onClick={onClose}
              className="sm:hidden p-1.5 text-slate-400 hover:text-slate-700 hover:bg-slate-100 rounded-xl transition-colors cursor-pointer shrink-0"
            >
              <X className="w-5 h-5" />
            </button>
          </div>

          <div className="flex flex-wrap items-center gap-2">
            {canEditLeads &&
              onRegisterFollowUp &&
              lead.estagio !== 'Ganha' &&
              lead.estagio !== 'Perdida' && (
                <button
                  type="button"
                  onClick={() => {
                    onClose();
                    onRegisterFollowUp(lead);
                  }}
                  className="flex-1 sm:flex-initial justify-center px-3 py-1.5 text-xs font-bold text-white bg-emerald-600 hover:bg-emerald-500 rounded-xl transition-colors cursor-pointer inline-flex items-center gap-1.5 shadow-2xs whitespace-nowrap"
                >
                  <MessageSquarePlus className="w-3.5 h-3.5" />
                  <span>Registrar Follow-up</span>
                </button>
              )}
            {canDeclineLeads && lead.estagio !== 'Perdida' && onDecline && (
              <button
                type="button"
                onClick={() => {
                  onClose();
                  onDecline(lead);
                }}
                className="flex-1 sm:flex-initial px-3 py-1.5 text-xs font-bold text-amber-800 bg-amber-50 hover:bg-amber-100 border border-amber-200 rounded-xl transition-colors cursor-pointer whitespace-nowrap"
              >
                Declinar Lead
              </button>
            )}
            {canEditLeads && (
              <button
                type="button"
                onClick={() => {
                  onClose();
                  onEdit(lead);
                }}
                className="flex-1 sm:flex-initial px-3 py-1.5 text-xs font-semibold text-slate-700 bg-slate-100 hover:bg-slate-200 rounded-xl transition-colors cursor-pointer whitespace-nowrap"
              >
                Editar Lead
              </button>
            )}
            <button
              type="button"
              onClick={onClose}
              className="hidden sm:inline-flex p-1.5 text-slate-400 hover:text-slate-700 hover:bg-slate-100 rounded-xl transition-colors cursor-pointer"
            >
              <X className="w-5 h-5" />
            </button>
          </div>
        </div>

        {/* Motivo do Declínio Banner (se houver) */}
        {lead.estagio === 'Perdida' && lead.motivo_declinio && (
          <div className="px-4 sm:px-6 py-2.5 bg-amber-50 border-b border-amber-200 text-xs text-amber-900 flex items-center justify-between gap-3">
            <div>
              <strong className="font-bold text-amber-950">Lead Declinado: </strong>
              <span className="italic">{lead.motivo_declinio}</span>
            </div>
          </div>
        )}

        {/* Info Strip */}
        <div className="px-4 sm:px-6 py-3 bg-slate-50 border-b border-slate-100 grid grid-cols-2 sm:grid-cols-4 gap-3 text-xs">
          <div>
            <span className="text-slate-500 block text-[11px] font-medium">Contato Principal</span>
            <span className="text-slate-800 font-semibold flex items-center gap-1 mt-0.5 truncate">
              <User className="w-3.5 h-3.5 text-slate-400 shrink-0" />
              <span className="truncate">{lead.contato_nome}</span>
            </span>
            {lead.vendedor_nome && (
              <span className="text-[10px] text-emerald-700 font-semibold mt-0.5 block truncate">
                Vendedor: {lead.vendedor_nome}
              </span>
            )}
          </div>

          <div>
            <span className="text-slate-500 block text-[11px] font-medium">Telefone</span>
            <div className="flex flex-wrap items-center gap-1 mt-0.5 text-slate-800">
              <Phone className="w-3.5 h-3.5 text-slate-400 shrink-0" />
              <span className="truncate">{lead.telefone || 'N/A'}</span>
              {waLink && (
                <a
                  href={waLink}
                  target="_blank"
                  rel="noopener noreferrer"
                  className="text-emerald-600 hover:text-emerald-700 hover:underline text-[11px] font-semibold"
                >
                  WhatsApp
                </a>
              )}
            </div>
            {lead.empresa_nome && (
              <span className="text-[10px] text-purple-700 font-semibold mt-0.5 block truncate">
                Empresa: {lead.empresa_nome}
              </span>
            )}
          </div>

          <div>
            <span className="text-slate-500 block text-[11px] font-medium">E-mail</span>
            <span className="text-slate-800 flex items-center gap-1 mt-0.5 truncate">
              <Mail className="w-3.5 h-3.5 text-slate-400 shrink-0" />
              <a href={`mailto:${lead.email}`} className="truncate hover:text-emerald-700 hover:underline">
                {lead.email || 'N/A'}
              </a>
            </span>
          </div>

          <div>
            <span className="text-slate-500 block text-[11px] font-medium">Valor da Proposta</span>
            <span className="text-emerald-700 font-bold font-mono tabular-nums flex items-center gap-1 mt-0.5">
              <DollarSign className="w-3.5 h-3.5 text-emerald-600 shrink-0" />
              {formatBRL(lead.valor_proposta)}
            </span>
          </div>
        </div>

        {/* Atalhos rápidos para Central Comercial */}
        {onOpenCommercialTool && (
          <div className="px-4 sm:px-6 py-2.5 bg-white border-b border-slate-100 flex flex-wrap items-center gap-2 text-xs">
            <span className="text-[11px] font-semibold text-slate-500 mr-1">
              Ações de Conversão:
            </span>
            <button
              type="button"
              onClick={() => {
                onClose();
                onOpenCommercialTool('agenda', lead);
              }}
              className="inline-flex items-center gap-1.5 px-2.5 py-1 text-xs font-semibold text-slate-700 bg-slate-100 hover:bg-slate-200 rounded-lg transition-colors cursor-pointer"
            >
              <CalendarClock className="w-3.5 h-3.5 text-emerald-600" />
              <span>Agendar Tarefa</span>
            </button>
            <button
              type="button"
              onClick={() => {
                onClose();
                onOpenCommercialTool('propostas', lead);
              }}
              className="inline-flex items-center gap-1.5 px-2.5 py-1 text-xs font-semibold text-slate-700 bg-slate-100 hover:bg-slate-200 rounded-lg transition-colors cursor-pointer"
            >
              <FileText className="w-3.5 h-3.5 text-sky-600" />
              <span>Gerar Proposta PDF</span>
            </button>
            <button
              type="button"
              onClick={() => {
                onClose();
                onOpenCommercialTool('whatsapp', lead);
              }}
              className="inline-flex items-center gap-1.5 px-2.5 py-1 text-xs font-semibold text-emerald-800 bg-emerald-50 hover:bg-emerald-100 border border-emerald-200 rounded-lg transition-colors cursor-pointer"
            >
              <MessageCircle className="w-3.5 h-3.5 text-emerald-600" />
              <span>Script WhatsApp</span>
            </button>
          </div>
        )}

        {/* Tab Navigation for Comprovantes & Transcrição */}
        <div className="px-4 sm:px-6 pt-2.5 border-b border-slate-200 flex items-center gap-1 sm:gap-2 bg-slate-50 shrink-0 overflow-x-auto">
          <button
            type="button"
            onClick={() => setActiveTab('transcricao')}
            className={`px-3 py-2 text-xs font-semibold border-b-2 transition-colors flex items-center gap-1.5 cursor-pointer whitespace-nowrap shrink-0 ${
              activeTab === 'transcricao'
                ? 'border-emerald-600 text-emerald-700'
                : 'border-transparent text-slate-500 hover:text-slate-800'
            }`}
          >
            <span>Transcrição / Conversa</span>
          </button>

          <button
            type="button"
            onClick={() => setActiveTab('pdf')}
            className={`px-3 py-2 text-xs font-semibold border-b-2 transition-colors flex items-center gap-1.5 cursor-pointer whitespace-nowrap shrink-0 ${
              activeTab === 'pdf'
                ? 'border-amber-600 text-amber-700'
                : 'border-transparent text-slate-500 hover:text-slate-800'
            }`}
          >
            <FileText className="w-3.5 h-3.5" />
            <span>Proposta PDF {lead.proposta_pdf_url && '✓'}</span>
          </button>

          <button
            type="button"
            onClick={() => setActiveTab('print')}
            className={`px-3 py-2 text-xs font-semibold border-b-2 transition-colors flex items-center gap-1.5 cursor-pointer whitespace-nowrap shrink-0 ${
              activeTab === 'print'
                ? 'border-sky-600 text-sky-700'
                : 'border-transparent text-slate-500 hover:text-slate-800'
            }`}
          >
            <ImageIcon className="w-3.5 h-3.5" />
            <span>Print da Conversa {lead.print_conversa_url && '✓'}</span>
          </button>
        </div>

        {/* Tab Content */}
        <div className="flex-1 overflow-y-auto p-4 sm:p-6 bg-white">
          {activeTab === 'transcricao' && (
            <div>
              <div className="flex items-center justify-between mb-2">
                <span className="text-xs font-bold text-slate-700">
                  Histórico Completo de Interações e Conversas
                </span>
                {lead.historico_conversa && (
                  <button
                    type="button"
                    onClick={handleCopyTranscript}
                    className="flex items-center gap-1.5 text-xs text-slate-600 hover:text-slate-900 bg-slate-100 hover:bg-slate-200 px-2.5 py-1 rounded-lg transition-colors cursor-pointer"
                  >
                    {copied ? (
                      <>
                        <Check className="w-3.5 h-3.5 text-emerald-600" />
                        <span className="text-emerald-600 font-semibold">Texto Copiado</span>
                      </>
                    ) : (
                      <>
                        <Copy className="w-3.5 h-3.5" />
                        <span>Copiar Transcrição</span>
                      </>
                    )}
                  </button>
                )}
              </div>
              <div className="p-4 bg-slate-50 rounded-xl border border-slate-200 font-mono text-xs leading-relaxed text-slate-800 whitespace-pre-wrap select-text max-h-[400px] overflow-y-auto">
                {lead.historico_conversa || 'Nenhuma transcrição ou histórico cadastrado.'}
              </div>
            </div>
          )}

          {activeTab === 'pdf' && (
            <div>
              {lead.proposta_pdf_url ? (
                <div className="space-y-3">
                  <div className="flex items-center justify-between">
                    <span className="text-xs text-slate-500">
                      Documento hospedado no Supabase Storage (Bucket 'comprovantes')
                    </span>
                    <a
                      href={lead.proposta_pdf_url}
                      target="_blank"
                      rel="noopener noreferrer"
                      className="inline-flex items-center gap-1.5 px-3 py-1.5 text-xs font-semibold text-amber-900 bg-amber-50 hover:bg-amber-100 border border-amber-200 rounded-xl"
                    >
                      <ExternalLink className="w-3.5 h-3.5" />
                      <span>Abrir PDF em nova aba</span>
                    </a>
                  </div>
                  <div className="w-full h-[400px] rounded-xl border border-slate-200 overflow-hidden bg-slate-100">
                    <iframe
                      src={lead.proposta_pdf_url}
                      title="Proposta Comercial PDF"
                      className="w-full h-full"
                    />
                  </div>
                </div>
              ) : (
                <div className="text-center py-12 text-slate-400 text-xs">
                  Nenhum arquivo PDF de proposta foi vinculado a este lead.
                </div>
              )}
            </div>
          )}

          {activeTab === 'print' && (
            <div>
              {lead.print_conversa_url ? (
                <div className="space-y-3">
                  <div className="flex items-center justify-between">
                    <span className="text-xs text-slate-500">
                      Comprovante de interação / WhatsApp
                    </span>
                    <a
                      href={lead.print_conversa_url}
                      target="_blank"
                      rel="noopener noreferrer"
                      className="inline-flex items-center gap-1.5 px-3 py-1.5 text-xs font-semibold text-sky-900 bg-sky-50 hover:bg-sky-100 border border-sky-200 rounded-xl"
                    >
                      <ExternalLink className="w-3.5 h-3.5" />
                      <span>Abrir imagem original</span>
                    </a>
                  </div>
                  <div className="w-full flex items-center justify-center p-3 rounded-xl border border-slate-200 bg-slate-50 max-h-[460px] overflow-auto">
                    <img
                      src={lead.print_conversa_url}
                      alt="Print da conversa"
                      className="max-h-[440px] max-w-full rounded-lg object-contain shadow-xs"
                    />
                  </div>
                </div>
              ) : (
                <div className="text-center py-12 text-slate-400 text-xs">
                  Nenhum print de conversa foi anexado para este lead.
                </div>
              )}
            </div>
          )}
        </div>

        {/* Footer */}
        <div className="px-6 py-3.5 border-t border-slate-100 flex items-center justify-between bg-slate-50 text-xs text-slate-500">
          <div className="flex items-center gap-1.5">
            <Calendar className="w-3.5 h-3.5 text-slate-400" />
            <span>Atualizado em: {formatDate(lead.updated_at || lead.created_at)}</span>
          </div>
          <button
            type="button"
            onClick={onClose}
            className="px-4 py-1.5 text-xs font-semibold text-slate-700 hover:text-slate-900 bg-white hover:bg-slate-100 border border-slate-200 rounded-xl transition-colors cursor-pointer"
          >
            Fechar
          </button>
        </div>
      </div>
    </div>
  );
};
