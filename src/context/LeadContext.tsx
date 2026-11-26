import React, { createContext, useContext, useEffect, useState, useMemo, useCallback } from 'react';
import { InertiaFilter, Lead, LeadStage, LeadStats, NewLeadInput, UserProfile } from '../types';
import { getSupabase, getLocalLeadsCache, saveLocalLeadsCache } from '../lib/supabase';
import { getLeadInertia } from '../lib/utils';
import { useAuth } from './AuthContext';

interface LeadContextType {
  leads: Lead[];
  isLoading: boolean;
  error: string | null;
  tableMissing: boolean;
  searchQuery: string;
  setSearchQuery: (q: string) => void;
  stageFilter: string;
  setStageFilter: (s: string) => void;
  inertiaFilter: InertiaFilter;
  setInertiaFilter: (f: InertiaFilter) => void;
  staleLeads: Lead[];
  warningLeadsCount: number;
  criticalLeadsCount: number;
  viewMode: 'kanban' | 'grid';
  setViewMode: (m: 'kanban' | 'grid') => void;
  stats: LeadStats;
  filteredLeads: Lead[];
  // Multi-empresa e Sigilo Comercial
  selectedEmpresa: string;
  setSelectedEmpresa: (empresa: string) => void;
  availableEmpresas: string[];
  // Multi-carteira e Funil por Vendedor
  selectedSalesRep: string; // 'todos' ou ID do vendedor
  setSelectedSalesRep: (repId: string) => void;
  availableSalesReps: UserProfile[];
  refreshLeads: () => Promise<void>;
  createLead: (input: NewLeadInput) => Promise<Lead>;
  updateLead: (id: string, updates: Partial<Lead>) => Promise<Lead>;
  updateLeadStage: (id: string, newStage: LeadStage) => Promise<void>;
  registerFollowUp: (id: string, note: string) => Promise<void>;
  deleteLead: (id: string) => Promise<void>;
  declineLead: (id: string, motivo: string) => Promise<void>;
}

const LeadContext = createContext<LeadContextType | undefined>(undefined);

