import React from 'react';
import { useLeads } from '../context/LeadContext';
import { formatBRL } from '../lib/utils';
import { Users, TrendingUp, CheckCircle2, PieChart } from 'lucide-react';

export const MetricCards: React.FC = () => {
  const { stats, leads } = useLeads();

  const totalGeralVolume = leads.reduce(
    (acc, lead) => acc + (Number(lead.valor_proposta) || 0),
    0
  );

  return (
    <div className="grid grid-cols-2 lg:grid-cols-4 gap-2.5 sm:gap-4 mb-5 sm:mb-6">
      {/* 1. Total de Leads Ativos */}
      <div className="bg-white border border-slate-200/90 rounded-2xl p-3.5 sm:p-4.5 flex flex-col justify-between shadow-xs hover:border-slate-300 transition-colors">
        <div className="flex items-center justify-between text-slate-500 text-xs mb-2 sm:mb-3 gap-1">
          <span className="font-semibold text-slate-700 truncate">Leads Ativos</span>
          <div className="w-7 h-7 sm:w-8 sm:h-8 rounded-lg bg-sky-50 text-sky-600 flex items-center justify-center shrink-0">
            <Users className="w-3.5 h-3.5 sm:w-4 sm:h-4" />
          </div>
        </div>
        <div className="flex flex-wrap items-baseline gap-1.5 sm:gap-2">
          <span className="text-lg sm:text-2xl font-bold tracking-tight text-slate-900 font-mono tabular-nums">
            {stats.leadsAtivos}
          </span>
          <span className="text-[11px] sm:text-xs text-slate-500">
            de {stats.totalLeads}
          </span>
        </div>
        <div className="mt-1.5 sm:mt-2 text-[11px] sm:text-xs text-slate-500 line-clamp-1">
          Em prospecção ou negociação
        </div>
      </div>

      {/* 2. Valor Total em Negociação */}
      <div className="bg-white border border-slate-200/90 rounded-2xl p-3.5 sm:p-4.5 flex flex-col justify-between shadow-xs hover:border-slate-300 transition-colors">
        <div className="flex items-center justify-between text-slate-500 text-xs mb-2 sm:mb-3 gap-1">
          <span className="font-semibold text-slate-700 truncate">Em Negociação</span>
          <div className="w-7 h-7 sm:w-8 sm:h-8 rounded-lg bg-indigo-50 text-indigo-600 flex items-center justify-center shrink-0">
            <TrendingUp className="w-3.5 h-3.5 sm:w-4 sm:h-4" />
          </div>
        </div>
        <div className="min-w-0">
          <span className="text-base sm:text-2xl font-bold tracking-tight text-slate-900 font-mono tabular-nums block truncate">
            {formatBRL(stats.valorEmNegociacao)}
          </span>
        </div>
        <div className="mt-1.5 sm:mt-2 text-[11px] sm:text-xs text-slate-500 line-clamp-1">
          Propostas enviadas e ativas
        </div>
      </div>

      {/* 3. Total Fechado (Ganha) */}
      <div className="bg-white border border-slate-200/90 rounded-2xl p-3.5 sm:p-4.5 flex flex-col justify-between shadow-xs hover:border-slate-300 transition-colors">
        <div className="flex items-center justify-between text-slate-500 text-xs mb-2 sm:mb-3 gap-1">
          <span className="font-semibold text-slate-700 truncate">Total Fechado</span>
          <div className="w-7 h-7 sm:w-8 sm:h-8 rounded-lg bg-emerald-50 text-emerald-600 flex items-center justify-center shrink-0">
            <CheckCircle2 className="w-3.5 h-3.5 sm:w-4 sm:h-4" />
          </div>
        </div>
        <div className="min-w-0">
          <span className="text-base sm:text-2xl font-bold tracking-tight text-emerald-600 font-mono tabular-nums block truncate">
            {formatBRL(stats.totalFechadoValor)}
          </span>
        </div>
        <div className="mt-1.5 sm:mt-2 text-[11px] sm:text-xs text-slate-500 flex flex-wrap items-center gap-1">
          <span className="font-mono tabular-nums text-slate-800 font-medium">
            {stats.totalFechadoQtd} {stats.totalFechadoQtd === 1 ? 'ganho' : 'ganhos'}
          </span>
          <span className="text-slate-300">·</span>
          <span className="font-mono tabular-nums text-emerald-600 font-medium">
            {stats.taxaConversao}%
          </span>
        </div>
      </div>

      {/* 4. Volume Global do Pipeline */}
      <div className="bg-white border border-slate-200/90 rounded-2xl p-3.5 sm:p-4.5 flex flex-col justify-between shadow-xs hover:border-slate-300 transition-colors">
        <div className="flex items-center justify-between text-slate-500 text-xs mb-2 sm:mb-3 gap-1">
          <span className="font-semibold text-slate-700 truncate">Volume Total</span>
          <div className="w-7 h-7 sm:w-8 sm:h-8 rounded-lg bg-amber-50 text-amber-600 flex items-center justify-center shrink-0">
            <PieChart className="w-3.5 h-3.5 sm:w-4 sm:h-4" />
          </div>
        </div>
        <div className="min-w-0">
          <span className="text-base sm:text-2xl font-bold tracking-tight text-slate-900 font-mono tabular-nums block truncate">
            {formatBRL(totalGeralVolume)}
          </span>
        </div>
        <div className="mt-1.5 sm:mt-2 text-[11px] sm:text-xs text-slate-500 line-clamp-1">
          Acumulado de todas etapas
        </div>
      </div>
    </div>
  );
};
