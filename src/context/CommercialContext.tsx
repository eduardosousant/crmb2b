import React, { createContext, useCallback, useContext, useEffect, useMemo, useState } from 'react';
import {
  CommercialProposal,
  CommercialTask,
  DEFAULT_WHATSAPP_TEMPLATES,
  NewCommercialProposalInput,
  NewCommercialTaskInput,
  ProposalStatus,
  WhatsAppTemplate,
} from '../types/commercial';
import { getSupabase } from '../lib/supabase';
import { getTaskUrgency } from '../lib/commercialUtils';
import { useAuth } from './AuthContext';
import { useLeads } from './LeadContext';

const LOCAL_TASKS_KEY = 'crm_commercial_tasks_v1';
const LOCAL_PROPOSALS_KEY = 'crm_commercial_proposals_v1';
const LOCAL_TEMPLATES_KEY = 'crm_whatsapp_templates_v1';

interface CommercialContextType {
  tasks: CommercialTask[];
  proposals: CommercialProposal[];
  templates: WhatsAppTemplate[];
  isLoadingTasks: boolean;
  isLoadingProposals: boolean;
  tasksTableMissing: boolean;
  proposalsTableMissing: boolean;
  overdueTasksCount: number;
  todayTasksCount: number;
  urgentTasksCount: number;
  createTask: (input: NewCommercialTaskInput) => Promise<CommercialTask>;
  updateTask: (id: string, updates: Partial<CommercialTask>) => Promise<void>;
  toggleTaskComplete: (task: CommercialTask, logLeadFollowUp?: boolean) => Promise<void>;
  deleteTask: (id: string) => Promise<void>;
  createProposal: (input: NewCommercialProposalInput) => Promise<CommercialProposal>;
  updateProposal: (id: string, updates: Partial<CommercialProposal>) => Promise<void>;
  updateProposalStatus: (id: string, status: ProposalStatus) => Promise<void>;
  deleteProposal: (id: string) => Promise<void>;
  saveTemplate: (template: Omit<WhatsAppTemplate, 'id'> & { id?: string }) => void;
  deleteTemplate: (id: string) => void;
  resetDefaultTemplates: () => void;
}

const CommercialContext = createContext<CommercialContextType | undefined>(undefined);

function isMissingTableError(err: { code?: string; message?: string } | null): boolean {
  if (!err) return false;
  const msg = (err.message || '').toLowerCase();
  return (
    err.code === '42P01' ||
    err.code === 'PGRST205' ||
    msg.includes('does not exist') ||
    msg.includes('could not find the table') ||
    msg.includes('schema cache')
  );
}

function buildDemoSeedTasks(): CommercialTask[] {
  const now = Date.now();
  const hour = 3600000;
  return [
    {
      id: 'demo-task-1',
      lead_id: '11111111-2222-3333-4444-555555555551',
      lead_nome: 'Logística TransBrasil S.A.',
      titulo: 'Ligar para Roberto Silveira — confirmar assinatura financeira',
      tipo: 'ligacao',
      data_vencimento: new Date(now - 18 * hour).toISOString(),
      prioridade: 'alta',
      status: 'pendente',
      notas: 'Proposta já aprovada tecnicamente; cobrar retorno do financeiro.',
      empresa_nome: 'Grupo Comercial Alpha',
      responsavel_id: 'demo-vendedor-uuid',
      responsavel_nome: 'Lucas Silva',
      created_at: new Date(now - 72 * hour).toISOString(),
    },
    {
      id: 'demo-task-2',
      lead_id: '11111111-2222-3333-4444-555555555552',
      lead_nome: 'Nexus Saúde & Diagnósticos',
      titulo: 'Enviar resumo atualizado no WhatsApp com cronograma de entrega',
      tipo: 'whatsapp',
      data_vencimento: new Date(now + 2 * hour).toISOString(),
      prioridade: 'media',
      status: 'pendente',
      notas: 'Alinhar dúvidas levantadas pelo departamento jurídico.',
      empresa_nome: 'Grupo Comercial Alpha',
      responsavel_id: 'demo-vendedor-uuid',
      responsavel_nome: 'Lucas Silva',
      created_at: new Date(now - 24 * hour).toISOString(),
    },
    {
      id: 'demo-task-3',
      lead_id: '11111111-2222-3333-4444-555555555554',
      lead_nome: 'Vanguard Engenharia e Infraestrutura',
      titulo: 'Visita técnica de diagnóstico e validação de escopo',
      tipo: 'visita',
      data_vencimento: new Date(now + 48 * hour).toISOString(),
      prioridade: 'media',
      status: 'pendente',
      notas: 'Levar tabela comparativa de prazos e checklist técnico.',
      empresa_nome: 'Grupo Comercial Alpha',
      responsavel_id: 'demo-vendedor2-uuid',
      responsavel_nome: 'Beatriz Santos',
      created_at: new Date(now - 12 * hour).toISOString(),
    },
  ];
}

