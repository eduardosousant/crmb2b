import React, { useState } from 'react';
import { Lead, LeadStage, LEAD_STAGES } from '../types';
import { formatBRL, formatDate, getWhatsAppLink, getStageConfig, getLeadInertia } from '../lib/utils';
import { useAuth } from '../context/AuthContext';
import {
  FileText,
  Image as ImageIcon,
  ExternalLink,
  Phone,
  Mail,
  User,
  MessageSquare,
  MoreVertical,
  Edit2,
  Trash2,
  Copy,
  Check,
  ChevronRight,
  Maximize2,
  Building2,
  UserCheck,
  FileX,
  AlertCircle,
  Clock,
  AlertTriangle,
  MessageSquarePlus,
} from 'lucide-react';

interface LeadCardProps {
  lead: Lead;
  onEdit: (lead: Lead) => void;
  onDelete: (id: string) => void;
  onDecline?: (lead: Lead) => void;
  onRegisterFollowUp?: (lead: Lead) => void;
  onStageChange: (id: string, stage: LeadStage) => void;
  onViewDetails: (lead: Lead) => void;
  compact?: boolean;
}

export const LeadCard: React.FC<LeadCardProps> = ({
  lead,
  onEdit,
  onDelete,
  onDecline,
  onRegisterFollowUp,
  onStageChange,
  onViewDetails,
  compact = false,
}) => {
  const { canEditLeads, canDeleteLeads, canDeclineLeads, isSuperUser } = useAuth();
  const [showMenu, setShowMenu] = useState(false);
  const [copiedTranscript, setCopiedTranscript] = useState(false);

  const stageStyle = getStageConfig(lead.estagio);
  const waLink = getWhatsAppLink(lead.telefone, lead.nome_empresa);
  const inertia = getLeadInertia(lead);

  const handleCopyTranscript = (e: React.MouseEvent) => {
    e.stopPropagation();
    if (!lead.historico_conversa) return;
    navigator.clipboard.writeText(lead.historico_conversa);
    setCopiedTranscript(true);
    setTimeout(() => setCopiedTranscript(false), 2000);
  };

  const isDeclined = lead.estagio === 'Perdida' && Boolean(lead.motivo_declinio);

  return (
    <div
      className={`bg-white border rounded-2xl p-4.5 flex flex-col justify-between transition-all duration-200 shadow-xs hover:shadow-md relative group ${
        inertia.level === 'critical'
          ? 'border-rose-300/90 hover:border-rose-400'
          : inertia.level === 'warning'
          ? 'border-amber-300/90 hover:border-amber-400'
          : 'border-slate-200/90 hover:border-slate-300'
      }`}
    >
      {/* Card Header */}
      <div>
        <div className="flex items-start justify-between gap-2 mb-1.5">
          <div className="flex-1 min-w-0">
            <h3 className="text-base font-bold text-slate-900 truncate tracking-tight">
              {lead.nome_empresa}
            </h3>
            <div className="flex items-center gap-1.5 text-xs text-slate-500 mt-0.5 truncate">
              <User className="w-3.5 h-3.5 shrink-0 text-slate-400" />
              <span className="truncate">{lead.contato_nome}</span>
            </div>
          </div>

          {/* Valor Formatado em R$ */}
          <div className="text-right shrink-0">
            <div className="text-sm font-bold font-mono tabular-nums text-emerald-700">
              {formatBRL(lead.valor_proposta)}
            </div>
            <span className="text-[11px] text-slate-400 block">
              {formatDate(lead.created_at)}
            </span>
          </div>
        </div>

        {/* Badges de Vendedor / Carteira, Empresa & Alerta de Inércia */}
        <div className="flex flex-wrap items-center gap-1.5 mb-2">
          {lead.vendedor_nome && (
            <span className="inline-flex items-center gap-1 px-2 py-0.5 rounded-md text-[10.5px] font-semibold bg-emerald-50 text-emerald-800 border border-emerald-200/80">
              <UserCheck className="w-3 h-3 text-emerald-600" />
              <span>{lead.vendedor_nome}</span>
            </span>
          )}

          {isSuperUser && lead.empresa_nome && (
            <span className="inline-flex items-center gap-1 px-2 py-0.5 rounded-md text-[10.5px] font-semibold bg-purple-50 text-purple-800 border border-purple-200/80">
              <Building2 className="w-3 h-3 text-purple-600" />
              <span className="truncate max-w-[130px]">{lead.empresa_nome}</span>
            </span>
          )}

          {inertia.isStale && (
            <span
              className={`inline-flex items-center gap-1 px-2 py-0.5 rounded-md text-[10.5px] font-bold font-mono tabular-nums border ${
                inertia.level === 'critical'
                  ? 'bg-rose-50 text-rose-800 border-rose-200'
                  : 'bg-amber-50 text-amber-800 border-amber-200'
              }`}
              title={`Última atualização em ${formatDate(inertia.lastActivityDate)}`}
            >
              {inertia.level === 'critical' ? (
                <AlertTriangle className="w-3 h-3 text-rose-600 shrink-0" />
              ) : (
                <Clock className="w-3 h-3 text-amber-600 shrink-0" />
              )}
              <span>{inertia.shortLabel}</span>
            </span>
          )}
        </div>

        {/* Banner de Alerta de Inércia com Ação Rápida de Follow-up */}
        {inertia.isStale && (
          <div
            className={`mb-2 p-2 rounded-xl border flex items-center justify-between gap-2 text-[11px] ${
              inertia.level === 'critical'
                ? 'bg-rose-50/90 border-rose-200 text-rose-900'
                : 'bg-amber-50/90 border-amber-200 text-amber-900'
            }`}
          >
            <div className="flex items-center gap-1.5 min-w-0">
              {inertia.level === 'critical' ? (
                <AlertTriangle className="w-3.5 h-3.5 text-rose-600 shrink-0" />
              ) : (
                <Clock className="w-3.5 h-3.5 text-amber-600 shrink-0" />
              )}
              <div className="min-w-0">
                <span className="font-bold font-mono tabular-nums block leading-tight">
                  {inertia.label}
                </span>
                <span className="text-[10px] opacity-80 block truncate">
                  Última interação: {formatDate(inertia.lastActivityDate)}
                </span>
              </div>
            </div>

            {canEditLeads && onRegisterFollowUp && (
              <button
                type="button"
                onClick={(e) => {
                  e.stopPropagation();
                  onRegisterFollowUp(lead);
                }}
                className={`px-2 py-1 rounded-lg text-[10.5px] font-bold inline-flex items-center gap-1 shrink-0 transition-colors cursor-pointer ${
                  inertia.level === 'critical'
                    ? 'bg-rose-600 hover:bg-rose-500 text-white shadow-2xs'
                    : 'bg-amber-600 hover:bg-amber-500 text-white shadow-2xs'
                }`}
                title="Registrar novo contato ou follow-up para atualizar este lead"
              >
                <MessageSquarePlus className="w-3 h-3" />
                <span>Follow-up</span>
              </button>
            )}
          </div>
        )}

        {/* Motivo do Declínio (se lead foi declinado/perdido) */}
        {isDeclined && (
          <div className="mb-2 p-2 bg-amber-50/90 border border-amber-200 rounded-xl text-[11px] text-amber-900 flex items-start gap-1.5">
            <AlertCircle className="w-3.5 h-3.5 text-amber-600 shrink-0 mt-0.5" />
            <div className="min-w-0">
              <strong className="block text-[10.5px] font-bold text-amber-800 uppercase tracking-wider">
                Motivo do Declínio:
              </strong>
              <p className="line-clamp-2 italic">{lead.motivo_declinio}</p>
            </div>
          </div>
        )}

        {/* Informações de Contato (Telefone, E-mail, WhatsApp) */}
        <div className="flex flex-wrap items-center gap-x-4 gap-y-1 text-xs text-slate-600 py-2 border-y border-slate-100 my-2">
          {lead.telefone ? (
            <div className="flex items-center gap-1.5">
              <Phone className="w-3.5 h-3.5 text-slate-400 shrink-0" />
              <span>{lead.telefone}</span>
              {waLink && (
                <a
                  href={waLink}
                  target="_blank"
                  rel="noopener noreferrer"
                  className="text-[11px] font-medium text-emerald-700 hover:text-emerald-800 hover:underline inline-flex items-center gap-0.5 ml-1"
                  title="Abrir conversa no WhatsApp"
                >
                  (WhatsApp)
                </a>
              )}
            </div>
          ) : (
            <span className="text-slate-400 text-[11px]">Sem telefone</span>
          )}

          {lead.email && (
            <div className="flex items-center gap-1.5 truncate max-w-full">
              <Mail className="w-3.5 h-3.5 text-slate-400 shrink-0" />
              <a
                href={`mailto:${lead.email}`}
                className="hover:text-slate-900 hover:underline truncate"
              >
                {lead.email}
              </a>
            </div>
          )}
        </div>

        {/* Caixa de Histórico / Transcrição com Scroll */}
        <div className="my-2">
          <div className="flex items-center justify-between text-xs text-slate-500 mb-1.5">
            <span className="flex items-center gap-1.5 font-semibold text-slate-700">
              <MessageSquare className="w-3.5 h-3.5 text-slate-400" />
              Histórico / Transcrição
            </span>
            <div className="flex items-center gap-2">
              {lead.historico_conversa && (
                <button
                  type="button"
                  onClick={handleCopyTranscript}
                  className="text-[11px] text-slate-500 hover:text-slate-800 flex items-center gap-1 transition-colors cursor-pointer"
                  title="Copiar texto da conversa"
                >
                  {copiedTranscript ? (
                    <>
                      <Check className="w-3 h-3 text-emerald-600" />
                      <span className="text-emerald-600 font-medium">Copiado</span>
                    </>
                  ) : (
                    <>
                      <Copy className="w-3 h-3" />
                      <span>Copiar</span>
                    </>
                  )}
                </button>
              )}
              <button
                type="button"
                onClick={() => onViewDetails(lead)}
                className="text-[11px] text-slate-500 hover:text-slate-800 flex items-center gap-0.5 transition-colors cursor-pointer"
                title="Expandir detalhes"
              >
                <Maximize2 className="w-3 h-3" />
              </button>
            </div>
          </div>

          <div
            className={`w-full rounded-xl bg-slate-50/90 border border-slate-200/80 p-2.5 font-mono text-[11.5px] leading-relaxed text-slate-700 overflow-y-auto whitespace-pre-wrap select-text ${
              compact ? 'max-h-24' : 'max-h-36'
            }`}
          >
            {lead.historico_conversa?.trim() ? (
              lead.historico_conversa
            ) : (
              <span className="text-slate-400 italic font-sans text-xs">
                Nenhuma transcrição ou histórico registrado.
              </span>
            )}
          </div>
        </div>
      </div>

      {/* Card Footer: Comprovantes (PDF e Print) + Estágio e Ações */}
      <div className="pt-2.5 mt-1 border-t border-slate-100 flex flex-col gap-2.5">
        {/* Botões diretos para abrir PDF da Proposta e Print da Conversa em nova aba */}
        <div className="flex items-center gap-2">
          {lead.proposta_pdf_url ? (
            <a
              href={lead.proposta_pdf_url}
              target="_blank"
              rel="noopener noreferrer"
              className="flex-1 flex items-center justify-center gap-1.5 px-2.5 py-1.5 text-xs font-semibold text-amber-900 bg-amber-50 hover:bg-amber-100 border border-amber-200 rounded-xl transition-colors truncate"
              title="Abrir proposta em PDF em nova aba"
            >
              <FileText className="w-3.5 h-3.5 shrink-0 text-amber-700" />
              <span className="truncate">Proposta PDF</span>
              <ExternalLink className="w-3 h-3 shrink-0 opacity-70" />
            </a>
          ) : (
            <div className="flex-1 flex items-center justify-center gap-1.5 px-2.5 py-1.5 text-xs text-slate-400 bg-slate-100/60 border border-slate-200/60 rounded-xl cursor-not-allowed">
              <FileText className="w-3.5 h-3.5 shrink-0 opacity-40" />
              <span className="truncate">Sem PDF</span>
            </div>
          )}

          {lead.print_conversa_url ? (
            <a
              href={lead.print_conversa_url}
              target="_blank"
              rel="noopener noreferrer"
              className="flex-1 flex items-center justify-center gap-1.5 px-2.5 py-1.5 text-xs font-semibold text-sky-900 bg-sky-50 hover:bg-sky-100 border border-sky-200 rounded-xl transition-colors truncate"
              title="Abrir print da conversa em nova aba"
            >
              <ImageIcon className="w-3.5 h-3.5 shrink-0 text-sky-700" />
              <span className="truncate">Print Conversa</span>
              <ExternalLink className="w-3 h-3 shrink-0 opacity-70" />
            </a>
          ) : (
            <div className="flex-1 flex items-center justify-center gap-1.5 px-2.5 py-1.5 text-xs text-slate-400 bg-slate-100/60 border border-slate-200/60 rounded-xl cursor-not-allowed">
              <ImageIcon className="w-3.5 h-3.5 shrink-0 opacity-40" />
              <span className="truncate">Sem Print</span>
            </div>
          )}
        </div>

        {/* Seletor de Estágio + Menu de Ações (Editar, Declinar, Excluir) */}
        <div className="flex items-center justify-between gap-2">
          {/* Seletor de estágio inline */}
          <div className="flex items-center gap-1.5 flex-1 min-w-0">
            <span
              className={`w-2 h-2 rounded-full shrink-0 ${stageStyle.accentBar}`}
            />
            {canEditLeads ? (
              <select
                value={lead.estagio}
                onChange={(e) => onStageChange(lead.id, e.target.value as LeadStage)}
                className="text-xs bg-slate-50 border border-slate-200 text-slate-800 rounded-lg py-1 px-2 focus:outline-none focus:border-emerald-500 cursor-pointer w-full truncate font-medium"
                title="Alterar estágio do lead"
              >
                {LEAD_STAGES.map((st) => (
                  <option key={st} value={st}>
                    {st}
                  </option>
                ))}
              </select>
            ) : (
              <span className="text-xs text-slate-700 font-medium py-1 px-2 bg-slate-100 rounded-lg border border-slate-200 truncate">
                {lead.estagio}
              </span>
            )}
          </div>

          {/* Menu Dropdown de Ações */}
          <div className="relative">
            <button
              type="button"
              onClick={() => setShowMenu(!showMenu)}
              className="p-1.5 text-slate-400 hover:text-slate-700 hover:bg-slate-100 rounded-lg transition-colors cursor-pointer"
              title="Opções do lead"
            >
              <MoreVertical className="w-4 h-4" />
            </button>

            {showMenu && (
              <>
                <div
                  className="fixed inset-0 z-40"
                  onClick={() => setShowMenu(false)}
                />
                <div className="absolute right-0 bottom-full mb-1 w-44 bg-white border border-slate-200 rounded-xl shadow-lg py-1 z-50 text-xs">
                  <button
                    type="button"
                    onClick={() => {
                      setShowMenu(false);
                      onViewDetails(lead);
                    }}
                    className="w-full text-left px-3 py-1.5 text-slate-700 hover:bg-slate-50 flex items-center gap-2 cursor-pointer"
                  >
                    <ChevronRight className="w-3.5 h-3.5 text-slate-400" />
                    Ver Detalhes
                  </button>

                  {canEditLeads &&
                    onRegisterFollowUp &&
                    lead.estagio !== 'Ganha' &&
                    lead.estagio !== 'Perdida' && (
                      <button
                        type="button"
                        onClick={() => {
                          setShowMenu(false);
                          onRegisterFollowUp(lead);
                        }}
                        className="w-full text-left px-3 py-1.5 text-emerald-700 hover:bg-emerald-50 flex items-center gap-2 cursor-pointer font-semibold"
                      >
                        <MessageSquarePlus className="w-3.5 h-3.5 text-emerald-600" />
                        Registrar Follow-up
                      </button>
                    )}

                  {canEditLeads && (
                    <button
                      type="button"
                      onClick={() => {
                        setShowMenu(false);
                        onEdit(lead);
                      }}
                      className="w-full text-left px-3 py-1.5 text-slate-700 hover:bg-slate-50 flex items-center gap-2 cursor-pointer"
                    >
                      <Edit2 className="w-3.5 h-3.5 text-slate-400" />
                      Editar Lead
                    </button>
                  )}

                  {/* Declinar Lead (Ação disponível para Gestor Comercial e Vendedor) */}
                  {canDeclineLeads && lead.estagio !== 'Perdida' && onDecline && (
                    <button
                      type="button"
                      onClick={() => {
                        setShowMenu(false);
                        onDecline(lead);
                      }}
                      className="w-full text-left px-3 py-1.5 text-amber-700 hover:bg-amber-50 flex items-center gap-2 cursor-pointer font-semibold"
                    >
                      <FileX className="w-3.5 h-3.5 text-amber-600" />
                      Declinar Lead
                    </button>
                  )}

                  {/* Exclusão Definitiva (EXCLUSIVO SUPER USUÁRIO) */}
                  {canDeleteLeads && (
                    <button
                      type="button"
                      onClick={() => {
                        setShowMenu(false);
                        if (
                          confirm(
                            `[Exclusão Definitiva - Super Usuário]\nDeseja realmente remover permanentemente o lead "${lead.nome_empresa}"?`
                          )
                        ) {
                          onDelete(lead.id);
                        }
                      }}
                      className="w-full text-left px-3 py-1.5 text-rose-600 hover:bg-rose-50 flex items-center gap-2 cursor-pointer"
                    >
                      <Trash2 className="w-3.5 h-3.5 text-rose-600" />
                      Excluir Definitivamente
                    </button>
                  )}
                </div>
              </>
            )}
          </div>
        </div>
      </div>
    </div>
  );
};
