import React, { useState, useMemo } from 'react';
import { Lead } from '../types';
import { useLeads } from '../context/LeadContext';
import { useAuth } from '../context/AuthContext';
import { LeadCard } from './LeadCard';
import { getLeadInertia } from '../lib/utils';
import { ArrowUpDown, Plus } from 'lucide-react';

interface LeadGridProps {
  onEditLead: (lead: Lead) => void;
  onViewLeadDetails: (lead: Lead) => void;
  onOpenNewLeadModal: () => void;
  onDeclineLead?: (lead: Lead) => void;
  onRegisterFollowUp?: (lead: Lead) => void;
}

type SortOption = 'recent' | 'inertia_desc' | 'value_desc' | 'value_asc' | 'company_asc';

export const LeadGrid: React.FC<LeadGridProps> = ({
  onEditLead,
  onViewLeadDetails,
  onOpenNewLeadModal,
  onDeclineLead,
  onRegisterFollowUp,
}) => {
  const { canCreateLeads } = useAuth();
  const {
    filteredLeads,
    searchQuery,
    stageFilter,
    inertiaFilter,
    updateLeadStage,
    deleteLead,
  } = useLeads();

  const [sortBy, setSortBy] = useState<SortOption>('recent');

  const sortedLeads = useMemo(() => {
    const list = [...filteredLeads];
    switch (sortBy) {
      case 'inertia_desc':
        return list.sort((a, b) => getLeadInertia(b).daysInactive - getLeadInertia(a).daysInactive);
      case 'value_desc':
        return list.sort((a, b) => (b.valor_proposta || 0) - (a.valor_proposta || 0));
      case 'value_asc':
        return list.sort((a, b) => (a.valor_proposta || 0) - (b.valor_proposta || 0));
      case 'company_asc':
        return list.sort((a, b) => a.nome_empresa.localeCompare(b.nome_empresa));
      case 'recent':
      default:
        return list.sort((a, b) => {
          const dateA = a.created_at ? new Date(a.created_at).getTime() : 0;
          const dateB = b.created_at ? new Date(b.created_at).getTime() : 0;
          return dateB - dateA;
        });
    }
  }, [filteredLeads, sortBy]);

  return (
    <div className="flex flex-col gap-4">
      {/* Sub-toolbar: Sort Selector & Results Count */}
      <div className="flex items-center justify-between text-xs text-slate-500 px-1">
        <span>
          Ordenado por:
        </span>
        <div className="flex items-center gap-1.5 bg-white border border-slate-200 rounded-xl px-2.5 py-1.5 text-xs text-slate-700 shadow-2xs">
          <ArrowUpDown className="w-3.5 h-3.5 text-slate-400" />
          <select
            value={sortBy}
            onChange={(e) => setSortBy(e.target.value as SortOption)}
            className="bg-transparent text-xs text-slate-800 font-medium focus:outline-none cursor-pointer"
          >
            <option value="recent">Mais recentes primeiro</option>
            <option value="inertia_desc">Maior tempo sem atualização (Inércia)</option>
            <option value="value_desc">Maior valor (R$)</option>
            <option value="value_asc">Menor valor (R$)</option>
            <option value="company_asc">Empresa (A-Z)</option>
          </select>
        </div>
      </div>

      {/* Grid of Cards */}
      {sortedLeads.length > 0 ? (
        <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-4">
          {sortedLeads.map((lead) => (
            <LeadCard
              key={lead.id}
              lead={lead}
              compact={false}
              onEdit={onEditLead}
              onDelete={deleteLead}
              onDecline={onDeclineLead}
              onRegisterFollowUp={onRegisterFollowUp}
              onStageChange={updateLeadStage}
              onViewDetails={onViewLeadDetails}
            />
          ))}
        </div>
      ) : (
        <div className="flex flex-col items-center justify-center py-16 px-4 bg-white border border-dashed border-slate-300 rounded-2xl text-center shadow-xs">
          <p className="text-base font-bold text-slate-800 mb-1">
            Nenhum lead encontrado
          </p>
          <p className="text-xs text-slate-500 max-w-sm mb-4">
            {searchQuery || stageFilter !== 'Todos' || inertiaFilter !== 'all'
              ? 'Nenhum lead corresponde aos critérios de pesquisa ou filtro de inércia atuais. Tente ajustar os filtros selecionados.'
              : 'Comece registrando o primeiro lead comercial no sistema com prestação de contas de contato e comprovantes.'}
          </p>
          {canCreateLeads && (
            <button
              type="button"
              onClick={onOpenNewLeadModal}
              className="flex items-center gap-2 px-4 py-2 text-xs font-semibold text-white bg-emerald-600 hover:bg-emerald-500 rounded-xl transition-all shadow-xs cursor-pointer hover:shadow-sm"
            >
              <Plus className="w-4 h-4 stroke-[2.5]" />
              <span>Cadastrar Primeiro Lead</span>
            </button>
          )}
        </div>
      )}
    </div>
  );
};
