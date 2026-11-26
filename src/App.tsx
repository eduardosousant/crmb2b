/**
 * @license
 * SPDX-License-Identifier: Apache-2.0
 */

import React, { useMemo, useState } from 'react';
import { AuthProvider, useAuth } from './context/AuthContext';
import { LeadProvider, useLeads } from './context/LeadContext';
import { CommercialProvider } from './context/CommercialContext';
import { Header, AppSection } from './components/Header';
import { MetricCards } from './components/MetricCards';
import { DashboardToolbar } from './components/DashboardToolbar';
import { KanbanBoard } from './components/KanbanBoard';
import { LeadGrid } from './components/LeadGrid';
import { LeadModal } from './components/LeadModal';
import { LeadDetailModal } from './components/LeadDetailModal';
import { DeclineLeadModal } from './components/DeclineLeadModal';
import { FollowUpModal } from './components/FollowUpModal';
import { MonthlyReportModal } from './components/MonthlyReportModal';
import { PendingApprovalScreen } from './components/PendingApprovalScreen';
import { SettingsModal } from './components/SettingsModal';
import { UserManagementModal } from './components/UserManagementModal';
import { LoginScreen } from './components/LoginScreen';
import { OutorgasDashboard } from './components/outorgas/OutorgasDashboard';
import { CommercialHub } from './components/commercial/CommercialHub';
import { Lead, LeadStage, NewLeadInput, USER_ROLES } from './types';
import { CommercialSubTab } from './types/commercial';
import { OutorgaWellRecord } from './types/outorgas';
import { buildLeadInputFromWell } from './lib/commercialUtils';
import {
  AlertTriangle,
  Database,
  Loader2,
  Sparkles,
  Shield,
  CheckCircle2,
  ArrowRight,
  X,
} from 'lucide-react';

