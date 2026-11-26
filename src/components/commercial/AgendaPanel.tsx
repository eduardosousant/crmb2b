import React, { useEffect, useMemo, useState } from 'react';
import { Lead } from '../../types';
import {
  CommercialTask,
  TASK_PRIORITY_LABELS,
  TASK_TYPE_LABELS,
  TaskPriority,
  TaskType,
} from '../../types/commercial';
import { useAuth } from '../../context/AuthContext';
import { useLeads } from '../../context/LeadContext';
import { useCommercial } from '../../context/CommercialContext';
import { formatTaskDateTime, getTaskUrgency } from '../../lib/commercialUtils';
import {
  AlertTriangle,
  Calendar,
  CalendarClock,
  CheckCircle2,
  Circle,
  Clock,
  FileCheck2,
  MapPin,
  MessageCircle,
  Phone,
  Plus,
  Search,
  Trash2,
  FileText,
  X,
} from 'lucide-react';

interface AgendaPanelProps {
  preselectedLeadId?: string | null;
  onClearPreselectedLead?: () => void;
  onViewLeadDetails?: (lead: Lead) => void;
}

type AgendaFilter = 'all_pending' | 'overdue' | 'today' | 'week' | 'completed';

function toLocalDateTimeInput(date: Date): string {
  const pad = (n: number) => String(n).padStart(2, '0');
  return `${date.getFullYear()}-${pad(date.getMonth() + 1)}-${pad(date.getDate())}T${pad(
    date.getHours()
  )}:${pad(date.getMinutes())}`;
}

const TASK_TYPE_ICON: Record<TaskType, React.ReactNode> = {
  ligacao: <Phone className="w-3.5 h-3.5 text-slate-500 shrink-0" />,
  whatsapp: <MessageCircle className="w-3.5 h-3.5 text-emerald-600 shrink-0" />,
  visita: <MapPin className="w-3.5 h-3.5 text-sky-600 shrink-0" />,
  proposta: <FileText className="w-3.5 h-3.5 text-amber-600 shrink-0" />,
  documento: <FileCheck2 className="w-3.5 h-3.5 text-slate-600 shrink-0" />,
};

