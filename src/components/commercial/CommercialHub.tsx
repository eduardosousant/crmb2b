import React from 'react';
import { Lead } from '../../types';
import { CommercialSubTab } from '../../types/commercial';
import { useAuth } from '../../context/AuthContext';
import { useCommercial } from '../../context/CommercialContext';
import { AgendaPanel } from './AgendaPanel';
import { ProposalGeneratorPanel } from './ProposalGeneratorPanel';
import { BiDashboardPanel } from './BiDashboardPanel';
import { WhatsAppScriptsPanel } from './WhatsAppScriptsPanel';
import {
  BarChart3,
  CalendarClock,
  Database,
  FileText,
  MessageCircle,
  TrendingUp,
} from 'lucide-react';

interface CommercialHubProps {
  activeSubTab: CommercialSubTab;
  onChangeSubTab: (tab: CommercialSubTab) => void;
  preselectedLeadId: string | null;
  onClearPreselectedLead: () => void;
  onViewLeadDetails?: (lead: Lead) => void;
  onOpenSettingsModal?: () => void;
}

export const CommercialHub: React.FC<CommercialHubProps> = ({
  activeSubTab,
  onChangeSubTab,
  preselectedLeadId,
  onClearPreselectedLead,
  onViewLeadDetails,
  onOpenSettingsModal,
}) => {
  const { isSuperUser, isConfigured, isDemoMode } = useAuth();
  const {
    urgentTasksCount,
    proposals,
    tasksTableMissing,
    proposalsTableMissing,
  } = useCommercial();

  const showSqlBanner =
    isSuperUser &&
    isConfigured &&
    !isDemoMode &&
    (tasksTableMissing || proposalsTableMissing);

  const tabs: Array<{
    id: CommercialSubTab;
    label: string;
    icon: React.ReactNode;
    badge?: number;
  }> = [
    {
      id: 'agenda',
      label: 'Agenda & Tarefas',
      icon: <CalendarClock className="w-4 h-4 text-emerald-600" />,
      badge: urgentTasksCount > 0 ? urgentTasksCount : undefined,
    },
    {
      id: 'propostas',
      label: 'Propostas (PDF / WhatsApp)',
      icon: <FileText className="w-4 h-4 text-sky-600" />,
      badge: proposals.length > 0 ? proposals.length : undefined,
    },
    {
      id: 'bi',
      label: 'BI & Inteligência',
      icon: <BarChart3 className="w-4 h-4 text-amber-600" />,
    },
    {
      id: 'whatsapp',
      label: 'Scripts WhatsApp',
      icon: <MessageCircle className="w-4 h-4 text-emerald-600" />,
    },
  ];

  return (
    <div className="space-y-5">
      {/* Header & Sub-Navigation (hidden when printing A4 proposals) */}
      <div className="no-print flex flex-col lg:flex-row lg:items-center justify-between gap-4">
        <div className="flex items-start sm:items-center gap-3 min-w-0">
          <div className="w-10 h-10 rounded-xl bg-emerald-600 text-white flex items-center justify-center shadow-xs shrink-0">
            <TrendingUp className="w-5 h-5" />
          </div>
          <div className="min-w-0">
            <h1 className="text-lg sm:text-xl font-bold tracking-tight text-slate-900 truncate">
              Central Comercial & Conversão
            </h1>
            <p className="text-xs text-slate-500 mt-0.5">
              Agenda de retornos, geração de propostas em PDF/WhatsApp, gráficos de BI e roteiros de abordagem
            </p>
          </div>
        </div>

        <nav
          aria-label="Módulos da Central Comercial"
          className="inline-flex flex-wrap items-center gap-1 p-1 bg-slate-200/70 border border-slate-200 rounded-xl w-fit"
        >
          {tabs.map((tab) => {
            const active = activeSubTab === tab.id;
            return (
              <button
                key={tab.id}
                type="button"
                onClick={() => onChangeSubTab(tab.id)}
                className={`inline-flex items-center gap-1.5 px-3 py-1.5 text-xs font-semibold rounded-lg transition-colors cursor-pointer whitespace-nowrap ${
                  active
                    ? 'bg-white text-slate-900 shadow-2xs'
                    : 'text-slate-600 hover:text-slate-900'
                }`}
              >
                {tab.icon}
                <span>{tab.label}</span>
                {tab.badge !== undefined && (
                  <span
                    className={`ml-0.5 px-1.5 py-0.2 rounded text-[10px] font-mono tabular-nums font-bold ${
                      tab.id === 'agenda'
                        ? 'bg-rose-100 text-rose-800'
                        : 'bg-slate-100 text-slate-700'
                    }`}
                  >
                    {tab.badge}
                  </span>
                )}
              </button>
            );
          })}
        </nav>
      </div>

      {/* Super User Optional SQL Sync Banner */}
      {showSqlBanner && (
        <div className="no-print p-3.5 bg-white border border-amber-200 rounded-xl flex flex-col sm:flex-row sm:items-center justify-between gap-3 text-xs text-slate-700">
          <div>
            <strong className="text-slate-900">Sincronização opcional com Supabase:</strong> As
            tabelas <code className="font-mono text-[11px]">tarefas_comerciais</code> e{' '}
            <code className="font-mono text-[11px]">propostas_comerciais</code> ainda não foram
            criadas no banco; seus dados já estão sendo salvos localmente com segurança até o script
            SQL ser executado.
          </div>
          {onOpenSettingsModal && (
            <button
              type="button"
              onClick={onOpenSettingsModal}
              className="inline-flex items-center gap-1.5 px-3 py-1.5 text-xs font-bold text-amber-950 bg-amber-100 hover:bg-amber-200 rounded-lg transition-colors cursor-pointer whitespace-nowrap shrink-0"
            >
              <Database className="w-3.5 h-3.5" />
              <span>Ver Script SQL</span>
            </button>
          )}
        </div>
      )}

      {/* Active Sub-View */}
      {activeSubTab === 'agenda' && (
        <AgendaPanel
          preselectedLeadId={preselectedLeadId}
          onClearPreselectedLead={onClearPreselectedLead}
          onViewLeadDetails={onViewLeadDetails}
        />
      )}

      {activeSubTab === 'propostas' && (
        <ProposalGeneratorPanel
          preselectedLeadId={preselectedLeadId}
          onClearPreselectedLead={onClearPreselectedLead}
        />
      )}

      {activeSubTab === 'bi' && <BiDashboardPanel />}

      {activeSubTab === 'whatsapp' && (
        <WhatsAppScriptsPanel
          preselectedLeadId={preselectedLeadId}
          onClearPreselectedLead={onClearPreselectedLead}
        />
      )}
    </div>
  );
};
