import React, { useRef } from 'react';
import { useLeads } from '../context/LeadContext';
import { useAuth } from '../context/AuthContext';
import { LEAD_STAGES, LeadStage } from '../types';
import {
  Search,
  X,
  Kanban,
  LayoutGrid,
  Filter,
  Building2,
  Users,
  Briefcase,
  UserCheck,
  ChevronDown,
  Shield,
  Eye,
  FileText,
  Clock,
  AlertTriangle,
} from 'lucide-react';

interface DashboardToolbarProps {
  onOpenUserManagementModal?: () => void;
  onOpenMonthlyReportModal?: () => void;
}

export const DashboardToolbar: React.FC<DashboardToolbarProps> = ({
  onOpenUserManagementModal,
  onOpenMonthlyReportModal,
}) => {
  const { isSuperUser, currentRole, userProfile, allUsers } = useAuth();
  const {
    searchQuery,
    setSearchQuery,
    stageFilter,
    setStageFilter,
    inertiaFilter,
    setInertiaFilter,
    staleLeads,
    warningLeadsCount,
    criticalLeadsCount,
    viewMode,
    setViewMode,
    leads,
    filteredLeads,
    selectedEmpresa,
    setSelectedEmpresa,
    availableEmpresas,
    selectedSalesRep,
    setSelectedSalesRep,
    availableSalesReps,
  } = useLeads();

  const searchInputRef = useRef<HTMLInputElement>(null);

  const handleClear = () => {
    setSearchQuery('');
    searchInputRef.current?.focus();
  };

  const pendingUsersCount = allUsers.filter((u) => u.ativo === false).length;

  return (
    <div className="bg-white border border-slate-200/90 rounded-2xl p-3 sm:p-4 mb-5 sm:mb-6 shadow-xs flex flex-col gap-3">
      {/* Scope / Pipeline Context Bar: Gestor, Vendedor e Super Usuário */}
      <div className="flex flex-col sm:flex-row sm:flex-wrap items-stretch sm:items-center justify-between gap-2 pb-2.5 border-b border-slate-100 text-xs">
        {/* Identificação de Empresa & Carteira */}
        <div className="flex flex-col sm:flex-row sm:flex-wrap items-stretch sm:items-center gap-2 min-w-0">
          {/* Se for Super Usuário: pode alternar empresa */}
          {isSuperUser ? (
            <div className="flex items-center gap-1.5 bg-purple-50 border border-purple-200/80 rounded-xl px-2.5 py-1.5 text-purple-900 shadow-2xs min-w-0">
              <Building2 className="w-3.5 h-3.5 text-purple-700 shrink-0" />
              <span className="font-bold text-[11px] text-purple-700 shrink-0">Empresa:</span>
              <select
                value={selectedEmpresa}
                onChange={(e) => setSelectedEmpresa(e.target.value)}
                className="bg-transparent text-xs font-bold text-purple-900 focus:outline-none cursor-pointer min-w-0 flex-1 truncate"
                title="Filtrar dados por empresa (visão Super Usuário)"
              >
                <option value="todas">Todas as Empresas (Global)</option>
                {availableEmpresas.map((emp) => (
                  <option key={emp} value={emp}>
                    {emp}
                  </option>
                ))}
              </select>
            </div>
          ) : (
            /* Se for Gestor ou Vendedor: exibe apenas a SUA empresa (Sigilo comercial mantido) */
            <div className="flex items-center gap-1.5 bg-slate-100 border border-slate-200 rounded-xl px-2.5 py-1.5 text-slate-800 shadow-2xs min-w-0">
              <Building2 className="w-3.5 h-3.5 text-slate-500 shrink-0" />
              <span className="text-[11px] text-slate-500 font-medium shrink-0">Empresa:</span>
              <span className="font-bold text-slate-900 truncate">
                {userProfile?.empresa_nome || 'Grupo Comercial Alpha'}
              </span>
            </div>
          )}

          {/* Seletor de Funil / Carteira de Vendedor */}
          {isSuperUser || currentRole === 'gestor' ? (
            /* Gestor Comercial ou Super Usuário: pode ver Funil Geral ou filtrar por Vendedor */
            <div className="flex items-center gap-1.5 bg-emerald-50 border border-emerald-200/80 rounded-xl px-2.5 py-1.5 text-emerald-900 shadow-2xs min-w-0">
              <Users className="w-3.5 h-3.5 text-emerald-700 shrink-0" />
              <span className="font-bold text-[11px] text-emerald-700 shrink-0">Funil:</span>
              <select
                value={selectedSalesRep}
                onChange={(e) => setSelectedSalesRep(e.target.value)}
                className="bg-transparent text-xs font-bold text-emerald-900 focus:outline-none cursor-pointer min-w-0 flex-1 truncate"
                title="Filtrar funil geral da empresa ou de um vendedor específico"
              >
                <option value="todos">Funil Geral (Todos Vendedores)</option>
                {availableSalesReps.map((rep) => (
                  <option key={rep.id} value={rep.id}>
                    Vendedor: {rep.nome || rep.email}
                  </option>
                ))}
              </select>
            </div>
          ) : currentRole === 'vendedor' ? (
            /* Vendedor: exibe claramente que está em sua Carteira e Funil Individual */
            <div className="flex items-center gap-1.5 bg-emerald-50 border border-emerald-200 rounded-xl px-2.5 py-1.5 text-emerald-900 shadow-2xs min-w-0">
              <UserCheck className="w-3.5 h-3.5 text-emerald-700 shrink-0" />
              <span className="text-[11px] text-emerald-700 font-medium shrink-0">Carteira:</span>
              <span className="font-bold text-emerald-950 truncate">
                {userProfile?.nome || 'Minhas Oportunidades'}
              </span>
            </div>
          ) : null}
        </div>

        <div className="flex flex-wrap items-center gap-2">
          {/* Botão de Prestação de Contas / Relatório Mensal */}
          {onOpenMonthlyReportModal && (
            <button
              type="button"
              onClick={onOpenMonthlyReportModal}
              className="flex-1 sm:flex-initial flex items-center justify-center gap-1.5 px-3 py-1.5 text-xs font-bold text-emerald-800 bg-emerald-50 hover:bg-emerald-100 border border-emerald-300 rounded-xl transition-all shadow-2xs cursor-pointer whitespace-nowrap"
              title="Apresentar relatório mensal consolidado das vendas e prospecções ao gestor comercial"
            >
              <FileText className="w-3.5 h-3.5 text-emerald-700 shrink-0" />
              <span>{currentRole === 'vendedor' ? 'Apresentar Relatório Mensal' : 'Relatório Mensal'}</span>
            </button>
          )}

          {/* Alerta de Liberação Pendente para Super Usuário */}
          {isSuperUser && pendingUsersCount > 0 && onOpenUserManagementModal && (
            <button
              type="button"
              onClick={onOpenUserManagementModal}
              className="flex-1 sm:flex-initial flex items-center justify-center gap-1.5 px-2.5 py-1.5 text-xs font-bold text-amber-900 bg-amber-100 hover:bg-amber-200 border border-amber-300 rounded-xl transition-colors cursor-pointer whitespace-nowrap"
              title="Existem usuários aguardando aprovação e vinculação de empresa"
            >
              <AlertTriangle className="w-3.5 h-3.5 text-amber-700 shrink-0" />
              <span>{pendingUsersCount} aguardando liberação</span>
            </button>
          )}
        </div>
      </div>

      {/* Top Row: Search Input & View Switcher */}
      <div className="flex flex-col sm:flex-row items-stretch sm:items-center justify-between gap-2.5 sm:gap-3">
        {/* Real-time Search Input */}
        <div className="relative flex-1">
          <div className="absolute inset-y-0 left-0 pl-3.5 flex items-center pointer-events-none text-slate-400">
            <Search className="w-4 h-4 text-emerald-600" />
          </div>
          <input
            ref={searchInputRef}
            type="text"
            value={searchQuery}
            onChange={(e) => setSearchQuery(e.target.value)}
            placeholder="Filtrar por empresa, contato, vendedor, motivo..."
            className="w-full bg-slate-50 border border-slate-200 text-slate-900 placeholder-slate-400 rounded-xl pl-10 pr-24 py-2 sm:py-2.5 text-xs font-medium focus:outline-none focus:ring-2 focus:ring-emerald-500/20 focus:border-emerald-500 focus:bg-white transition-all shadow-2xs"
          />

          {/* Quick Clear & Active Result Badge inside Search Input */}
          <div className="absolute inset-y-0 right-0 pr-2.5 flex items-center gap-1.5">
            {searchQuery ? (
              <>
                <span className="text-[11px] font-mono tabular-nums font-bold text-emerald-800 bg-emerald-100/80 px-2 py-0.5 rounded-md">
                  {filteredLeads.length}
                </span>
                <button
                  type="button"
                  onClick={handleClear}
                  className="p-1 text-slate-400 hover:text-slate-700 rounded-md hover:bg-slate-200/80 transition-colors cursor-pointer"
                  title="Limpar pesquisa"
                >
                  <X className="w-3.5 h-3.5" />
                </button>
              </>
            ) : (
              <span className="text-[10.5px] text-slate-400 hidden lg:inline pr-1">
                {leads.length} leads no funil ativo
              </span>
            )}
          </div>
        </div>

        {/* View Switcher (Kanban / Cards) & Super User Access to Users */}
        <div className="flex items-center justify-between sm:justify-end gap-2 shrink-0">
          <div className="flex items-center gap-1 p-1 bg-slate-100 rounded-xl border border-slate-200/70 flex-1 sm:flex-initial">
            <button
              type="button"
              onClick={() => setViewMode('kanban')}
              className={`flex-1 sm:flex-initial flex items-center justify-center gap-1.5 px-3 py-1.5 text-xs font-semibold rounded-lg transition-all cursor-pointer whitespace-nowrap ${
                viewMode === 'kanban'
                  ? 'bg-white text-slate-900 shadow-xs'
                  : 'text-slate-600 hover:text-slate-900'
              }`}
              title="Visualização em Colunas Kanban"
            >
              <Kanban className="w-3.5 h-3.5" />
              <span>Kanban</span>
            </button>

            <button
              type="button"
              onClick={() => setViewMode('grid')}
              className={`flex-1 sm:flex-initial flex items-center justify-center gap-1.5 px-3 py-1.5 text-xs font-semibold rounded-lg transition-all cursor-pointer whitespace-nowrap ${
                viewMode === 'grid'
                  ? 'bg-white text-slate-900 shadow-xs'
                  : 'text-slate-600 hover:text-slate-900'
              }`}
              title="Visualização em Grade de Cards"
            >
              <LayoutGrid className="w-3.5 h-3.5" />
              <span>Cards</span>
            </button>
          </div>

          {/* Atalho direto para Super Usuário acessar Lista de Usuários para Editar / Liberar */}
          {isSuperUser && onOpenUserManagementModal && (
            <button
              type="button"
              onClick={onOpenUserManagementModal}
              className="flex items-center gap-1.5 px-3 py-2 text-xs font-bold text-purple-900 bg-purple-50 hover:bg-purple-100 border border-purple-300 rounded-xl transition-all cursor-pointer shadow-2xs whitespace-nowrap"
              title="Gerenciar usuários, liberar acessos e vincular empresas"
            >
              <Users className="w-3.5 h-3.5 text-purple-700" />
              <span className="hidden md:inline">Usuários & Liberações</span>
              <span className="inline md:hidden">Usuários</span>
              {pendingUsersCount > 0 ? (
                <span className="bg-amber-500 text-white px-1.5 py-0.2 rounded-full text-[10px] font-mono tabular-nums font-bold">
                  {pendingUsersCount}
                </span>
              ) : (
                <span className="bg-purple-200 text-purple-900 px-1.5 py-0.2 rounded-full text-[10px] font-mono tabular-nums font-bold">
                  {allUsers.length}
                </span>
              )}
            </button>
          )}
        </div>
      </div>

      {/* Bottom Row: Stage Filter Tabs, Inertia Quick Filter & Stats Counter */}
      <div className="flex flex-col gap-2.5 pt-2 border-t border-slate-100 text-xs">
        <div className="flex flex-col xl:flex-row items-stretch xl:items-center justify-between gap-2.5">
          {/* Stage Filter Buttons - Horizontally scrollable on mobile */}
          <div className="flex items-center gap-1.5 overflow-x-auto pb-1 sm:pb-0 sm:flex-wrap">
            <span className="text-[11px] font-medium text-slate-400 mr-1 flex items-center gap-1 shrink-0">
              <Filter className="w-3 h-3" />
              Estágio:
            </span>

            <button
              type="button"
              onClick={() => setStageFilter('Todos')}
              className={`px-2.5 py-1 text-xs rounded-lg font-semibold transition-colors cursor-pointer whitespace-nowrap shrink-0 ${
                stageFilter === 'Todos'
                  ? 'bg-emerald-600 text-white shadow-xs'
                  : 'bg-slate-100 text-slate-600 hover:bg-slate-200/80 hover:text-slate-900'
              }`}
            >
              Todos ({leads.length})
            </button>

            {LEAD_STAGES.map((stage) => {
              const countInStage = leads.filter((l) => l.estagio === stage).length;
              const isSelected = stageFilter === stage;
              return (
                <button
                  key={stage}
                  type="button"
                  onClick={() => setStageFilter(stage)}
                  className={`px-2.5 py-1 text-xs rounded-lg font-semibold transition-colors cursor-pointer flex items-center gap-1.5 whitespace-nowrap shrink-0 ${
                    isSelected
                      ? 'bg-emerald-600 text-white shadow-xs'
                      : 'bg-slate-100 text-slate-600 hover:bg-slate-200/80 hover:text-slate-900'
                  }`}
                >
                  <span>{stage}</span>
                  <span
                    className={`text-[10px] font-mono tabular-nums px-1 rounded ${
                      isSelected ? 'bg-emerald-700 text-white' : 'bg-slate-200/70 text-slate-600'
                    }`}
                  >
                    {countInStage}
                  </span>
                </button>
              );
            })}
          </div>

          {/* Filtro Rápido de Inércia de Leads - Horizontally scrollable on mobile */}
          <div className="flex items-center gap-1.5 overflow-x-auto pb-1 sm:pb-0 sm:flex-wrap">
            <span className="text-[11px] font-medium text-slate-400 mr-1 flex items-center gap-1 whitespace-nowrap shrink-0">
              <Clock className="w-3 h-3" />
              Inércia:
            </span>

            <button
              type="button"
              onClick={() => setInertiaFilter('all')}
              className={`px-2.5 py-1 text-xs rounded-lg font-semibold transition-colors cursor-pointer whitespace-nowrap shrink-0 ${
                inertiaFilter === 'all'
                  ? 'bg-slate-900 text-white shadow-xs'
                  : 'bg-slate-100 text-slate-600 hover:bg-slate-200/80 hover:text-slate-900'
              }`}
            >
              Todos
            </button>

            <button
              type="button"
              onClick={() => setInertiaFilter(inertiaFilter === 'stale' ? 'all' : 'stale')}
              className={`px-2.5 py-1 text-xs rounded-lg font-semibold transition-colors cursor-pointer flex items-center gap-1.5 whitespace-nowrap shrink-0 ${
                inertiaFilter === 'stale'
                  ? 'bg-amber-600 text-white shadow-xs'
                  : 'bg-amber-50 text-amber-900 border border-amber-200/80 hover:bg-amber-100'
              }`}
              title="Exibir apenas leads ativos sem atualização há 3 dias ou mais"
            >
              <Clock className="w-3 h-3 shrink-0" />
              <span>Parados 3d+</span>
              <span
                className={`text-[10px] font-mono tabular-nums px-1 rounded font-bold ${
                  inertiaFilter === 'stale'
                    ? 'bg-amber-700 text-white'
                    : 'bg-amber-200/70 text-amber-950'
                }`}
              >
                {staleLeads.length}
              </span>
            </button>

            <button
              type="button"
              onClick={() => setInertiaFilter(inertiaFilter === 'critical' ? 'all' : 'critical')}
              className={`px-2.5 py-1 text-xs rounded-lg font-semibold transition-colors cursor-pointer flex items-center gap-1.5 whitespace-nowrap shrink-0 ${
                inertiaFilter === 'critical'
                  ? 'bg-rose-600 text-white shadow-xs'
                  : 'bg-rose-50 text-rose-800 border border-rose-200/80 hover:bg-rose-100'
              }`}
              title="Exibir apenas leads em inércia crítica (7 ou mais dias sem movimentação)"
            >
              <AlertTriangle className="w-3 h-3 shrink-0" />
              <span>Críticos 7d+</span>
              <span
                className={`text-[10px] font-mono tabular-nums px-1 rounded font-bold ${
                  inertiaFilter === 'critical'
                    ? 'bg-rose-700 text-white'
                    : 'bg-rose-200/70 text-rose-900'
                }`}
              >
                {criticalLeadsCount}
              </span>
            </button>

            <button
              type="button"
              onClick={() => setInertiaFilter(inertiaFilter === 'warning' ? 'all' : 'warning')}
              className={`px-2.5 py-1 text-xs rounded-lg font-semibold transition-colors cursor-pointer flex items-center gap-1.5 whitespace-nowrap shrink-0 ${
                inertiaFilter === 'warning'
                  ? 'bg-amber-500 text-white shadow-xs'
                  : 'bg-slate-100 text-slate-700 hover:bg-slate-200/80'
              }`}
              title="Exibir leads em atenção (entre 3 e 6 dias sem movimentação)"
            >
              <span>Atenção 3-6d</span>
              <span
                className={`text-[10px] font-mono tabular-nums px-1 rounded font-bold ${
                  inertiaFilter === 'warning'
                    ? 'bg-amber-600 text-white'
                    : 'bg-slate-200 text-slate-700'
                }`}
              >
                {warningLeadsCount}
              </span>
            </button>
          </div>
        </div>

        {/* Counter feedback */}
        <div className="text-[11px] text-slate-500 flex flex-wrap items-center justify-between gap-2 pt-1">
          <span>
            Exibindo <strong className="font-mono tabular-nums">{filteredLeads.length}</strong> de{' '}
            <strong className="font-mono tabular-nums">{leads.length}</strong> leads no funil
            {inertiaFilter !== 'all' && (
              <span className="ml-1.5 text-amber-800 font-semibold">
                · Filtro de inércia ativo
              </span>
            )}
          </span>
          {(searchQuery || stageFilter !== 'Todos' || inertiaFilter !== 'all') && (
            <button
              type="button"
              onClick={() => {
                handleClear();
                setStageFilter('Todos');
                setInertiaFilter('all');
              }}
              className="text-emerald-700 hover:text-emerald-800 font-semibold underline cursor-pointer"
            >
              Limpar filtros ativos
            </button>
          )}
        </div>
      </div>
    </div>
  );
};