const DashboardContent: React.FC = () => {
  const {
    user,
    userProfile,
    isLoading: isAuthLoading,
    isDemoMode,
    isSuperUser,
    isPasswordRecovery,
    currentRole,
    canCreateLeads,
  } = useAuth();
  const {
    leads,
    viewMode,
    tableMissing,
    availableSalesReps,
    createLead,
    updateLead,
    declineLead,
    registerFollowUp,
    refreshLeads,
  } = useLeads();

  // Active top-level module & Central Comercial sub-navigation
  const [activeSection, setActiveSection] = useState<AppSection>('outorgas');
  const [commercialSubTab, setCommercialSubTab] = useState<CommercialSubTab>('agenda');
  const [commercialTargetLeadId, setCommercialTargetLeadId] = useState<string | null>(null);

  // Modals state
  const [isNewLeadOpen, setIsNewLeadOpen] = useState(false);
  const [isSettingsOpen, setIsSettingsOpen] = useState(false);
  const [isUserManagementOpen, setIsUserManagementOpen] = useState(false);
  const [isMonthlyReportOpen, setIsMonthlyReportOpen] = useState(false);
  const [editingLead, setEditingLead] = useState<Lead | null>(null);
  const [prefillLeadData, setPrefillLeadData] = useState<Partial<NewLeadInput> | null>(null);
  const [prospectSuccessToast, setProspectSuccessToast] = useState<{
    empresa: string;
    municipio: string;
    bulkCount?: number;
  } | null>(null);
  const [detailLead, setDetailLead] = useState<Lead | null>(null);
  const [decliningLead, setDecliningLead] = useState<Lead | null>(null);
  const [followUpLead, setFollowUpLead] = useState<Lead | null>(null);
  const [defaultStageForNew, setDefaultStageForNew] = useState<LeadStage>('Prospecção');

  // Map SNIRH process codes already prospected in the CRM so wells display "Já no CRM"
  const { prospectedWellKeys, leadByWellCode } = useMemo(() => {
    const keys = new Set<string>();
    const map = new Map<string, Lead>();
    for (const lead of leads) {
      const text = lead.historico_conversa || '';
      const tagMatch = text.match(/\[SNIRH:([^\]]+)\]/i);
      const procMatch = text.match(/Processo\s*\/\s*Código:\s*([^\s(\n]+)/i);
      const code = (tagMatch?.[1] || procMatch?.[1] || '').trim().toUpperCase();
      if (code) {
        keys.add(code);
        if (!map.has(code)) map.set(code, lead);
      }
    }
    return { prospectedWellKeys: keys, leadByWellCode: map };
  }, [leads]);

  // Loading screen while verifying existing session
  if (isAuthLoading) {
    return (
      <div className="min-h-screen bg-slate-50 flex flex-col items-center justify-center gap-3 text-slate-500">
        <Loader2 className="w-6 h-6 animate-spin text-emerald-600" />
        <span className="text-xs font-medium">Carregando painel e sessão Supabase...</span>
      </div>
    );
  }

  // 1. AUTENTICAÇÃO: Se não estiver autenticado ou em fluxo de recuperação de senha, exibir tela de login
  if (!user || isPasswordRecovery) {
    return <LoginScreen />;
  }

  // 2. GOVERNANÇA E SIGILO: Se a conta do usuário não foi liberada pelo Super Usuário, exibir tela de espera
  if (userProfile && userProfile.ativo === false && !isSuperUser) {
    return <PendingApprovalScreen />;
  }

  // Handlers
  const handleOpenNewLead = (stage: LeadStage = 'Prospecção') => {
    if (!canCreateLeads) return;
    setEditingLead(null);
    setPrefillLeadData(null);
    setDefaultStageForNew(stage);
    setIsNewLeadOpen(true);
  };

  const handleProspectWell = (well: OutorgaWellRecord) => {
    if (!canCreateLeads) return;
    const prefill = buildLeadInputFromWell(well);
    setEditingLead(null);
    setPrefillLeadData({
      nome_empresa: prefill.nome_empresa,
      contato_nome: prefill.contato_nome,
      estagio: 'Prospecção',
      historico_conversa: prefill.historico_conversa,
    });
    setDefaultStageForNew('Prospecção');
    setIsNewLeadOpen(true);
  };

  const handleBulkProspectWells = async (
    wells: OutorgaWellRecord[],
    assignedRep?: { id?: string; nome?: string }
  ) => {
    if (!canCreateLeads || wells.length === 0) return;

    let createdCount = 0;
    for (const well of wells) {
      if (prospectedWellKeys.has(well.codigoProcesso.toUpperCase())) continue;
      const input = buildLeadInputFromWell(well, {
        vendedor_id: assignedRep?.id,
        vendedor_nome: assignedRep?.nome,
      });
      try {
        await createLead(input);
        createdCount += 1;
      } catch (err) {
        console.warn('Erro ao importar poço em lote:', err);
      }
    }

    await refreshLeads();
    if (createdCount > 0) {
      setProspectSuccessToast({
        empresa:
          createdCount === 1
            ? wells[0].empreendimento || wells[0].requerente
            : `${createdCount} poços importados em lote`,
        municipio: assignedRep?.nome ? `Carteira: ${assignedRep.nome}` : '',
        bulkCount: createdCount,
      });
    }
  };

  const handleOpenCommercialTool = (tab: CommercialSubTab, lead: Lead) => {
    setCommercialSubTab(tab);
    setCommercialTargetLeadId(lead.id);
    setActiveSection('central');
  };

  const handleOpenProspectedLead = (well: OutorgaWellRecord) => {
    const existingLead = leadByWellCode.get(well.codigoProcesso.toUpperCase());
    if (existingLead) {
      setDetailLead(existingLead);
    }
  };

  const handleEditLead = (lead: Lead) => {
    setPrefillLeadData(null);
    setEditingLead(lead);
    setIsNewLeadOpen(true);
  };

  const handleSaveLead = async (data: NewLeadInput) => {
    const cameFromWell = !editingLead && Boolean(prefillLeadData);
    if (editingLead) {
      await updateLead(editingLead.id, data);
    } else {
      await createLead(data);
    }
    await refreshLeads();

    if (cameFromWell && activeSection === 'outorgas') {
      const munMatch = (data.historico_conversa || '').match(/Município \/ UF:\s*([^\n]+)/i);
      setProspectSuccessToast({
        empresa: data.nome_empresa,
        municipio: munMatch?.[1]?.trim() || '',
      });
    }
  };

  const handleConfirmDecline = async (leadId: string, motivo: string) => {
    await declineLead(leadId, motivo);
    await refreshLeads();
  };

  const handleConfirmFollowUp = async (
    leadId: string,
    note: string,
    newStage?: LeadStage
  ) => {
    await registerFollowUp(leadId, note);
    if (newStage) {
      await updateLead(leadId, { estagio: newStage });
    }
    await refreshLeads();
  };

  const roleConfig = USER_ROLES[currentRole] || USER_ROLES.vendedor;

  return (
    <div className="min-h-screen bg-slate-50 text-slate-900 flex flex-col">
      {/* Header com Navegação (Funil CRM / Outorgas), Inércia, Gestão de Usuários, Novo Lead e Settings */}
      <Header
        activeSection={activeSection}
        onChangeSection={setActiveSection}
        onOpenNewLeadModal={() => handleOpenNewLead('Prospecção')}
        onOpenSettingsModal={() => setIsSettingsOpen(true)}
        onOpenUserManagementModal={() => setIsUserManagementOpen(true)}
        onOpenMonthlyReportModal={() => setIsMonthlyReportOpen(true)}
        onViewLeadDetails={(lead) => setDetailLead(lead)}
        onOpenFollowUpModal={(lead) => setFollowUpLead(lead)}
      />

      {/* Main Content Area */}
      <main className="flex-1 w-full px-3 sm:px-5 lg:px-6 py-4 sm:py-5">
        {activeSection === 'outorgas' ? (
          <>
            {prospectSuccessToast && (
              <div className="mb-4 p-3.5 bg-emerald-50 border border-emerald-200 rounded-2xl flex flex-col sm:flex-row sm:items-center justify-between gap-3 text-xs text-emerald-900 shadow-xs">
                <div className="flex items-center gap-2.5 min-w-0">
                  <CheckCircle2 className="w-4 h-4 text-emerald-600 shrink-0" />
                  <span className="truncate">
                    Prospecção iniciada para <strong>{prospectSuccessToast.empresa}</strong>
                    {prospectSuccessToast.municipio ? ` (${prospectSuccessToast.municipio})` : ''} na etapa{' '}
                    <strong>Prospecção</strong> do Funil CRM.
                  </span>
                </div>
                <div className="flex items-center gap-2 shrink-0 self-end sm:self-auto">
                  <button
                    type="button"
                    onClick={() => {
                      setProspectSuccessToast(null);
                      setActiveSection('crm');
                    }}
                    className="inline-flex items-center gap-1.5 px-3 py-1.5 text-xs font-bold text-white bg-emerald-600 hover:bg-emerald-500 rounded-xl transition-colors cursor-pointer whitespace-nowrap"
                  >
                    <span>Ver no Funil CRM</span>
                    <ArrowRight className="w-3.5 h-3.5" />
                  </button>
                  <button
                    type="button"
                    onClick={() => {
                      setProspectSuccessToast(null);
                      setCommercialSubTab('whatsapp');
                      setActiveSection('central');
                    }}
                    className="inline-flex items-center gap-1.5 px-3 py-1.5 text-xs font-bold text-emerald-900 bg-white hover:bg-emerald-100 border border-emerald-300 rounded-xl transition-colors cursor-pointer whitespace-nowrap"
                  >
                    <span>Scripts WhatsApp</span>
                  </button>
                  <button
                    type="button"
                    onClick={() => setProspectSuccessToast(null)}
                    className="p-1 text-emerald-700 hover:text-emerald-950 rounded-lg hover:bg-emerald-100 cursor-pointer"
                    title="Fechar aviso"
                  >
                    <X className="w-4 h-4" />
                  </button>
                </div>
              </div>
            )}

            <OutorgasDashboard
              onProspectWell={canCreateLeads ? handleProspectWell : undefined}
              onBulkProspectWells={canCreateLeads ? handleBulkProspectWells : undefined}
              availableSalesReps={availableSalesReps}
              canAssignRep={currentRole !== 'vendedor'}
              prospectedWellKeys={prospectedWellKeys}
              onOpenProspectedLead={handleOpenProspectedLead}
            />
          </>
        ) : activeSection === 'central' ? (
          <CommercialHub
            activeSubTab={commercialSubTab}
            onChangeSubTab={setCommercialSubTab}
            preselectedLeadId={commercialTargetLeadId}
            onClearPreselectedLead={() => setCommercialTargetLeadId(null)}
            onViewLeadDetails={(lead) => setDetailLead(lead)}
            onOpenSettingsModal={() => setIsSettingsOpen(true)}
          />
        ) : (
          <>
            {/* Banner se modo demonstração ativo com seletor rápido de papel */}
            {isDemoMode && (
              <div className="mb-5 p-3.5 bg-amber-50 border border-amber-200 rounded-2xl flex flex-col sm:flex-row items-start sm:items-center justify-between gap-3 text-xs text-amber-900 shadow-xs">
                <div className="flex items-center gap-2.5">
                  <Sparkles className="w-4 h-4 text-amber-600 shrink-0" />
                  <span>
                    <strong>Modo Demonstração:</strong> Você está conectado como{' '}
                    <strong className="underline">{roleConfig.label}</strong> ({userProfile?.empresa_nome || 'Grupo Comercial Alpha'}).
                    {isSuperUser ? (
                      <span className="ml-1 text-purple-900 font-semibold">
                        (Você pode abrir a <strong>Gestão de Usuários</strong> para liberar novos membros, atribuir empresas e definir permissões).
                      </span>
                    ) : (
                      <span className="ml-1">
                        (Apenas o Super Usuário pode liberar membros e alterar os tipos de usuários).
                      </span>
                    )}
                  </span>
                </div>
                <div className="flex items-center gap-2 self-end sm:self-auto shrink-0">
                  <button
                    type="button"
                    onClick={() => setIsUserManagementOpen(true)}
                    className="px-2.5 py-1 text-xs font-bold text-purple-800 bg-purple-100 hover:bg-purple-200 rounded-lg transition-colors cursor-pointer"
                  >
                    Gerenciar Usuários & Liberações
                  </button>
                </div>
              </div>
            )}

            {/* Banner se a tabela 'leads' não foi criada no banco */}
            {tableMissing && !isDemoMode && (
              <div className="mb-5 p-4 bg-white border border-amber-300 rounded-2xl flex flex-col sm:flex-row items-start sm:items-center justify-between gap-3 text-xs text-slate-700 shadow-xs">
                <div className="flex items-start gap-2.5">
                  <AlertTriangle className="w-5 h-5 text-amber-600 shrink-0 mt-0.5" />
                  <div>
                    <p className="font-bold text-slate-900">
                      Tabela 'leads' ou 'user_profiles' não encontrada no banco Supabase
                    </p>
                    <p className="text-slate-500 text-[11.5px] mt-0.5">
                      Execute o script SQL atualizado no Supabase SQL Editor para criar as tabelas com suporte a multi-empresa, carteiras e o bucket 'comprovantes'.
                    </p>
                  </div>
                </div>
                <button
                  type="button"
                  onClick={() => setIsSettingsOpen(true)}
                  className="flex items-center gap-1.5 px-3 py-1.5 bg-amber-500 hover:bg-amber-400 text-slate-900 font-semibold rounded-xl transition-colors whitespace-nowrap cursor-pointer shrink-0 shadow-xs"
                >
                  <Database className="w-3.5 h-3.5" />
                  <span>Ver Script SQL</span>
                </button>
              </div>
            )}

            {/* Métricas no Topo: Total Leads Ativos, Valor em Negociação, Total Fechado do funil ativo */}
            <MetricCards />

            {/* Barra de Pesquisa, Seletor de Carteira/Empresa e Filtros em Tempo Real */}
            <DashboardToolbar
              onOpenUserManagementModal={() => setIsUserManagementOpen(true)}
              onOpenMonthlyReportModal={() => setIsMonthlyReportOpen(true)}
            />

            {/* Conteúdo Principal: Alternância entre Kanban e Grid */}
            {viewMode === 'kanban' ? (
              <KanbanBoard
                onEditLead={handleEditLead}
                onViewLeadDetails={(lead) => setDetailLead(lead)}
                onAddLeadAtStage={(stage) => handleOpenNewLead(stage)}
                onDeclineLead={(lead) => setDecliningLead(lead)}
                onRegisterFollowUp={(lead) => setFollowUpLead(lead)}
              />
            ) : (
              <LeadGrid
                onEditLead={handleEditLead}
                onViewLeadDetails={(lead) => setDetailLead(lead)}
                onOpenNewLeadModal={() => handleOpenNewLead('Prospecção')}
                onDeclineLead={(lead) => setDecliningLead(lead)}
                onRegisterFollowUp={(lead) => setFollowUpLead(lead)}
              />
            )}
          </>
        )}
      </main>

      {/* Footer discreto */}
      <footer className="border-t border-slate-200/80 bg-white py-4 px-3 sm:px-5 lg:px-6 text-center text-xs text-slate-400 flex flex-col sm:flex-row items-center justify-between w-full">
        <span>CRM B2B & Monitoramento de Outorgas ANA/SNIRH</span>
        <span className="flex items-center gap-1.5 mt-2 sm:mt-0 font-medium text-slate-500">
          <Shield className="w-3.5 h-3.5 text-purple-600" />
          Perfil ativo: <strong className="text-slate-700">{roleConfig.label}</strong>
          {userProfile?.empresa_nome && (
            <span className="text-slate-400 font-normal">
              · Empresa: <strong className="text-slate-600">{userProfile.empresa_nome}</strong>
            </span>
          )}
        </span>
      </footer>

      {/* Modal de Cadastro / Edição de Lead com Upload no Storage */}
      <LeadModal
        isOpen={isNewLeadOpen}
        onClose={() => {
          setIsNewLeadOpen(false);
          setEditingLead(null);
          setPrefillLeadData(null);
        }}
        onSave={handleSaveLead}
        initialData={editingLead}
        prefillData={prefillLeadData}
        defaultStage={defaultStageForNew}
      />

      {/* Modal de Detalhes do Lead (Leitura de Transcrições e Comprovantes) */}
      <LeadDetailModal
        lead={detailLead}
        onClose={() => setDetailLead(null)}
        onEdit={(lead) => {
          setDetailLead(null);
          handleEditLead(lead);
        }}
        onDecline={(lead) => {
          setDetailLead(null);
          setDecliningLead(lead);
        }}
        onRegisterFollowUp={(lead) => {
          setDetailLead(null);
          setFollowUpLead(lead);
        }}
        onOpenCommercialTool={handleOpenCommercialTool}
      />

      {/* Modal de Declínio do Lead com Motivo (Substitui exclusão para Gestor/Vendedor) */}
      <DeclineLeadModal
        isOpen={!!decliningLead}
        lead={decliningLead}
        onClose={() => setDecliningLead(null)}
        onConfirmDecline={handleConfirmDecline}
      />

      {/* Modal de Registro Rápido de Follow-up (Zera a Inércia do Lead) */}
      <FollowUpModal
        isOpen={!!followUpLead}
        lead={followUpLead}
        onClose={() => setFollowUpLead(null)}
        onConfirmFollowUp={handleConfirmFollowUp}
      />

      {/* Modal de Prestação de Contas & Relatório Mensal de Vendas para Apresentação ao Gestor */}
      <MonthlyReportModal
        isOpen={isMonthlyReportOpen}
        onClose={() => setIsMonthlyReportOpen(false)}
      />

      {/* Modal de Configurações do Supabase & Script SQL (Exclusivo Super Usuário) */}
      {isSuperUser && (
        <SettingsModal
          isOpen={isSettingsOpen}
          onClose={() => setIsSettingsOpen(false)}
        />
      )}

      {/* Modal de Gestão de Tipos de Usuários & Liberações (Super Usuário) */}
      <UserManagementModal
        isOpen={isUserManagementOpen}
        onClose={() => setIsUserManagementOpen(false)}
      />
    </div>
  );
};

export default function App() {
  return (
    <AuthProvider>
      <LeadProvider>
        <CommercialProvider>
          <DashboardContent />
        </CommercialProvider>
      </LeadProvider>
    </AuthProvider>
  );
}