export const AgendaPanel: React.FC<AgendaPanelProps> = ({
  preselectedLeadId,
  onClearPreselectedLead,
  onViewLeadDetails,
}) => {
  const { canEditLeads, currentRole, userProfile } = useAuth();
  const { leads, availableSalesReps } = useLeads();
  const {
    tasks,
    overdueTasksCount,
    todayTasksCount,
    createTask,
    toggleTaskComplete,
    deleteTask,
  } = useCommercial();

  const [filter, setFilter] = useState<AgendaFilter>('all_pending');
  const [search, setSearch] = useState('');
  const [showForm, setShowForm] = useState(false);
  const [logFollowUpOnComplete, setLogFollowUpOnComplete] = useState(true);
  const [isSaving, setIsSaving] = useState(false);

  // Form state
  const defaultDueDate = () => {
    const d = new Date();
    d.setHours(d.getHours() + 2, 0, 0, 0);
    return toLocalDateTimeInput(d);
  };

  const [leadId, setLeadId] = useState('');
  const [titulo, setTitulo] = useState('');
  const [tipo, setTipo] = useState<TaskType>('ligacao');
  const [prioridade, setPrioridade] = useState<TaskPriority>('media');
  const [dueDateInput, setDueDateInput] = useState<string>(defaultDueDate);
  const [notas, setNotas] = useState('');
  const [responsavelId, setResponsavelId] = useState('');
  const [formError, setFormError] = useState<string | null>(null);

  // Pre-fill when launched from LeadDetailModal ("Agendar Tarefa")
  useEffect(() => {
    if (preselectedLeadId) {
      const target = leads.find((l) => l.id === preselectedLeadId);
      if (target) {
        setLeadId(target.id);
        setTitulo(`Retorno comercial — ${target.nome_empresa}`);
        setShowForm(true);
      }
      onClearPreselectedLead?.();
    }
  }, [preselectedLeadId, leads, onClearPreselectedLead]);

  const { weekCount, completedCount } = useMemo(() => {
    const now = Date.now();
    const sevenDaysMs = 7 * 24 * 3600000;
    let week = 0;
    let done = 0;

    tasks.forEach((t) => {
      if (t.status === 'concluida') {
        done += 1;
        return;
      }
      const ts = new Date(t.data_vencimento).getTime();
      if (!Number.isNaN(ts) && ts >= now && ts <= now + sevenDaysMs) {
        week += 1;
      }
    });

    return { weekCount: week, completedCount: done };
  }, [tasks]);

  const filteredTasks = useMemo(() => {
    const now = Date.now();
    const sevenDaysMs = 7 * 24 * 3600000;
    const q = search.trim().toLowerCase();

    return tasks
      .filter((t) => {
        const urgency = getTaskUrgency(t);
        if (filter === 'all_pending' && t.status === 'concluida') return false;
        if (filter === 'overdue' && urgency !== 'overdue') return false;
        if (filter === 'today' && urgency !== 'today') return false;
        if (filter === 'week') {
          if (t.status === 'concluida') return false;
          const ts = new Date(t.data_vencimento).getTime();
          if (Number.isNaN(ts) || ts < now || ts > now + sevenDaysMs) return false;
        }
        if (filter === 'completed' && t.status !== 'concluida') return false;

        if (!q) return true;
        return (
          t.titulo.toLowerCase().includes(q) ||
          (t.lead_nome && t.lead_nome.toLowerCase().includes(q)) ||
          (t.notas && t.notas.toLowerCase().includes(q)) ||
          (t.responsavel_nome && t.responsavel_nome.toLowerCase().includes(q))
        );
      })
      .sort((a, b) => {
        if (a.status !== b.status) return a.status === 'pendente' ? -1 : 1;
        return new Date(a.data_vencimento).getTime() - new Date(b.data_vencimento).getTime();
      });
  }, [tasks, filter, search]);

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setFormError(null);

    if (!titulo.trim()) {
      setFormError('Informe o título da tarefa ou compromisso.');
      return;
    }
    if (!dueDateInput) {
      setFormError('Defina a data e horário de execução.');
      return;
    }

    const linkedLead = leads.find((l) => l.id === leadId);
    const chosenRep = availableSalesReps.find((r) => r.id === responsavelId);

    setIsSaving(true);
    try {
      await createTask({
        lead_id: linkedLead?.id,
        lead_nome: linkedLead?.nome_empresa,
        titulo: titulo.trim(),
        tipo,
        data_vencimento: new Date(dueDateInput).toISOString(),
        prioridade,
        status: 'pendente',
        notas: notas.trim() || undefined,
        empresa_nome: linkedLead?.empresa_nome || userProfile?.empresa_nome,
        responsavel_id: chosenRep?.id,
        responsavel_nome: chosenRep?.nome,
      });
      setTitulo('');
      setNotas('');
      setLeadId('');
      setDueDateInput(defaultDueDate());
      setShowForm(false);
    } finally {
      setIsSaving(false);
    }
  };

  const handleQuickDateOffset = (days: number, hour = 10) => {
    const d = new Date();
    d.setDate(d.getDate() + days);
    d.setHours(hour, 0, 0, 0);
    setDueDateInput(toLocalDateTimeInput(d));
  };

  const handleOpenLinkedLead = (task: CommercialTask) => {
    if (!task.lead_id || !onViewLeadDetails) return;
    const found = leads.find((l) => l.id === task.lead_id);
    if (found) onViewLeadDetails(found);
  };

  return (
    <div className="space-y-5">
      {/* KPI Strip */}
      <div className="grid grid-cols-2 lg:grid-cols-4 gap-3">
        <button
          type="button"
          onClick={() => setFilter('overdue')}
          className={`text-left p-4 rounded-xl border bg-white transition-colors cursor-pointer ${
            filter === 'overdue'
              ? 'border-rose-400 ring-1 ring-rose-300'
              : 'border-slate-200 hover:border-slate-300'
          }`}
        >
          <div className="flex items-center justify-between text-xs font-semibold text-slate-600">
            <span>Atrasadas</span>
            <AlertTriangle className="w-4 h-4 text-rose-600" />
          </div>
          <div className="mt-2 text-2xl font-bold font-mono tabular-nums text-rose-700">
            {overdueTasksCount}
          </div>
          <p className="mt-1 text-[11px] text-slate-500">Ações vencidas pendentes</p>
        </button>

        <button
          type="button"
          onClick={() => setFilter('today')}
          className={`text-left p-4 rounded-xl border bg-white transition-colors cursor-pointer ${
            filter === 'today'
              ? 'border-amber-400 ring-1 ring-amber-300'
              : 'border-slate-200 hover:border-slate-300'
          }`}
        >
          <div className="flex items-center justify-between text-xs font-semibold text-slate-600">
            <span>Para Hoje</span>
            <Clock className="w-4 h-4 text-amber-600" />
          </div>
          <div className="mt-2 text-2xl font-bold font-mono tabular-nums text-amber-700">
            {todayTasksCount}
          </div>
          <p className="mt-1 text-[11px] text-slate-500">Compromissos do dia</p>
        </button>

        <button
          type="button"
          onClick={() => setFilter('week')}
          className={`text-left p-4 rounded-xl border bg-white transition-colors cursor-pointer ${
            filter === 'week'
              ? 'border-sky-400 ring-1 ring-sky-300'
              : 'border-slate-200 hover:border-slate-300'
          }`}
        >
          <div className="flex items-center justify-between text-xs font-semibold text-slate-600">
            <span>Próximos 7 Dias</span>
            <CalendarClock className="w-4 h-4 text-sky-600" />
          </div>
          <div className="mt-2 text-2xl font-bold font-mono tabular-nums text-slate-900">
            {weekCount}
          </div>
          <p className="mt-1 text-[11px] text-slate-500">Retornos programados</p>
        </button>

        <button
          type="button"
          onClick={() => setFilter('completed')}
          className={`text-left p-4 rounded-xl border bg-white transition-colors cursor-pointer ${
            filter === 'completed'
              ? 'border-emerald-400 ring-1 ring-emerald-300'
              : 'border-slate-200 hover:border-slate-300'
          }`}
        >
          <div className="flex items-center justify-between text-xs font-semibold text-slate-600">
            <span>Concluídas</span>
            <CheckCircle2 className="w-4 h-4 text-emerald-600" />
          </div>
          <div className="mt-2 text-2xl font-bold font-mono tabular-nums text-emerald-700">
            {completedCount}
          </div>
          <p className="mt-1 text-[11px] text-slate-500">Atividades finalizadas</p>
        </button>
      </div>

      {/* Toolbar & Actions */}
      <div className="bg-white border border-slate-200 rounded-xl p-4 space-y-4">
        <div className="flex flex-col lg:flex-row lg:items-center justify-between gap-3">
          <div className="flex flex-wrap items-center gap-1 p-1 bg-slate-100 rounded-lg w-fit">
            {(
              [
                { id: 'all_pending', label: 'Pendentes' },
                { id: 'overdue', label: `Atrasadas (${overdueTasksCount})` },
                { id: 'today', label: `Hoje (${todayTasksCount})` },
                { id: 'week', label: '7 Dias' },
                { id: 'completed', label: 'Concluídas' },
              ] as const
            ).map((item) => (
              <button
                key={item.id}
                type="button"
                onClick={() => setFilter(item.id)}
                className={`px-3 py-1.5 text-xs font-semibold rounded-md transition-colors cursor-pointer whitespace-nowrap ${
                  filter === item.id
                    ? 'bg-white text-slate-900 shadow-2xs'
                    : 'text-slate-600 hover:text-slate-900'
                }`}
              >
                {item.label}
              </button>
            ))}
          </div>

          <div className="flex flex-wrap items-center gap-2.5">
            <div className="relative flex-1 sm:w-64 sm:flex-initial">
              <Search className="w-3.5 h-3.5 text-slate-400 absolute left-3 top-1/2 -translate-y-1/2" />
              <input
                type="text"
                value={search}
                onChange={(e) => setSearch(e.target.value)}
                placeholder="Filtrar tarefa ou cliente..."
                className="w-full bg-slate-50 border border-slate-200 focus:bg-white rounded-lg pl-8 pr-3 py-1.5 text-xs text-slate-900 placeholder-slate-400 focus:outline-none focus:ring-2 focus:ring-emerald-500/20 focus:border-emerald-500"
              />
            </div>

            {canEditLeads && (
              <button
                type="button"
                onClick={() => setShowForm((prev) => !prev)}
                className="inline-flex items-center gap-1.5 px-4 py-2 text-xs font-bold text-white bg-emerald-600 hover:bg-emerald-500 rounded-lg transition-colors cursor-pointer whitespace-nowrap"
              >
                {showForm ? <X className="w-3.5 h-3.5" /> : <Plus className="w-3.5 h-3.5" />}
                <span>{showForm ? 'Fechar Formulário' : 'Agendar Tarefa'}</span>
              </button>
            )}
          </div>
        </div>

        {/* Inline Task Creation Form */}
        {showForm && canEditLeads && (
          <form
            onSubmit={handleSubmit}
            className="pt-4 border-t border-slate-200 space-y-4"
          >
            <div className="flex items-center justify-between">
              <h3 className="text-sm font-bold text-slate-900">
                Novo Compromisso / Follow-up Agendado
              </h3>
              <div className="flex items-center gap-1.5 text-[11px]">
                <span className="text-slate-500">Atalhos:</span>
                <button
                  type="button"
                  onClick={() => handleQuickDateOffset(0, Math.min(18, new Date().getHours() + 2))}
                  className="px-2 py-1 rounded-md bg-slate-100 hover:bg-slate-200 text-slate-700 font-semibold cursor-pointer"
                >
                  Hoje
                </button>
                <button
                  type="button"
                  onClick={() => handleQuickDateOffset(1, 9)}
                  className="px-2 py-1 rounded-md bg-slate-100 hover:bg-slate-200 text-slate-700 font-semibold cursor-pointer"
                >
                  Amanhã 09h
                </button>
                <button
                  type="button"
                  onClick={() => handleQuickDateOffset(3, 10)}
                  className="px-2 py-1 rounded-md bg-slate-100 hover:bg-slate-200 text-slate-700 font-semibold cursor-pointer"
                >
                  +3 dias
                </button>
              </div>
            </div>

            {formError && (
              <div className="p-2.5 rounded-lg bg-rose-50 border border-rose-200 text-xs text-rose-800">
                {formError}
              </div>
            )}

            <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-4 gap-3">
              <div className="lg:col-span-2">
                <label className="block text-xs font-semibold text-slate-700 mb-1">
                  Título da Atividade *
                </label>
                <input
                  type="text"
                  required
                  value={titulo}
                  onChange={(e) => setTitulo(e.target.value)}
                  placeholder="Ex: Ligar para apresentar orçamento de renovação da outorga"
                  className="w-full bg-slate-50 border border-slate-200 focus:bg-white rounded-lg px-3 py-2 text-xs text-slate-900 focus:outline-none focus:ring-2 focus:ring-emerald-500/20 focus:border-emerald-500"
                />
              </div>

              <div>
                <label className="block text-xs font-semibold text-slate-700 mb-1">
                  Lead Vinculado (Opcional)
                </label>
                <select
                  value={leadId}
                  onChange={(e) => {
                    setLeadId(e.target.value);
                    const found = leads.find((l) => l.id === e.target.value);
                    if (found && !titulo.trim()) {
                      setTitulo(`Follow-up — ${found.nome_empresa}`);
                    }
                  }}
                  className="w-full bg-slate-50 border border-slate-200 focus:bg-white rounded-lg px-3 py-2 text-xs text-slate-900 focus:outline-none focus:ring-2 focus:ring-emerald-500/20 focus:border-emerald-500"
                >
                  <option value="">Sem vínculo específico</option>
                  {leads.map((l) => (
                    <option key={l.id} value={l.id}>
                      {l.nome_empresa} ({l.estagio})
                    </option>
                  ))}
                </select>
              </div>

              <div>
                <label className="block text-xs font-semibold text-slate-700 mb-1">
                  Data e Horário *
                </label>
                <input
                  type="datetime-local"
                  required
                  value={dueDateInput}
                  onChange={(e) => setDueDateInput(e.target.value)}
                  className="w-full bg-slate-50 border border-slate-200 focus:bg-white rounded-lg px-3 py-2 text-xs font-mono text-slate-900 focus:outline-none focus:ring-2 focus:ring-emerald-500/20 focus:border-emerald-500"
                />
              </div>

              <div>
                <label className="block text-xs font-semibold text-slate-700 mb-1">
                  Tipo de Ação
                </label>
                <select
                  value={tipo}
                  onChange={(e) => setTipo(e.target.value as TaskType)}
                  className="w-full bg-slate-50 border border-slate-200 focus:bg-white rounded-lg px-3 py-2 text-xs text-slate-900 focus:outline-none focus:ring-2 focus:ring-emerald-500/20 focus:border-emerald-500"
                >
                  {(Object.keys(TASK_TYPE_LABELS) as TaskType[]).map((k) => (
                    <option key={k} value={k}>
                      {TASK_TYPE_LABELS[k]}
                    </option>
                  ))}
                </select>
              </div>

              <div>
                <label className="block text-xs font-semibold text-slate-700 mb-1">
                  Prioridade
                </label>
                <select
                  value={prioridade}
                  onChange={(e) => setPrioridade(e.target.value as TaskPriority)}
                  className="w-full bg-slate-50 border border-slate-200 focus:bg-white rounded-lg px-3 py-2 text-xs text-slate-900 focus:outline-none focus:ring-2 focus:ring-emerald-500/20 focus:border-emerald-500"
                >
                  {(Object.keys(TASK_PRIORITY_LABELS) as TaskPriority[]).map((k) => (
                    <option key={k} value={k}>
                      {TASK_PRIORITY_LABELS[k]}
                    </option>
                  ))}
                </select>
              </div>

              {currentRole !== 'vendedor' && availableSalesReps.length > 0 && (
                <div>
                  <label className="block text-xs font-semibold text-slate-700 mb-1">
                    Responsável
                  </label>
                  <select
                    value={responsavelId}
                    onChange={(e) => setResponsavelId(e.target.value)}
                    className="w-full bg-slate-50 border border-slate-200 focus:bg-white rounded-lg px-3 py-2 text-xs text-slate-900 focus:outline-none focus:ring-2 focus:ring-emerald-500/20 focus:border-emerald-500"
                  >
                    <option value="">Eu mesmo ({userProfile?.nome || 'Usuário'})</option>
                    {availableSalesReps.map((rep) => (
                      <option key={rep.id} value={rep.id}>
                        {rep.nome || rep.email}
                      </option>
                    ))}
                  </select>
                </div>
              )}

              <div className={currentRole !== 'vendedor' && availableSalesReps.length > 0 ? '' : 'lg:col-span-2'}>
                <label className="block text-xs font-semibold text-slate-700 mb-1">
                  Observações / Pauta
                </label>
                <input
                  type="text"
                  value={notas}
                  onChange={(e) => setNotas(e.target.value)}
                  placeholder="Ex: Levar orçamento de teste de bombeamento + análise de água"
                  className="w-full bg-slate-50 border border-slate-200 focus:bg-white rounded-lg px-3 py-2 text-xs text-slate-900 focus:outline-none focus:ring-2 focus:ring-emerald-500/20 focus:border-emerald-500"
                />
              </div>
            </div>

            <div className="flex items-center justify-end gap-2">
              <button
                type="button"
                onClick={() => setShowForm(false)}
                className="px-4 py-2 text-xs font-semibold text-slate-600 hover:text-slate-900 bg-slate-100 hover:bg-slate-200 rounded-lg cursor-pointer"
              >
                Cancelar
              </button>
              <button
                type="submit"
                disabled={isSaving}
                className="px-4 py-2 text-xs font-bold text-white bg-emerald-600 hover:bg-emerald-500 rounded-lg cursor-pointer disabled:opacity-50"
              >
                {isSaving ? 'Salvando...' : 'Confirmar Agendamento'}
              </button>
            </div>
          </form>
        )}

        {/* Sync toggle */}
        {canEditLeads && (
          <div className="flex items-center justify-between pt-3 border-t border-slate-100 text-xs text-slate-500">
            <label className="inline-flex items-center gap-2 cursor-pointer select-none">
              <input
                type="checkbox"
                checked={logFollowUpOnComplete}
                onChange={(e) => setLogFollowUpOnComplete(e.target.checked)}
                className="rounded border-slate-300 text-emerald-600 focus:ring-emerald-500"
              />
              <span>
                Ao concluir tarefa vinculada a um lead, registrar follow-up automático e zerar a inércia
              </span>
            </label>
            <span className="font-mono tabular-nums text-[11px] hidden sm:inline">
              {filteredTasks.length} {filteredTasks.length === 1 ? 'item' : 'itens'}
            </span>
          </div>
        )}

        {/* Task List */}
        {filteredTasks.length === 0 ? (
          <div className="py-12 text-center border-t border-slate-100">
            <Calendar className="w-8 h-8 text-slate-300 mx-auto mb-2.5" />
            <p className="text-sm font-bold text-slate-800">
              Nenhuma tarefa encontrada neste filtro
            </p>
            <p className="text-xs text-slate-500 mt-1 max-w-md mx-auto">
              Agende ligações, retornos de proposta e visitas técnicas para manter os leads em movimento e evitar perda por inércia.
            </p>
            {canEditLeads && !showForm && (
              <button
                type="button"
                onClick={() => setShowForm(true)}
                className="mt-4 inline-flex items-center gap-1.5 px-4 py-2 text-xs font-bold text-white bg-emerald-600 hover:bg-emerald-500 rounded-lg cursor-pointer"
              >
                <Plus className="w-3.5 h-3.5" />
                <span>Agendar Primeira Tarefa</span>
              </button>
            )}
          </div>
        ) : (
          <div className="divide-y divide-slate-100 border-t border-slate-100">
            {filteredTasks.map((task) => {
              const urgency = getTaskUrgency(task);
              const isDone = task.status === 'concluida';

              return (
                <div
                  key={task.id}
                  className={`py-3.5 flex flex-col sm:flex-row sm:items-center justify-between gap-3 transition-colors ${
                    isDone ? 'opacity-65' : ''
                  }`}
                >
                  <div className="flex items-start gap-3 min-w-0">
                    <button
                      type="button"
                      disabled={!canEditLeads}
                      onClick={() => toggleTaskComplete(task, logFollowUpOnComplete)}
                      className="mt-0.5 text-slate-400 hover:text-emerald-600 transition-colors cursor-pointer disabled:cursor-not-allowed shrink-0"
                      title={isDone ? 'Reabrir tarefa' : 'Marcar como concluída'}
                    >
                      {isDone ? (
                        <CheckCircle2 className="w-5 h-5 text-emerald-600" />
                      ) : (
                        <Circle className="w-5 h-5" />
                      )}
                    </button>

                    <div className="min-w-0 space-y-1">
                      <div className="flex flex-wrap items-center gap-2">
                        <span
                          className={`text-sm font-semibold ${
                            isDone ? 'line-through text-slate-500' : 'text-slate-900'
                          }`}
                        >
                          {task.titulo}
                        </span>
                      </div>

                      <div className="flex flex-wrap items-center gap-x-2 gap-y-1 text-xs text-slate-500">
                        <span className="inline-flex items-center gap-1 text-slate-700 font-medium">
                          {TASK_TYPE_ICON[task.tipo]}
                          <span>{TASK_TYPE_LABELS[task.tipo]}</span>
                        </span>
                        <span aria-hidden="true">·</span>
                        <span
                          className={`font-semibold ${
                            task.prioridade === 'alta'
                              ? 'text-rose-700'
                              : task.prioridade === 'media'
                              ? 'text-amber-700'
                              : 'text-slate-600'
                          }`}
                        >
                          Prioridade {TASK_PRIORITY_LABELS[task.prioridade]}
                        </span>
                        {task.lead_nome && (
                          <>
                            <span aria-hidden="true">·</span>
                            {task.lead_id && onViewLeadDetails ? (
                              <button
                                type="button"
                                onClick={() => handleOpenLinkedLead(task)}
                                className="font-semibold text-emerald-700 hover:text-emerald-800 hover:underline cursor-pointer"
                              >
                                {task.lead_nome}
                              </button>
                            ) : (
                              <span className="font-medium text-slate-700">{task.lead_nome}</span>
                            )}
                          </>
                        )}
                        {task.responsavel_nome && (
                          <>
                            <span aria-hidden="true">·</span>
                            <span>{task.responsavel_nome}</span>
                          </>
                        )}
                      </div>

                      {task.notas && (
                        <p className="text-xs text-slate-500 leading-relaxed">{task.notas}</p>
                      )}
                    </div>
                  </div>

                  <div className="flex items-center justify-between sm:justify-end gap-3 pl-8 sm:pl-0 shrink-0">
                    <div className="text-left sm:text-right">
                      <div
                        className={`text-xs font-mono tabular-nums font-semibold ${
                          urgency === 'overdue'
                            ? 'text-rose-700'
                            : urgency === 'today'
                            ? 'text-amber-700'
                            : urgency === 'completed'
                            ? 'text-emerald-700'
                            : 'text-slate-700'
                        }`}
                      >
                        {formatTaskDateTime(task.data_vencimento)}
                      </div>
                      <div
                        className={`text-[11px] font-semibold ${
                          urgency === 'overdue'
                            ? 'text-rose-600'
                            : urgency === 'today'
                            ? 'text-amber-600'
                            : urgency === 'completed'
                            ? 'text-emerald-600'
                            : 'text-slate-400'
                        }`}
                      >
                        {urgency === 'overdue'
                          ? 'Atrasada'
                          : urgency === 'today'
                          ? 'Vence hoje'
                          : urgency === 'completed'
                          ? 'Concluída'
                          : 'Agendada'}
                      </div>
                    </div>

                    {canEditLeads && (
                      <button
                        type="button"
                        onClick={() => deleteTask(task.id)}
                        className="p-1.5 text-slate-400 hover:text-rose-600 hover:bg-rose-50 rounded-lg transition-colors cursor-pointer"
                        title="Excluir tarefa"
                      >
                        <Trash2 className="w-4 h-4" />
                      </button>
                    )}
                  </div>
                </div>
              );
            })}
          </div>
        )}
      </div>
    </div>
  );
};