function readLocalJson<T>(key: string, fallback: T): T {
  try {
    const raw = localStorage.getItem(key);
    if (!raw) return fallback;
    return JSON.parse(raw) as T;
  } catch {
    return fallback;
  }
}

function writeLocalJson<T>(key: string, value: T): void {
  try {
    localStorage.setItem(key, JSON.stringify(value));
  } catch (err) {
    console.warn(`Falha ao salvar ${key} localmente:`, err);
  }
}

export const CommercialProvider: React.FC<{ children: React.ReactNode }> = ({ children }) => {
  const { isConfigured, isDemoMode, user, userProfile, isSuperUser, currentRole } = useAuth();
  const { selectedEmpresa, selectedSalesRep, registerFollowUp } = useLeads();

  const [rawTasks, setRawTasks] = useState<CommercialTask[]>([]);
  const [rawProposals, setRawProposals] = useState<CommercialProposal[]>([]);
  const [templates, setTemplates] = useState<WhatsAppTemplate[]>(() => {
    const stored = readLocalJson<WhatsAppTemplate[] | null>(LOCAL_TEMPLATES_KEY, null);
    return stored && stored.length > 0 ? stored : DEFAULT_WHATSAPP_TEMPLATES;
  });

  const [isLoadingTasks, setIsLoadingTasks] = useState(false);
  const [isLoadingProposals, setIsLoadingProposals] = useState(false);
  const [tasksTableMissing, setTasksTableMissing] = useState(false);
  const [proposalsTableMissing, setProposalsTableMissing] = useState(false);

  const loadTasks = useCallback(async () => {
    setIsLoadingTasks(true);
    setTasksTableMissing(false);

    if (isDemoMode || !isConfigured) {
      const local = readLocalJson<CommercialTask[] | null>(LOCAL_TASKS_KEY, null);
      if (!local) {
        const seeded = buildDemoSeedTasks();
        writeLocalJson(LOCAL_TASKS_KEY, seeded);
        setRawTasks(seeded);
      } else {
        setRawTasks(local);
      }
      setIsLoadingTasks(false);
      return;
    }

    const supabase = getSupabase();
    if (!supabase) {
      setRawTasks(readLocalJson<CommercialTask[]>(LOCAL_TASKS_KEY, []));
      setIsLoadingTasks(false);
      return;
    }

    try {
      const { data, error } = await supabase
        .from('tarefas_comerciais')
        .select('*')
        .order('data_vencimento', { ascending: true });

      if (error) {
        if (isMissingTableError(error)) {
          setTasksTableMissing(true);
        }
        setRawTasks(readLocalJson<CommercialTask[]>(LOCAL_TASKS_KEY, []));
      } else if (data) {
        setRawTasks(data as CommercialTask[]);
        writeLocalJson(LOCAL_TASKS_KEY, data as CommercialTask[]);
      }
    } catch {
      setRawTasks(readLocalJson<CommercialTask[]>(LOCAL_TASKS_KEY, []));
    } finally {
      setIsLoadingTasks(false);
    }
  }, [isConfigured, isDemoMode]);

  const loadProposals = useCallback(async () => {
    setIsLoadingProposals(true);
    setProposalsTableMissing(false);

    if (isDemoMode || !isConfigured) {
      setRawProposals(readLocalJson<CommercialProposal[]>(LOCAL_PROPOSALS_KEY, []));
      setIsLoadingProposals(false);
      return;
    }

    const supabase = getSupabase();
    if (!supabase) {
      setRawProposals(readLocalJson<CommercialProposal[]>(LOCAL_PROPOSALS_KEY, []));
      setIsLoadingProposals(false);
      return;
    }

    try {
      const { data, error } = await supabase
        .from('propostas_comerciais')
        .select('*')
        .order('created_at', { ascending: false });

      if (error) {
        if (isMissingTableError(error)) {
          setProposalsTableMissing(true);
        }
        setRawProposals(readLocalJson<CommercialProposal[]>(LOCAL_PROPOSALS_KEY, []));
      } else if (data) {
        setRawProposals(data as CommercialProposal[]);
        writeLocalJson(LOCAL_PROPOSALS_KEY, data as CommercialProposal[]);
      }
    } catch {
      setRawProposals(readLocalJson<CommercialProposal[]>(LOCAL_PROPOSALS_KEY, []));
    } finally {
      setIsLoadingProposals(false);
    }
  }, [isConfigured, isDemoMode]);

  useEffect(() => {
    if (user) {
      loadTasks();
      loadProposals();
    }
  }, [user, loadTasks, loadProposals]);

  // Strict multi-company & RBAC scoping for Tasks
  const tasks = useMemo(() => {
    return rawTasks.filter((task) => {
      if (!isSuperUser) {
        const userCompany = userProfile?.empresa_nome?.trim().toLowerCase();
        const taskCompany = (task.empresa_nome || 'Grupo Comercial Alpha').trim().toLowerCase();
        if (userCompany && taskCompany !== userCompany) return false;
      } else if (selectedEmpresa !== 'todas') {
        const taskCompany = (task.empresa_nome || 'Grupo Comercial Alpha').trim().toLowerCase();
        if (taskCompany !== selectedEmpresa.trim().toLowerCase()) return false;
      }

      if (currentRole === 'vendedor') {
        return (
          task.responsavel_id === user?.id ||
          (userProfile?.nome && task.responsavel_nome === userProfile.nome) ||
          (!task.responsavel_id && !task.responsavel_nome)
        );
      }

      if ((currentRole === 'gestor' || isSuperUser) && selectedSalesRep !== 'todos') {
        return task.responsavel_id === selectedSalesRep;
      }

      return true;
    });
  }, [
    rawTasks,
    isSuperUser,
    userProfile?.empresa_nome,
    userProfile?.nome,
    selectedEmpresa,
    currentRole,
    user?.id,
    selectedSalesRep,
  ]);

  // Strict multi-company & RBAC scoping for Proposals
  const proposals = useMemo(() => {
    return rawProposals.filter((prop) => {
      if (!isSuperUser) {
        const userCompany = userProfile?.empresa_nome?.trim().toLowerCase();
        const propCompany = (prop.empresa_nome || 'Grupo Comercial Alpha').trim().toLowerCase();
        if (userCompany && propCompany !== userCompany) return false;
      } else if (selectedEmpresa !== 'todas') {
        const propCompany = (prop.empresa_nome || 'Grupo Comercial Alpha').trim().toLowerCase();
        if (propCompany !== selectedEmpresa.trim().toLowerCase()) return false;
      }

      if (currentRole === 'vendedor') {
        return (
          prop.vendedor_id === user?.id ||
          (userProfile?.nome && prop.vendedor_nome === userProfile.nome) ||
          (!prop.vendedor_id && !prop.vendedor_nome)
        );
      }

      if ((currentRole === 'gestor' || isSuperUser) && selectedSalesRep !== 'todos') {
        return prop.vendedor_id === selectedSalesRep;
      }

      return true;
    });
  }, [
    rawProposals,
    isSuperUser,
    userProfile?.empresa_nome,
    userProfile?.nome,
    selectedEmpresa,
    currentRole,
    user?.id,
    selectedSalesRep,
  ]);

  const { overdueTasksCount, todayTasksCount, urgentTasksCount } = useMemo(() => {
    let overdue = 0;
    let today = 0;
    tasks.forEach((task) => {
      const urgency = getTaskUrgency(task);
      if (urgency === 'overdue') overdue += 1;
      else if (urgency === 'today') today += 1;
    });
    return {
      overdueTasksCount: overdue,
      todayTasksCount: today,
      urgentTasksCount: overdue + today,
    };
  }, [tasks]);

  const createTask = async (input: NewCommercialTaskInput): Promise<CommercialTask> => {
    const now = new Date().toISOString();
    const resolvedEmpresa =
      input.empresa_nome ||
      userProfile?.empresa_nome ||
      (selectedEmpresa !== 'todas' ? selectedEmpresa : 'Grupo Comercial Alpha');

    const newTask: CommercialTask = {
      ...input,
      id: crypto.randomUUID(),
      empresa_nome: resolvedEmpresa,
      responsavel_id: input.responsavel_id || user?.id,
      responsavel_nome:
        input.responsavel_nome ||
        userProfile?.nome ||
        user?.email?.split('@')[0] ||
        'Comercial',
      created_at: now,
    };

    const supabase = getSupabase();
    if (isDemoMode || !isConfigured || tasksTableMissing || !supabase) {
      const next = [newTask, ...rawTasks];
      setRawTasks(next);
      writeLocalJson(LOCAL_TASKS_KEY, next);
      return newTask;
    }

    const { data, error } = await supabase
      .from('tarefas_comerciais')
      .insert([
        {
          lead_id: newTask.lead_id || null,
          lead_nome: newTask.lead_nome || null,
          titulo: newTask.titulo,
          tipo: newTask.tipo,
          data_vencimento: newTask.data_vencimento,
          prioridade: newTask.prioridade,
          status: newTask.status,
          notas: newTask.notas || null,
          empresa_nome: newTask.empresa_nome,
          responsavel_id: newTask.responsavel_id || null,
          responsavel_nome: newTask.responsavel_nome || null,
        },
      ])
      .select()
      .single();

    if (error || !data) {
      if (isMissingTableError(error)) setTasksTableMissing(true);
      const next = [newTask, ...rawTasks];
      setRawTasks(next);
      writeLocalJson(LOCAL_TASKS_KEY, next);
      return newTask;
    }

    const created = data as CommercialTask;
    const next = [created, ...rawTasks.filter((t) => t.id !== created.id)];
    setRawTasks(next);
    writeLocalJson(LOCAL_TASKS_KEY, next);
    return created;
  };

  const updateTask = async (id: string, updates: Partial<CommercialTask>): Promise<void> => {
    const next = rawTasks.map((t) => (t.id === id ? { ...t, ...updates } : t));
    setRawTasks(next);
    writeLocalJson(LOCAL_TASKS_KEY, next);

    const supabase = getSupabase();
    if (isDemoMode || !isConfigured || tasksTableMissing || !supabase) return;

    const { error } = await supabase.from('tarefas_comerciais').update(updates).eq('id', id);
    if (error && isMissingTableError(error)) {
      setTasksTableMissing(true);
    }
  };

  const toggleTaskComplete = async (
    task: CommercialTask,
    logLeadFollowUp = true
  ): Promise<void> => {
    const completing = task.status !== 'concluida';
    const updates: Partial<CommercialTask> = {
      status: completing ? 'concluida' : 'pendente',
      completed_at: completing ? new Date().toISOString() : undefined,
    };

    await updateTask(task.id, updates);

    if (completing && logLeadFollowUp && task.lead_id) {
      try {
        await registerFollowUp(
          task.lead_id,
          `Tarefa concluída na Agenda: ${task.titulo}${task.notas ? ` (${task.notas})` : ''}`
        );
      } catch (err) {
        console.warn('Não foi possível registrar follow-up automático da tarefa:', err);
      }
    }
  };

  const deleteTask = async (id: string): Promise<void> => {
    const next = rawTasks.filter((t) => t.id !== id);
    setRawTasks(next);
    writeLocalJson(LOCAL_TASKS_KEY, next);

    const supabase = getSupabase();
    if (isDemoMode || !isConfigured || tasksTableMissing || !supabase) return;

    const { error } = await supabase.from('tarefas_comerciais').delete().eq('id', id);
    if (error && isMissingTableError(error)) {
      setTasksTableMissing(true);
    }
  };

  const createProposal = async (
    input: NewCommercialProposalInput
  ): Promise<CommercialProposal> => {
    const now = new Date().toISOString();
    const year = new Date().getFullYear();
    const seq = String(rawProposals.length + 1).padStart(3, '0');
    const numero = `PROP-${year}-${seq}`;

    const resolvedEmpresa =
      input.empresa_nome ||
      userProfile?.empresa_nome ||
      (selectedEmpresa !== 'todas' ? selectedEmpresa : 'Grupo Comercial Alpha');

    const newProp: CommercialProposal = {
      ...input,
      id: crypto.randomUUID(),
      numero,
      empresa_nome: resolvedEmpresa,
      vendedor_id: input.vendedor_id || user?.id,
      vendedor_nome:
        input.vendedor_nome ||
        userProfile?.nome ||
        user?.email?.split('@')[0] ||
        'Comercial',
      created_at: now,
      updated_at: now,
    };

    const supabase = getSupabase();
    if (isDemoMode || !isConfigured || proposalsTableMissing || !supabase) {
      const next = [newProp, ...rawProposals];
      setRawProposals(next);
      writeLocalJson(LOCAL_PROPOSALS_KEY, next);
      return newProp;
    }

    const { data, error } = await supabase
      .from('propostas_comerciais')
      .insert([
        {
          numero: newProp.numero,
          lead_id: newProp.lead_id || null,
          lead_nome: newProp.lead_nome,
          contato_nome: newProp.contato_nome || null,
          contato_telefone: newProp.contato_telefone || null,
          contato_email: newProp.contato_email || null,
          processo_snirh: newProp.processo_snirh || null,
          municipio_uf: newProp.municipio_uf || null,
          vazao_info: newProp.vazao_info || null,
          titulo: newProp.titulo,
          itens: newProp.itens,
          desconto_percentual: newProp.desconto_percentual,
          valor_total: newProp.valor_total,
          validade_dias: newProp.validade_dias,
          prazo_execucao: newProp.prazo_execucao,
          condicoes_pagamento: newProp.condicoes_pagamento,
          observacoes_tecnicas: newProp.observacoes_tecnicas || null,
          status: newProp.status,
          empresa_nome: newProp.empresa_nome,
          vendedor_id: newProp.vendedor_id || null,
          vendedor_nome: newProp.vendedor_nome || null,
        },
      ])
      .select()
      .single();

    if (error || !data) {
      if (isMissingTableError(error)) setProposalsTableMissing(true);
      const next = [newProp, ...rawProposals];
      setRawProposals(next);
      writeLocalJson(LOCAL_PROPOSALS_KEY, next);
      return newProp;
    }

    const created = data as CommercialProposal;
    const next = [created, ...rawProposals.filter((p) => p.id !== created.id)];
    setRawProposals(next);
    writeLocalJson(LOCAL_PROPOSALS_KEY, next);
    return created;
  };

  const updateProposal = async (
    id: string,
    updates: Partial<CommercialProposal>
  ): Promise<void> => {
    const now = new Date().toISOString();
    const next = rawProposals.map((p) =>
      p.id === id ? { ...p, ...updates, updated_at: now } : p
    );
    setRawProposals(next);
    writeLocalJson(LOCAL_PROPOSALS_KEY, next);

    const supabase = getSupabase();
    if (isDemoMode || !isConfigured || proposalsTableMissing || !supabase) return;

    const { error } = await supabase
      .from('propostas_comerciais')
      .update({ ...updates, updated_at: now })
      .eq('id', id);
    if (error && isMissingTableError(error)) {
      setProposalsTableMissing(true);
    }
  };

  const updateProposalStatus = async (id: string, status: ProposalStatus): Promise<void> => {
    await updateProposal(id, { status });
  };

  const deleteProposal = async (id: string): Promise<void> => {
    const next = rawProposals.filter((p) => p.id !== id);
    setRawProposals(next);
    writeLocalJson(LOCAL_PROPOSALS_KEY, next);

    const supabase = getSupabase();
    if (isDemoMode || !isConfigured || proposalsTableMissing || !supabase) return;

    const { error } = await supabase.from('propostas_comerciais').delete().eq('id', id);
    if (error && isMissingTableError(error)) {
      setProposalsTableMissing(true);
    }
  };

  const saveTemplate = (template: Omit<WhatsAppTemplate, 'id'> & { id?: string }) => {
    setTemplates((prev) => {
      let next: WhatsAppTemplate[];
      if (template.id) {
        next = prev.map((t) =>
          t.id === template.id ? { ...t, ...template, id: template.id! } : t
        );
      } else {
        const created: WhatsAppTemplate = {
          ...template,
          id: `tpl-custom-${Date.now()}`,
          custom: true,
        };
        next = [created, ...prev];
      }
      writeLocalJson(LOCAL_TEMPLATES_KEY, next);
      return next;
    });
  };

  const deleteTemplate = (id: string) => {
    setTemplates((prev) => {
      const next = prev.filter((t) => t.id !== id);
      writeLocalJson(LOCAL_TEMPLATES_KEY, next);
      return next;
    });
  };

  const resetDefaultTemplates = () => {
    setTemplates(DEFAULT_WHATSAPP_TEMPLATES);
    writeLocalJson(LOCAL_TEMPLATES_KEY, DEFAULT_WHATSAPP_TEMPLATES);
  };

  return (
    <CommercialContext.Provider
      value={{
        tasks,
        proposals,
        templates,
        isLoadingTasks,
        isLoadingProposals,
        tasksTableMissing,
        proposalsTableMissing,
        overdueTasksCount,
        todayTasksCount,
        urgentTasksCount,
        createTask,
        updateTask,
        toggleTaskComplete,
        deleteTask,
        createProposal,
        updateProposal,
        updateProposalStatus,
        deleteProposal,
        saveTemplate,
        deleteTemplate,
        resetDefaultTemplates,
      }}
    >
      {children}
    </CommercialContext.Provider>
  );
};

export function useCommercial() {
  const ctx = useContext(CommercialContext);
  if (!ctx) {
    throw new Error('useCommercial deve ser utilizado dentro de CommercialProvider');
  }
  return ctx;
}
