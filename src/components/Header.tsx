import React, { useState } from 'react';
import { useAuth } from '../context/AuthContext';
import { useLeads } from '../context/LeadContext';
import { Lead, USER_ROLES } from '../types';
import { formatBRL, getLeadInertia, getWhatsAppLink } from '../lib/utils';
import {
  Plus,
  LogOut,
  Settings,
  Database,
  Building2,
  RefreshCw,
  Search,
  X,
  Users,
  Shield,
  ShieldCheck,
  FileText,
  Bell,
  Clock,
  AlertTriangle,
  MessageSquarePlus,
  ExternalLink,
  CheckCircle2,
  Filter,
  Droplets,
  Briefcase,
  TrendingUp,
} from 'lucide-react';
import { useCommercial } from '../context/CommercialContext';

export type AppSection = 'crm' | 'outorgas' | 'central';

interface HeaderProps {
  activeSection: AppSection;
  onChangeSection: (section: AppSection) => void;
  onOpenNewLeadModal: () => void;
  onOpenSettingsModal: () => void;
  onOpenUserManagementModal: () => void;
  onOpenMonthlyReportModal: () => void;
  onViewLeadDetails?: (lead: Lead) => void;
  onOpenFollowUpModal?: (lead: Lead) => void;
}

export const Header: React.FC<HeaderProps> = ({
  activeSection,
  onChangeSection,
  onOpenNewLeadModal,
  onOpenSettingsModal,
  onOpenUserManagementModal,
  onOpenMonthlyReportModal,
  onViewLeadDetails,
  onOpenFollowUpModal,
}) => {
  const {
    user,
    userProfile,
    currentRole,
    isSuperUser,
    canCreateLeads,
    canEditLeads,
    signOut,
    isDemoMode,
    isConfigured,
    allUsers,
  } = useAuth();
  const {
    refreshLeads,
    isLoading,
    tableMissing,
    searchQuery,
    setSearchQuery,
    filteredLeads,
    leads,
    staleLeads,
    warningLeadsCount,
    criticalLeadsCount,
    setInertiaFilter,
  } = useLeads();
  const { urgentTasksCount } = useCommercial();

  const [isNotificationsOpen, setIsNotificationsOpen] = useState(false);
  const [notifTab, setNotifTab] = useState<'all' | 'critical' | 'warning'>('all');

  const roleConfig = USER_ROLES[currentRole] || USER_ROLES.vendedor;

  const displayedStaleLeads = staleLeads.filter((lead) => {
    if (notifTab === 'all') return true;
    const inertia = getLeadInertia(lead);
    return inertia.level === notifTab;
  });

  const totalStaleCount = staleLeads.length;

  return (
    <header className="sticky top-0 z-30 border-b border-slate-200/90 bg-white/95 backdrop-blur-md shadow-2xs">
      <div className="w-full px-3 sm:px-5 lg:px-6">
        <div className="flex items-center justify-between h-14 sm:h-16 gap-2 sm:gap-4">
          
          {/* Zone 1: Brand Wordmark, Role Badge & Module Switcher */}
          <div className="flex items-center gap-2 sm:gap-3 min-w-0 shrink-0">
            <div className="flex items-center justify-center w-8 h-8 sm:w-9 sm:h-9 rounded-xl bg-emerald-600 text-white shadow-xs shrink-0">
              <Building2 className="w-4 h-4 sm:w-5 sm:h-5 text-white" />
            </div>
            <div className="min-w-0">
              <span className="text-sm sm:text-base font-bold tracking-tight text-slate-900 flex items-center gap-1.5 whitespace-nowrap">
                Nexus B2B
                <span className="text-xs font-normal text-slate-500 hidden xl:inline">
                  · Painel Comercial
                </span>
              </span>
              <div className="flex items-center gap-1.5">
                <button
                  type="button"
                  onClick={onOpenUserManagementModal}
                  className={`text-[10px] font-semibold px-1.5 py-0.2 border rounded-md inline-flex items-center gap-1 cursor-pointer transition-all hover:opacity-90 whitespace-nowrap ${roleConfig.badgeClass}`}
                  title={isSuperUser ? 'Super Usuário: Clique para gerenciar tipos de usuários' : `Seu papel atual: ${roleConfig.label}`}
                >
                  {isSuperUser ? (
                    <ShieldCheck className="w-3 h-3 text-purple-700" />
                  ) : (
                    <Shield className="w-2.5 h-2.5 opacity-70" />
                  )}
                  <span>{roleConfig.label.split(' ')[0]}</span>
                  {isSuperUser && (
                    <span className="text-[9px] underline ml-0.5 hidden xs:inline">Gerenciar</span>
                  )}
                </button>
              </div>
            </div>

            {/* Navigation Switcher (Desktop / Tablet) */}
            <nav
              aria-label="Seções do sistema"
              className="hidden md:inline-flex items-center p-0.5 ml-1 bg-slate-100 border border-slate-200/80 rounded-xl shrink-0"
            >
              <button
                type="button"
                onClick={() => onChangeSection('crm')}
                className={`inline-flex items-center gap-1.5 px-2.5 py-1.5 text-xs font-semibold rounded-lg transition-colors cursor-pointer whitespace-nowrap ${
                  activeSection === 'crm'
                    ? 'bg-white text-slate-900 shadow-2xs'
                    : 'text-slate-600 hover:text-slate-900'
                }`}
              >
                <Briefcase className="w-3.5 h-3.5 text-emerald-600" />
                <span>Funil CRM</span>
              </button>
              <button
                type="button"
                onClick={() => onChangeSection('outorgas')}
                className={`inline-flex items-center gap-1.5 px-2.5 py-1.5 text-xs font-semibold rounded-lg transition-colors cursor-pointer whitespace-nowrap ${
                  activeSection === 'outorgas'
                    ? 'bg-white text-slate-900 shadow-2xs'
                    : 'text-slate-600 hover:text-slate-900'
                }`}
              >
                <Droplets className="w-3.5 h-3.5 text-sky-600" />
                <span>Outorgas (Poços)</span>
              </button>
              <button
                type="button"
                onClick={() => onChangeSection('central')}
                className={`inline-flex items-center gap-1.5 px-2.5 py-1.5 text-xs font-semibold rounded-lg transition-colors cursor-pointer whitespace-nowrap ${
                  activeSection === 'central'
                    ? 'bg-white text-slate-900 shadow-2xs'
                    : 'text-slate-600 hover:text-slate-900'
                }`}
              >
                <TrendingUp className="w-3.5 h-3.5 text-emerald-600" />
                <span>Central Comercial</span>
                {urgentTasksCount > 0 && (
                  <span className="px-1.5 py-0.2 rounded text-[10px] font-mono tabular-nums font-bold bg-rose-100 text-rose-800">
                    {urgentTasksCount}
                  </span>
                )}
              </button>
            </nav>
          </div>

          {/* Zone 2: Header Search Bar (Visible on desktop only when on CRM section) */}
          {activeSection === 'crm' ? (
            <div className="flex items-center gap-3 flex-1 max-w-md mx-2 hidden lg:flex">
              <div className="relative w-full">
                <Search className="w-4 h-4 text-slate-400 absolute left-3 top-1/2 -translate-y-1/2" />
                <input
                  type="text"
                  value={searchQuery}
                  onChange={(e) => setSearchQuery(e.target.value)}
                  placeholder="Buscar por empresa ou contato em tempo real..."
                  className="w-full bg-slate-50 hover:bg-slate-100/80 focus:bg-white border border-slate-200 rounded-xl pl-9 pr-24 py-2 text-xs text-slate-900 placeholder-slate-400 focus:outline-none focus:ring-2 focus:ring-emerald-500/20 focus:border-emerald-500 transition-all shadow-2xs"
                />
                <div className="absolute right-2.5 top-1/2 -translate-y-1/2 flex items-center gap-1.5">
                  {searchQuery && (
                    <>
                      <span className="text-[10.5px] font-mono tabular-nums text-emerald-800 bg-emerald-100/70 px-1.5 py-0.5 rounded font-semibold">
                        {filteredLeads.length} de {leads.length}
                      </span>
                      <button
                        type="button"
                        onClick={() => setSearchQuery('')}
                        className="text-slate-400 hover:text-slate-700 p-0.5 rounded cursor-pointer"
                        title="Limpar pesquisa"
                      >
                        <X className="w-3.5 h-3.5" />
                      </button>
                    </>
                  )}
                </div>
              </div>
            </div>
          ) : (
            <div className="flex-1" />
          )}

          {/* Zone 3: Actions, Inertia Bell & Settings */}
          <div className="flex items-center gap-1 sm:gap-2 shrink-0">
            {/* Sino de Notificações de Inércia de Leads */}
            <div className="relative">
              <button
                type="button"
                onClick={() => setIsNotificationsOpen(!isNotificationsOpen)}
                className={`relative flex items-center gap-1 sm:gap-1.5 px-2 sm:px-2.5 py-1.5 text-xs font-semibold rounded-xl border transition-all cursor-pointer whitespace-nowrap ${
                  criticalLeadsCount > 0
                    ? 'bg-rose-50 hover:bg-rose-100 border-rose-200 text-rose-800'
                    : warningLeadsCount > 0
                    ? 'bg-amber-50 hover:bg-amber-100 border-amber-200 text-amber-800'
                    : 'bg-white hover:bg-slate-50 border-slate-200 text-slate-600'
                }`}
                title="Notificações de Inércia de Leads (Oportunidades sem movimentação recente)"
              >
                <Bell
                  className={`w-4 h-4 ${
                    criticalLeadsCount > 0
                      ? 'text-rose-600'
                      : warningLeadsCount > 0
                      ? 'text-amber-600'
                      : 'text-slate-500'
                  }`}
                />
                <span className="hidden lg:inline">Inércia</span>
                {totalStaleCount > 0 ? (
                  <span
                    className={`px-1.5 py-0.2 rounded-md text-[10px] font-mono tabular-nums font-bold ${
                      criticalLeadsCount > 0
                        ? 'bg-rose-600 text-white'
                        : 'bg-amber-500 text-white'
                    }`}
                  >
                    {totalStaleCount}
                  </span>
                ) : (
                  <span className="px-1.5 py-0.2 rounded-md text-[10px] font-mono tabular-nums font-semibold bg-slate-100 text-slate-500">
                    0
                  </span>
                )}
              </button>

              {/* Painel Suspenso de Alertas de Inércia (Responsivo para Mobile e Desktop) */}
              {isNotificationsOpen && (
                <>
                  <div
                    className="fixed inset-0 z-40 bg-slate-900/20 sm:bg-transparent"
                    onClick={() => setIsNotificationsOpen(false)}
                  />
                  <div className="fixed inset-x-3 top-16 sm:absolute sm:inset-x-auto sm:right-0 sm:top-full sm:mt-2 sm:w-[420px] bg-white border border-slate-200 rounded-2xl shadow-2xl z-50 overflow-hidden flex flex-col max-h-[80vh]">
                    {/* Cabeçalho do Painel */}
                    <div className="p-3.5 sm:p-4 border-b border-slate-100 bg-slate-50/80 flex items-start justify-between gap-2">
                      <div>
                        <h3 className="text-xs font-bold text-slate-900 flex items-center gap-1.5">
                          <Bell className="w-3.5 h-3.5 text-emerald-600 shrink-0" />
                          <span>Monitoramento de Inércia de Leads</span>
                        </h3>
                        <p className="text-[11px] text-slate-500 mt-0.5">
                          {currentRole === 'vendedor'
                            ? 'Oportunidades paradas na sua carteira pessoal'
                            : 'Supervisão de oportunidades paradas na equipe'}
                        </p>
                      </div>
                      <button
                        type="button"
                        onClick={() => setIsNotificationsOpen(false)}
                        className="p-1 text-slate-400 hover:text-slate-700 rounded-lg hover:bg-slate-200/60 cursor-pointer"
                      >
                        <X className="w-4 h-4" />
                      </button>
                    </div>

                    {/* Abas de Severidade */}
                    <div className="px-3 sm:px-4 py-2 bg-white border-b border-slate-100 flex items-center gap-1 overflow-x-auto">
                      <button
                        type="button"
                        onClick={() => setNotifTab('all')}
                        className={`flex-1 py-1.5 px-2 text-[11px] font-semibold rounded-lg transition-colors cursor-pointer whitespace-nowrap ${
                          notifTab === 'all'
                            ? 'bg-slate-900 text-white'
                            : 'text-slate-600 hover:bg-slate-100'
                        }`}
                      >
                        Todos ({totalStaleCount})
                      </button>
                      <button
                        type="button"
                        onClick={() => setNotifTab('critical')}
                        className={`flex-1 py-1.5 px-2 text-[11px] font-semibold rounded-lg transition-colors cursor-pointer whitespace-nowrap ${
                          notifTab === 'critical'
                            ? 'bg-rose-600 text-white'
                            : 'text-rose-700 hover:bg-rose-50'
                        }`}
                      >
                        Críticos 7d+ ({criticalLeadsCount})
                      </button>
                      <button
                        type="button"
                        onClick={() => setNotifTab('warning')}
                        className={`flex-1 py-1.5 px-2 text-[11px] font-semibold rounded-lg transition-colors cursor-pointer whitespace-nowrap ${
                          notifTab === 'warning'
                            ? 'bg-amber-500 text-white'
                            : 'text-amber-800 hover:bg-amber-50'
                        }`}
                      >
                        Atenção 3-6d ({warningLeadsCount})
                      </button>
                    </div>

                    {/* Lista de Leads em Inércia */}
                    <div className="overflow-y-auto divide-y divide-slate-100 max-h-[55vh] sm:max-h-[380px]">
                      {displayedStaleLeads.length > 0 ? (
                        displayedStaleLeads.map((lead) => {
                          const inertia = getLeadInertia(lead);
                          const isCrit = inertia.level === 'critical';
                          const waLink = getWhatsAppLink(lead.telefone, lead.nome_empresa);

                          return (
                            <div
                              key={lead.id}
                              className="p-3.5 hover:bg-slate-50/90 transition-colors flex flex-col gap-2"
                            >
                              <div className="flex items-start justify-between gap-2">
                                <div className="min-w-0">
                                  <div className="flex items-center gap-1.5">
                                    {isCrit ? (
                                      <AlertTriangle className="w-3.5 h-3.5 text-rose-600 shrink-0" />
                                    ) : (
                                      <Clock className="w-3.5 h-3.5 text-amber-600 shrink-0" />
                                    )}
                                    <span className="text-xs font-bold text-slate-900 truncate">
                                      {lead.nome_empresa}
                                    </span>
                                  </div>
                                  <div className="text-[11px] text-slate-500 mt-0.5 flex items-center gap-1.5 flex-wrap">
                                    <span>{lead.contato_nome}</span>
                                    <span aria-hidden="true">·</span>
                                    <span className="font-medium text-slate-700">{lead.estagio}</span>
                                    {lead.vendedor_nome && (
                                      <>
                                        <span aria-hidden="true">·</span>
                                        <span className="text-emerald-700 font-medium">
                                          {lead.vendedor_nome}
                                        </span>
                                      </>
                                    )}
                                  </div>
                                </div>

                                <div className="text-right shrink-0">
                                  <span
                                    className={`inline-block text-[10.5px] font-mono tabular-nums font-bold px-2 py-0.5 rounded-md border ${
                                      isCrit
                                        ? 'bg-rose-50 text-rose-700 border-rose-200'
                                        : 'bg-amber-50 text-amber-800 border-amber-200'
                                    }`}
                                  >
                                    {inertia.daysInactive}d parado
                                  </span>
                                  <span className="block text-[11px] font-mono tabular-nums font-semibold text-slate-700 mt-0.5">
                                    {formatBRL(lead.valor_proposta)}
                                  </span>
                                </div>
                              </div>

                              {/* Botões de Ação Imediata */}
                              <div className="flex flex-wrap items-center justify-end gap-1.5 sm:gap-2 pt-1">
                                {waLink && (
                                  <a
                                    href={waLink}
                                    target="_blank"
                                    rel="noopener noreferrer"
                                    className="inline-flex items-center gap-1 px-2.5 py-1 text-[11px] font-semibold text-emerald-700 bg-emerald-50 hover:bg-emerald-100 rounded-lg transition-colors whitespace-nowrap"
                                  >
                                    <span>WhatsApp</span>
                                    <ExternalLink className="w-2.5 h-2.5" />
                                  </a>
                                )}

                                {canEditLeads && onOpenFollowUpModal && (
                                  <button
                                    type="button"
                                    onClick={() => {
                                      setIsNotificationsOpen(false);
                                      onOpenFollowUpModal(lead);
                                    }}
                                    className="inline-flex items-center gap-1 px-2.5 py-1 text-[11px] font-semibold text-white bg-emerald-600 hover:bg-emerald-500 rounded-lg transition-colors cursor-pointer whitespace-nowrap"
                                  >
                                    <MessageSquarePlus className="w-3 h-3" />
                                    <span>Follow-up</span>
                                  </button>
                                )}

                                {onViewLeadDetails && (
                                  <button
                                    type="button"
                                    onClick={() => {
                                      setIsNotificationsOpen(false);
                                      onViewLeadDetails(lead);
                                    }}
                                    className="inline-flex items-center gap-1 px-2.5 py-1 text-[11px] font-semibold text-slate-600 hover:text-slate-900 bg-slate-100 hover:bg-slate-200/80 rounded-lg transition-colors cursor-pointer whitespace-nowrap"
                                  >
                                    <span>Detalhes</span>
                                  </button>
                                )}
                              </div>
                            </div>
                          );
                        })
                      ) : (
                        <div className="p-8 text-center flex flex-col items-center gap-2">
                          <CheckCircle2 className="w-7 h-7 text-emerald-500" />
                          <p className="text-xs font-bold text-slate-800">
                            Nenhuma oportunidade em inércia!
                          </p>
                          <p className="text-[11px] text-slate-500 max-w-xs">
                            Todos os leads ativos desta categoria tiveram acompanhamento registrado nos últimos 3 dias.
                          </p>
                        </div>
                      )}
                    </div>

                    {/* Rodapé do Painel: Atalho para Filtrar no Funil */}
                    {totalStaleCount > 0 && (
                      <div className="p-3 bg-slate-50 border-t border-slate-200/80 flex flex-wrap items-center justify-between gap-2">
                        <span className="text-[10.5px] sm:text-[11px] text-slate-500">
                          Atenção ≥ 3d · Crítico ≥ 7d
                        </span>
                        <button
                          type="button"
                          onClick={() => {
                            onChangeSection('crm');
                            setInertiaFilter(notifTab === 'all' ? 'stale' : notifTab);
                            setIsNotificationsOpen(false);
                          }}
                          className="inline-flex items-center gap-1.5 px-3 py-1.5 text-[11px] font-bold text-emerald-800 bg-emerald-100/80 hover:bg-emerald-200/80 rounded-lg transition-colors cursor-pointer whitespace-nowrap"
                        >
                          <Filter className="w-3 h-3" />
                          <span>Filtrar parados no funil</span>
                        </button>
                      </div>
                    )}
                  </div>
                </>
              )}
            </div>

            {/* Botão de Gestão de Usuários */}
            <button
              type="button"
              onClick={onOpenUserManagementModal}
              className={`flex items-center gap-1 sm:gap-1.5 px-2 sm:px-3 py-1.5 text-xs font-semibold rounded-xl border transition-all cursor-pointer whitespace-nowrap ${
                isSuperUser
                  ? 'bg-purple-50 hover:bg-purple-100 border-purple-300 text-purple-900 shadow-2xs ring-1 ring-purple-300/50'
                  : 'bg-white hover:bg-slate-50 border-slate-200 text-slate-700'
              }`}
              title={isSuperUser ? "Acessar lista de usuários para editar permissões e dados" : "Ver equipe comercial"}
            >
              <Users className={`w-3.5 h-3.5 ${isSuperUser ? 'text-purple-700' : 'text-slate-500'}`} />
              <span className="hidden lg:inline">
                {isSuperUser ? 'Usuários' : 'Equipe'}
              </span>
              <span
                className={`px-1.5 py-0.2 rounded-full text-[10px] font-mono tabular-nums font-bold ${
                  isSuperUser ? 'bg-purple-200 text-purple-900' : 'bg-slate-100 text-slate-600'
                }`}
              >
                {allUsers.length}
              </span>
            </button>

            {/* Supabase connection status - Visível apenas para o Super Usuário */}
            {isSuperUser && (
              <button
                type="button"
                onClick={onOpenSettingsModal}
                className={`hidden xl:flex items-center gap-1.5 px-2.5 py-1.5 text-xs font-semibold rounded-xl border transition-colors cursor-pointer whitespace-nowrap ${
                  tableMissing
                    ? 'border-amber-300 bg-amber-50 text-amber-800 hover:bg-amber-100'
                    : isConfigured && !isDemoMode
                    ? 'border-emerald-200 bg-emerald-50 text-emerald-800 hover:bg-emerald-100'
                    : 'border-slate-200 bg-slate-100 text-slate-600 hover:bg-slate-200'
                }`}
                title="Status do Supabase e Configurações (Apenas Super Usuário)"
              >
                <Database className="w-3.5 h-3.5" />
                <span>
                  {tableMissing
                    ? 'Tabela pendente'
                    : isConfigured && !isDemoMode
                    ? 'Supabase Conectado'
                    : 'Configurar'}
                </span>
              </button>
            )}

            <button
              type="button"
              onClick={() => refreshLeads()}
              disabled={isLoading}
              className="hidden sm:inline-flex p-2 text-slate-500 hover:text-slate-900 hover:bg-slate-100 rounded-xl transition-colors cursor-pointer"
              title="Atualizar dados"
            >
              <RefreshCw className={`w-4 h-4 ${isLoading ? 'animate-spin text-emerald-600' : ''}`} />
            </button>

            {/* Botão Relatório Mensal (Apresentação ao Gestor & Fechamento) */}
            <button
              type="button"
              onClick={onOpenMonthlyReportModal}
              className="flex items-center gap-1.5 px-2.5 sm:px-3 py-1.5 sm:py-2 text-xs font-semibold text-emerald-800 bg-emerald-50 hover:bg-emerald-100 border border-emerald-200/90 rounded-xl transition-all shadow-2xs cursor-pointer whitespace-nowrap"
              title="Gerar Relatório Mensal de Vendas & Prospecções para Apresentação ao Gestor"
            >
              <FileText className="w-3.5 h-3.5 text-emerald-600 shrink-0" />
              <span className="hidden md:inline">Relatório Mensal</span>
            </button>

            {/* Botão Novo Lead (respeita canCreateLeads) */}
            {canCreateLeads ? (
              <button
                type="button"
                onClick={onOpenNewLeadModal}
                className="flex items-center gap-1 sm:gap-1.5 px-2.5 sm:px-3.5 py-1.5 sm:py-2 text-xs font-semibold text-white bg-emerald-600 hover:bg-emerald-500 rounded-xl transition-all shadow-xs whitespace-nowrap cursor-pointer hover:shadow-sm"
              >
                <Plus className="w-4 h-4 stroke-[2.5]" />
                <span className="hidden xs:inline">Novo Lead</span>
                <span className="inline xs:hidden">Novo</span>
              </button>
            ) : (
              <span
                className="hidden sm:inline-flex items-center gap-1.5 px-3 py-2 text-xs font-medium text-slate-400 bg-slate-100 border border-slate-200 rounded-xl cursor-not-allowed whitespace-nowrap"
                title="Seu papel (Leitor) possui acesso somente para leitura."
              >
                Somente Leitura
              </span>
            )}

            {/* Botão de Configurações - Visível apenas para o Super Usuário */}
            {isSuperUser && (
              <button
                type="button"
                onClick={onOpenSettingsModal}
                className="p-1.5 sm:p-2 text-slate-500 hover:text-slate-900 hover:bg-slate-100 border border-slate-200 rounded-xl transition-colors cursor-pointer"
                title="Configurações e Chaves do Supabase (Apenas Super Usuário)"
              >
                <Settings className="w-4 h-4" />
              </button>
            )}

            <div className="h-4 w-px bg-slate-200 mx-0.5 hidden sm:block" />

            {/* Logout button */}
            <button
              type="button"
              onClick={() => signOut()}
              className="flex items-center gap-1.5 px-2 sm:px-3 py-1.5 sm:py-2 text-xs font-semibold text-slate-600 hover:text-rose-600 hover:bg-rose-50 border border-slate-200 hover:border-rose-200 rounded-xl transition-colors whitespace-nowrap cursor-pointer"
              title={`Encerrar sessão (${user?.email || 'Usuário'})`}
            >
              <LogOut className="w-3.5 h-3.5" />
              <span className="hidden sm:inline">Sair</span>
            </button>
          </div>

        </div>

        {/* Navigation Switcher (Mobile) */}
        <nav
          aria-label="Seções do sistema (mobile)"
          className="md:hidden pb-2.5 flex items-center gap-1.5"
        >
          <button
            type="button"
            onClick={() => onChangeSection('crm')}
            className={`flex-1 inline-flex items-center justify-center gap-1.5 py-1.5 px-3 text-xs font-semibold rounded-xl border transition-colors cursor-pointer ${
              activeSection === 'crm'
                ? 'bg-slate-900 text-white border-slate-900 shadow-2xs'
                : 'bg-slate-50 text-slate-600 border-slate-200 hover:text-slate-900'
            }`}
          >
            <Briefcase
              className={`w-3.5 h-3.5 ${
                activeSection === 'crm' ? 'text-emerald-400' : 'text-emerald-600'
              }`}
            />
            <span>Funil CRM</span>
          </button>
          <button
            type="button"
            onClick={() => onChangeSection('outorgas')}
            className={`flex-1 inline-flex items-center justify-center gap-1.5 py-1.5 px-3 text-xs font-semibold rounded-xl border transition-colors cursor-pointer ${
              activeSection === 'outorgas'
                ? 'bg-slate-900 text-white border-slate-900 shadow-2xs'
                : 'bg-slate-50 text-slate-600 border-slate-200 hover:text-slate-900'
            }`}
          >
            <Droplets
              className={`w-3.5 h-3.5 ${
                activeSection === 'outorgas' ? 'text-sky-400' : 'text-sky-600'
              }`}
            />
            <span>Outorgas</span>
          </button>
          <button
            type="button"
            onClick={() => onChangeSection('central')}
            className={`flex-1 inline-flex items-center justify-center gap-1.5 py-1.5 px-2.5 text-xs font-semibold rounded-xl border transition-colors cursor-pointer whitespace-nowrap ${
              activeSection === 'central'
                ? 'bg-slate-900 text-white border-slate-900 shadow-2xs'
                : 'bg-slate-50 text-slate-600 border-slate-200 hover:text-slate-900'
            }`}
          >
            <TrendingUp
              className={`w-3.5 h-3.5 ${
                activeSection === 'central' ? 'text-emerald-400' : 'text-emerald-600'
              }`}
            />
            <span>Central</span>
            {urgentTasksCount > 0 && (
              <span className="px-1 py-0.2 rounded text-[9.5px] font-mono tabular-nums font-bold bg-rose-500 text-white">
                {urgentTasksCount}
              </span>
            )}
          </button>
        </nav>
      </div>
    </header>
  );
};
