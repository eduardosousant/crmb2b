import React, { useState } from 'react';
import { Lead, LeadStage, LEAD_STAGES } from '../types';
import { useLeads } from '../context/LeadContext';
import { useAuth } from '../context/AuthContext';
import { LeadCard } from './LeadCard';
import { formatBRL, getStageConfig, getLeadInertia } from '../lib/utils';
import { Plus, Clock } from 'lucide-react';

interface KanbanBoardProps {
  onEditLead: (lead: Lead) => void;
  onViewLeadDetails: (lead: Lead) => void;
  onAddLeadAtStage: (stage: LeadStage) => void;
  onDeclineLead?: (lead: Lead) => void;
  onRegisterFollowUp?: (lead: Lead) => void;
}

export const KanbanBoard: React.FC<KanbanBoardProps> = ({
  onEditLead,
  onViewLeadDetails,
  onAddLeadAtStage,
  onDeclineLead,
  onRegisterFollowUp,
}) => {
  const { filteredLeads, updateLeadStage, deleteLead } = useLeads();
  const { canEditLeads, canCreateLeads } = useAuth();
  const [draggedLeadId, setDraggedLeadId] = useState<string | null>(null);
  const [activeDropStage, setActiveDropStage] = useState<LeadStage | null>(null);

  const handleDragStart = (leadId: string) => {
    if (!canEditLeads) return;
    setDraggedLeadId(leadId);
  };

  const handleDragOver = (e: React.DragEvent, stage: LeadStage) => {
    e.preventDefault();
    if (!canEditLeads) return;
    if (activeDropStage !== stage) {
      setActiveDropStage(stage);
    }
  };

  const handleDragLeave = (stage: LeadStage) => {
    if (activeDropStage === stage) {
      setActiveDropStage(null);
    }
  };

  const handleDrop = async (stage: LeadStage) => {
    if (!draggedLeadId) return;
    try {
      await updateLeadStage(draggedLeadId, stage);
    } catch (err) {
      console.error('Erro ao mover lead:', err);
    } finally {
      setDraggedLeadId(null);
      setActiveDropStage(null);
    }
  };

  const [mobileSelectedStage, setMobileSelectedStage] = useState<LeadStage>('Prospecção');

  return (
    <div className="pb-6">
      {/* Seletor de Etapa Mobile (< md): permite navegar entre colunas sem precisar rolar horizontalmente */}
      <div className="md:hidden mb-3 bg-white border border-slate-200/90 rounded-2xl p-2 shadow-2xs">
        <div className="flex items-center justify-between px-1 mb-1.5">
          <span className="text-[11px] font-bold text-slate-600">
            Etapa do Funil (Toque para alternar):
          </span>
          <span className="text-[11px] font-mono tabular-nums text-emerald-700 font-semibold">
            {formatBRL(
              filteredLeads
                .filter((l) => l.estagio === mobileSelectedStage)
                .reduce((acc, curr) => acc + (Number(curr.valor_proposta) || 0), 0)
            )}
          </span>
        </div>
        <div className="flex items-center gap-1.5 overflow-x-auto pb-1">
          {LEAD_STAGES.map((stage) => {
            const stStyle = getStageConfig(stage);
            const count = filteredLeads.filter((l) => l.estagio === stage).length;
            const staleInSt = filteredLeads.filter(
              (l) => l.estagio === stage && getLeadInertia(l).isStale
            ).length;
            const isSelected = mobileSelectedStage === stage;

            return (
              <button
                key={stage}
                type="button"
                onClick={() => setMobileSelectedStage(stage)}
                className={`px-2.5 py-1.5 rounded-xl text-xs font-semibold flex items-center gap-1.5 whitespace-nowrap shrink-0 transition-all cursor-pointer border ${
                  isSelected
                    ? 'bg-slate-900 text-white border-slate-900 shadow-xs'
                    : 'bg-slate-50 text-slate-700 border-slate-200/80 hover:bg-slate-100'
                }`}
              >
                <span className={`w-2 h-2 rounded-full ${stStyle.accentBar}`} />
                <span>{stage}</span>
                <span
                  className={`text-[10px] font-mono tabular-nums px-1.5 py-0.2 rounded-md font-bold ${
                    isSelected ? 'bg-white/20 text-white' : 'bg-white text-slate-700'
                  }`}
                >
                  {count}
                </span>
                {staleInSt > 0 && (
                  <span className="inline-flex items-center text-[10px] font-mono tabular-nums font-bold text-amber-600">
                    <Clock className="w-3 h-3" />
                  </span>
                )}
              </button>
            );
          })}
        </div>
      </div>

      {/* Kanban Columns Container */}
      <div className="overflow-x-auto">
        <div className="flex flex-col md:flex-row gap-4 md:min-w-[1320px] items-stretch md:items-start">
          {LEAD_STAGES.map((stage) => {
            const stageStyle = getStageConfig(stage);
            const stageLeads = filteredLeads.filter((l) => l.estagio === stage);
            const stageTotalValue = stageLeads.reduce(
              (acc, curr) => acc + (Number(curr.valor_proposta) || 0),
              0
            );
            const stageStaleCount = stageLeads.filter((l) => getLeadInertia(l).isStale).length;
            const isDropTarget = activeDropStage === stage;
            const isHiddenOnMobile = stage !== mobileSelectedStage;

            return (
              <div
                key={stage}
                onDragOver={(e) => handleDragOver(e, stage)}
                onDragLeave={() => handleDragLeave(stage)}
                onDrop={() => handleDrop(stage)}
                className={`${
                  isHiddenOnMobile ? 'hidden md:flex' : 'flex'
                } w-full md:flex-1 md:min-w-[260px] rounded-2xl flex-col transition-all ${
                  isDropTarget
                    ? 'border-2 border-emerald-500 bg-emerald-50/50 shadow-md ring-2 ring-emerald-500/20'
                    : 'bg-slate-100/70 border border-slate-200/90'
                }`}
              >
                {/* Column Header */}
                <div className="p-3.5 border-b border-slate-200/80 flex flex-col gap-1.5 bg-white/50 rounded-t-2xl">
                  <div className="flex items-center justify-between">
                    <div className="flex items-center gap-2">
                      <span className={`w-2.5 h-2.5 rounded-full ${stageStyle.accentBar}`} />
                      <span className="text-xs font-bold text-slate-800 tracking-tight">
                        {stage}
                      </span>
                    </div>
                    <div className="flex items-center gap-1.5">
                      {stageStaleCount > 0 && (
                        <span
                          className="inline-flex items-center gap-1 text-[10.5px] font-mono tabular-nums font-bold text-amber-800 bg-amber-50 border border-amber-200 px-1.5 py-0.5 rounded-md"
                          title={`${stageStaleCount} lead(s) sem atualização há 3+ dias nesta coluna`}
                        >
                          <Clock className="w-3 h-3 text-amber-600" />
                          {stageStaleCount}
                        </span>
                      )}
                      <span className="text-xs font-mono tabular-nums font-semibold text-slate-700 bg-white border border-slate-200/80 px-2 py-0.5 rounded-md shadow-2xs">
                        {stageLeads.length}
                      </span>
                    </div>
                  </div>

                  <div className="flex items-center justify-between text-[11px] text-slate-500">
                    <span>Total na coluna:</span>
                    <span className="font-mono tabular-nums font-bold text-slate-800">
                      {formatBRL(stageTotalValue)}
                    </span>
                  </div>
                </div>

                {/* Column Content / Lead Cards */}
                <div className="p-2.5 flex flex-col gap-3 min-h-[260px] md:min-h-[420px] md:max-h-[calc(100vh-280px)] overflow-y-auto">
                  {stageLeads.map((lead) => (
                    <div
                      key={lead.id}
                      draggable
                      onDragStart={() => handleDragStart(lead.id)}
                      className="cursor-grab active:cursor-grabbing"
                    >
                      <LeadCard
                        lead={lead}
                        compact={true}
                        onEdit={onEditLead}
                        onDelete={deleteLead}
                        onDecline={onDeclineLead}
                        onRegisterFollowUp={onRegisterFollowUp}
                        onStageChange={updateLeadStage}
                        onViewDetails={onViewLeadDetails}
                      />
                    </div>
                  ))}

                  {stageLeads.length === 0 && (
                    <div className="flex-1 flex flex-col items-center justify-center p-6 text-center border border-dashed border-slate-300 rounded-xl my-2 bg-white/40">
                      <p className="text-xs text-slate-500 mb-2">
                        Nenhum lead em {stage}
                      </p>
                      {canCreateLeads && (
                        <button
                          type="button"
                          onClick={() => onAddLeadAtStage(stage)}
                          className="text-xs text-emerald-700 hover:text-emerald-800 font-semibold hover:underline flex items-center gap-1 cursor-pointer"
                        >
                          <Plus className="w-3.5 h-3.5" />
                          Adicionar aqui
                        </button>
                      )}
                    </div>
                  )}
                </div>

                {/* Column Footer: Quick add */}
                {canCreateLeads && (
                  <div className="p-2 border-t border-slate-200/60 bg-white/30 rounded-b-2xl">
                    <button
                      type="button"
                      onClick={() => onAddLeadAtStage(stage)}
                      className="w-full py-1.5 px-2 text-xs font-semibold text-slate-600 hover:text-slate-900 hover:bg-slate-200/60 rounded-xl flex items-center justify-center gap-1.5 transition-colors cursor-pointer"
                    >
                      <Plus className="w-3.5 h-3.5" />
                      <span>Novo em {stage}</span>
                    </button>
                  </div>
                )}
              </div>
            );
          })}
        </div>
      </div>
    </div>
  );
};