export const LeadProvider: React.FC<{ children: React.ReactNode }> = ({ children }) => {
  const { isConfigured, isDemoMode, user, userProfile, isSuperUser, currentRole, allUsers, companies } = useAuth();
  const [leads, setLeads] = useState<Lead[]>([]);
  const [isLoading, setIsLoading] = useState<boolean>(true);
  const [error, setError] = useState<string | null>(null);
  const [tableMissing, setTableMissing] = useState<boolean>(false);
  const [searchQuery, setSearchQuery] = useState<string>('');
  const [stageFilter, setStageFilter] = useState<string>('Todos');
  const [inertiaFilter, setInertiaFilter] = useState<InertiaFilter>('all');
  const [viewMode, setViewMode] = useState<'kanban' | 'grid'>('kanban');

  // Filtro de Empresa (Apenas Super Usuário pode alternar; usuários comuns ficam restritos à sua empresa)
  const [selectedEmpresa, setSelectedEmpresa] = useState<string>('todas');

  // Filtro de Vendedor / Carteira (Para Gestor e Super Usuário inspecionarem a equipe)
  const [selectedSalesRep, setSelectedSalesRep] = useState<string>('todos');

  // Sincroniza selectedEmpresa caso o usuário logado não seja Super Usuário
  useEffect(() => {
    if (!isSuperUser && userProfile?.empresa_nome) {
      setSelectedEmpresa(userProfile.empresa_nome);
    } else if (isSuperUser && selectedEmpresa === 'todas') {
      // Super user pode ver 'todas'
    }
  }, [isSuperUser, userProfile?.empresa_nome, selectedEmpresa]);

  const fetchLeads = useCallback(async () => {
    setIsLoading(true);
    setError(null);
    setTableMissing(false);

    if (isDemoMode || !isConfigured) {
      const local = getLocalLeadsCache();
      setLeads(local);
      setIsLoading(false);
      return;
    }

    const supabase = getSupabase();
    if (!supabase) {
      setLeads(getLocalLeadsCache());
      setIsLoading(false);
      return;
    }

    try {
      const { data, error: sbError } = await supabase
        .from('leads')
        .select('*')
        .order('created_at', { ascending: false });

      if (sbError) {
        console.warn('Erro ao consultar tabela leads:', sbError);
        if (
          sbError.code === '42P01' ||
          sbError.message?.toLowerCase().includes('does not exist') ||
          sbError.message?.toLowerCase().includes('not found')
        ) {
          setTableMissing(true);
        }
        setError(sbError.message);
        const cached = getLocalLeadsCache();
        setLeads(cached);
      } else if (data) {
        setLeads(data as Lead[]);
        saveLocalLeadsCache(data as Lead[]);
      }
    } catch (err: unknown) {
      const msg = err instanceof Error ? err.message : 'Falha ao carregar leads do Supabase';
      setError(msg);
      setLeads(getLocalLeadsCache());
    } finally {
      setIsLoading(false);
    }
  }, [isConfigured, isDemoMode]);

  useEffect(() => {
    if (user) {
      fetchLeads();
    }
  }, [user, fetchLeads]);

  // Realtime subscription
  useEffect(() => {
    const supabase = getSupabase();
    if (!supabase || isDemoMode || !isConfigured || !user) return;

    try {
      const channel = supabase
        .channel('public:leads')
        .on(
          'postgres_changes',
          { event: '*', schema: 'public', table: 'leads' },
          (payload) => {
            if (payload.eventType === 'INSERT') {
              setLeads((prev) => [payload.new as Lead, ...prev.filter((l) => l.id !== payload.new.id)]);
            } else if (payload.eventType === 'UPDATE') {
              setLeads((prev) =>
                prev.map((l) => (l.id === payload.new.id ? (payload.new as Lead) : l))
              );
            } else if (payload.eventType === 'DELETE') {
              setLeads((prev) => prev.filter((l) => l.id !== payload.old.id));
            }
          }
        )
        .subscribe();

      return () => {
        supabase.removeChannel(channel);
      };
    } catch (err) {
      console.warn('Falha ao assinar realtime:', err);
    }
  }, [isConfigured, isDemoMode, user]);

  // Lista de empresas disponíveis (Com sigilo: usuários comuns só veem a sua)
  const availableEmpresas = useMemo(() => {
    if (!isSuperUser) {
      return userProfile?.empresa_nome ? [userProfile.empresa_nome] : [];
    }

    const set = new Set<string>();
    companies.forEach((c) => {
      if (c.nome && c.ativo !== false) set.add(c.nome);
    });
    leads.forEach((l) => {
      if (l.empresa_nome) set.add(l.empresa_nome);
    });
    allUsers.forEach((u) => {
      if (u.empresa_nome) set.add(u.empresa_nome);
    });

    if (set.size === 0) set.add('Grupo Comercial Alpha');
    return Array.from(set).sort((a, b) => a.localeCompare(b, 'pt-BR'));
  }, [isSuperUser, userProfile?.empresa_nome, companies, leads, allUsers]);

  // Lista de vendedores da empresa ativa (para Gestor / Super Usuário poder filtrar)
  const availableSalesReps = useMemo(() => {
    const activeCompany = !isSuperUser
      ? userProfile?.empresa_nome
      : selectedEmpresa !== 'todas'
      ? selectedEmpresa
      : null;

    return allUsers.filter((u) => {
      // Filtrar apenas vendedores ou gestores com carteira
      if (u.role !== 'vendedor' && u.role !== 'gestor') return false;
      if (activeCompany && u.empresa_nome && u.empresa_nome !== activeCompany) return false;
      return true;
    });
  }, [isSuperUser, userProfile?.empresa_nome, selectedEmpresa, allUsers]);

  // Criação de Lead
  const createLead = async (input: NewLeadInput): Promise<Lead> => {
    const supabase = getSupabase();
    const newId = crypto.randomUUID();
    const now = new Date().toISOString();

    // Atribuição automática inteligente com base na carteira e empresa
    const resolvedEmpresa =
      input.empresa_nome ||
      userProfile?.empresa_nome ||
      (selectedEmpresa !== 'todas' ? selectedEmpresa : 'Grupo Comercial Alpha');

    const resolvedVendedorId =
      currentRole === 'vendedor'
        ? user?.id
        : input.vendedor_id || (selectedSalesRep !== 'todos' ? selectedSalesRep : user?.id);

    const resolvedVendedorNome =
      currentRole === 'vendedor'
        ? userProfile?.nome || user?.email?.split('@')[0] || 'Vendedor'
        : input.vendedor_nome ||
          allUsers.find((u) => u.id === resolvedVendedorId)?.nome ||
          userProfile?.nome ||
          'Equipe Comercial';

    const newLeadRecord: Lead = {
      ...input,
      id: newId,
      empresa_nome: resolvedEmpresa,
      vendedor_id: resolvedVendedorId,
      vendedor_nome: resolvedVendedorNome,
      created_at: now,
      updated_at: now,
    };

    if (isDemoMode || !isConfigured || tableMissing || !supabase) {
      const latestLocal = getLocalLeadsCache();
      const updated = [newLeadRecord, ...latestLocal.filter((l) => l.id !== newLeadRecord.id)];
      saveLocalLeadsCache(updated);
      setLeads((prev) => [newLeadRecord, ...prev.filter((l) => l.id !== newLeadRecord.id)]);
      return newLeadRecord;
    }

    const { data, error: insertError } = await supabase
      .from('leads')
      .insert([
        {
          nome_empresa: input.nome_empresa,
          contato_nome: input.contato_nome,
          telefone: input.telefone,
          email: input.email,
          estagio: input.estagio,
          valor_proposta: input.valor_proposta,
          historico_conversa: input.historico_conversa,
          proposta_pdf_url: input.proposta_pdf_url,
          print_conversa_url: input.print_conversa_url,
          empresa_nome: resolvedEmpresa,
          vendedor_id: resolvedVendedorId,
          vendedor_nome: resolvedVendedorNome,
        },
      ])
      .select()
      .single();

    if (insertError) {
      const latestLocal = getLocalLeadsCache();
      const updated = [newLeadRecord, ...latestLocal.filter((l) => l.id !== newLeadRecord.id)];
      saveLocalLeadsCache(updated);
      setLeads((prev) => [newLeadRecord, ...prev.filter((l) => l.id !== newLeadRecord.id)]);
      throw new Error(`Erro no Supabase: ${insertError.message}`);
    }

    const created = data as Lead;
    setLeads((prev) => [created, ...prev.filter((l) => l.id !== created.id)]);
    return created;
  };

  const updateLead = async (id: string, updates: Partial<Lead>): Promise<Lead> => {
    const supabase = getSupabase();
    const now = new Date().toISOString();

    if (isDemoMode || !isConfigured || tableMissing || !supabase) {
      const updatedList = leads.map((l) =>
        l.id === id ? { ...l, ...updates, updated_at: now } : l
      );
      setLeads(updatedList);
      saveLocalLeadsCache(updatedList);
      const target = updatedList.find((l) => l.id === id)!;
      return target;
    }

    const { data, error: updateError } = await supabase
      .from('leads')
      .update({
        ...updates,
        updated_at: now,
      })
      .eq('id', id)
      .select()
      .single();

    if (updateError) {
      const updatedList = leads.map((l) =>
        l.id === id ? { ...l, ...updates, updated_at: now } : l
      );
      setLeads(updatedList);
      saveLocalLeadsCache(updatedList);
      throw new Error(`Erro ao atualizar: ${updateError.message}`);
    }

    const updated = data as Lead;
    setLeads((prev) => prev.map((l) => (l.id === id ? updated : l)));
    return updated;
  };

  const updateLeadStage = async (id: string, newStage: LeadStage): Promise<void> => {
    await updateLead(id, { estagio: newStage });
  };

  // Registro rápido de Follow-up para atualizar a interação e zerar a inércia do Lead
  const registerFollowUp = async (id: string, note: string): Promise<void> => {
    const existing = leads.find((l) => l.id === id);
    const nowStr = new Date().toLocaleDateString('pt-BR', {
      day: '2-digit',
      month: '2-digit',
      year: 'numeric',
      hour: '2-digit',
      minute: '2-digit',
    });

    const userAuthor = userProfile?.nome || user?.email?.split('@')[0] || 'Comercial';
    const followUpEntry = `[${nowStr}] Follow-up (${userAuthor}): ${note.trim()}`;

    const newHistory = existing?.historico_conversa?.trim()
      ? `${existing.historico_conversa.trim()}\n${followUpEntry}`
      : followUpEntry;

    await updateLead(id, {
      historico_conversa: newHistory,
    });
  };

  // Declínio do Lead com justificativa e histórico auditável
  const declineLead = async (id: string, motivo: string): Promise<void> => {
    const existing = leads.find((l) => l.id === id);
    const nowStr = new Date().toLocaleDateString('pt-BR', {
      day: '2-digit',
      month: '2-digit',
      year: 'numeric',
      hour: '2-digit',
      minute: '2-digit',
    });

    const userAuthor = userProfile?.nome || user?.email || 'Gestor Comercial';
    const auditNote = `\n\n[${nowStr}] Lead Declinado por ${userAuthor} (${userProfile?.cargo || userProfile?.role || 'Comercial'}). Motivo: ${motivo}`;

    const newHistory = existing?.historico_conversa
      ? `${existing.historico_conversa}${auditNote}`
      : auditNote.trim();

    await updateLead(id, {
      estagio: 'Perdida',
      motivo_declinio: motivo,
      historico_conversa: newHistory,
    });
  };

  const deleteLead = async (id: string): Promise<void> => {
    const supabase = getSupabase();

    if (isDemoMode || !isConfigured || tableMissing || !supabase) {
      const filtered = leads.filter((l) => l.id !== id);
      setLeads(filtered);
      saveLocalLeadsCache(filtered);
      return;
    }

    const { error: delError } = await supabase.from('leads').delete().eq('id', id);
    if (delError) {
      throw new Error(`Erro ao excluir: ${delError.message}`);
    }

    setLeads((prev) => prev.filter((l) => l.id !== id));
  };

  // BASE LEADS: Isolamento estrito por Empresa e por Carteira
  const visibleLeadsForUser = useMemo(() => {
    return leads.filter((lead) => {
      // 1. ISOLAMENTO MULTI-EMPRESA (Sigilo Absoluto):
      // Usuários não-admin NUNCA veem leads de outras empresas
      if (!isSuperUser) {
        const userCompany = userProfile?.empresa_nome?.trim().toLowerCase();
        const leadCompany = (lead.empresa_nome || 'Grupo Comercial Alpha').trim().toLowerCase();
        if (userCompany && leadCompany !== userCompany) {
          return false;
        }
      } else {
        // Super Usuário pode filtrar por uma empresa específica
        if (selectedEmpresa !== 'todas') {
          const leadCompany = (lead.empresa_nome || 'Grupo Comercial Alpha').trim().toLowerCase();
          if (leadCompany !== selectedEmpresa.trim().toLowerCase()) {
            return false;
          }
        }
      }

      // 2. ISOLAMENTO POR CARTEIRA (Vendedor vs Gestor):
      if (currentRole === 'vendedor') {
        // Vendedor só vê sua própria carteira de leads!
        const isMyLead =
          lead.vendedor_id === user?.id ||
          (userProfile?.nome && lead.vendedor_nome === userProfile.nome) ||
          (!lead.vendedor_id && !lead.vendedor_nome); // fallback para leads não atribuídos
        return isMyLead;
      }

      if (currentRole === 'gestor') {
        // Gestor vê toda a sua empresa OU filtra pelo funil de um vendedor específico!
        if (selectedSalesRep !== 'todos') {
          return lead.vendedor_id === selectedSalesRep;
        }
        return true;
      }

      if (isSuperUser) {
        // Super usuário pode filtrar por vendedor se desejar
        if (selectedSalesRep !== 'todos') {
          return lead.vendedor_id === selectedSalesRep;
        }
        return true;
      }

      return true;
    });
  }, [
    leads,
    isSuperUser,
    userProfile?.empresa_nome,
    userProfile?.nome,
    user?.id,
    selectedEmpresa,
    currentRole,
    selectedSalesRep,
  ]);

  // MONITORAMENTO DE INÉRCIA (Escopado por carteira do vendedor ou equipe do gestor)
  const { staleLeads, warningLeadsCount, criticalLeadsCount } = useMemo(() => {
    let warningCount = 0;
    let criticalCount = 0;
    const stale: Array<{ lead: Lead; days: number }> = [];

    visibleLeadsForUser.forEach((lead) => {
      const inertia = getLeadInertia(lead);
      if (inertia.level === 'warning') {
        warningCount += 1;
        stale.push({ lead, days: inertia.daysInactive });
      } else if (inertia.level === 'critical') {
        criticalCount += 1;
        stale.push({ lead, days: inertia.daysInactive });
      }
    });

    stale.sort((a, b) => b.days - a.days);

    return {
      staleLeads: stale.map((item) => item.lead),
      warningLeadsCount: warningCount,
      criticalLeadsCount: criticalCount,
    };
  }, [visibleLeadsForUser]);

  // FILTERED LEADS (Aplicando busca por texto, filtro de estágio e filtro de inércia)
  const filteredLeads = useMemo(() => {
    return visibleLeadsForUser.filter((lead) => {
      const matchStage = stageFilter === 'Todos' || lead.estagio === stageFilter;
      if (!matchStage) return false;

      if (inertiaFilter !== 'all') {
        const inertia = getLeadInertia(lead);
        if (inertiaFilter === 'stale' && !inertia.isStale) return false;
        if (inertiaFilter === 'warning' && inertia.level !== 'warning') return false;
        if (inertiaFilter === 'critical' && inertia.level !== 'critical') return false;
      }

      if (!searchQuery.trim()) return true;

      const q = searchQuery.toLowerCase().trim();
      return (
        lead.nome_empresa.toLowerCase().includes(q) ||
        lead.contato_nome.toLowerCase().includes(q) ||
        (lead.email && lead.email.toLowerCase().includes(q)) ||
        (lead.telefone && lead.telefone.toLowerCase().includes(q)) ||
        (lead.vendedor_nome && lead.vendedor_nome.toLowerCase().includes(q)) ||
        (lead.empresa_nome && lead.empresa_nome.toLowerCase().includes(q)) ||
        (lead.motivo_declinio && lead.motivo_declinio.toLowerCase().includes(q)) ||
        (lead.historico_conversa && lead.historico_conversa.toLowerCase().includes(q))
      );
    });
  }, [visibleLeadsForUser, stageFilter, inertiaFilter, searchQuery]);

  // METRICS COMPUTATION (Baseadas nas oportunidades visíveis no funil ativo)
  const stats = useMemo<LeadStats>(() => {
    const totalLeads = visibleLeadsForUser.length;
    const leadsAtivos = visibleLeadsForUser.filter((l) => l.estagio !== 'Perdida').length;

    const valorEmNegociacao = visibleLeadsForUser
      .filter((l) => l.estagio === 'Negociação' || l.estagio === 'Proposta Enviada')
      .reduce((acc, curr) => acc + (Number(curr.valor_proposta) || 0), 0);

    const ganhos = visibleLeadsForUser.filter((l) => l.estagio === 'Ganha');
    const totalFechadoValor = ganhos.reduce(
      (acc, curr) => acc + (Number(curr.valor_proposta) || 0),
      0
    );
    const totalFechadoQtd = ganhos.length;

    const taxaConversao =
      totalLeads > 0 ? Math.round((totalFechadoQtd / totalLeads) * 100) : 0;

    return {
      totalLeads,
      leadsAtivos,
      valorEmNegociacao,
      totalFechadoValor,
      totalFechadoQtd,
      taxaConversao,
    };
  }, [visibleLeadsForUser]);

  return (
    <LeadContext.Provider
      value={{
        leads: visibleLeadsForUser,
        isLoading,
        error,
        tableMissing,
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
        stats,
        filteredLeads,
        selectedEmpresa,
        setSelectedEmpresa,
        availableEmpresas,
        selectedSalesRep,
        setSelectedSalesRep,
        availableSalesReps,
        refreshLeads: fetchLeads,
        createLead,
        updateLead,
        updateLeadStage,
        registerFollowUp,
        deleteLead,
        declineLead,
      }}
    >
      {children}
    </LeadContext.Provider>
  );
};

export function useLeads() {
  const context = useContext(LeadContext);
  if (!context) {
    throw new Error('useLeads deve ser utilizado dentro de LeadProvider');
  }
  return context;
}
