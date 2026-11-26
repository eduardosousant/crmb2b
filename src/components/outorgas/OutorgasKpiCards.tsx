import React from 'react';
import { OutorgaWellRecord } from '../../types/outorgas';
import { Droplets, AlertTriangle, Clock, Database } from 'lucide-react';

interface OutorgasKpiCardsProps {
  records: OutorgaWellRecord[];
  totalServerCount: number | null;
  loadedRawCount: number;
  hasStatusFilter: boolean;
  isLoading: boolean;
}

export const OutorgasKpiCards: React.FC<OutorgasKpiCardsProps> = ({
  records,
  totalServerCount,
  loadedRawCount,
  hasStatusFilter,
  isLoading,
}) => {
  const expiredCount = records.filter((r) => r.status === 'expired').length;
  const expiring90Count = records.filter((r) => r.status === 'expiring_90').length;
  const expiring180Count = records.filter(
    (r) => r.status === 'expiring_90' || r.status === 'expiring_180'
  ).length;

  const totalVazao = records.reduce((acc, r) => acc + (r.vazao ?? 0), 0);
  const wellsWithVazao = records.filter((r) => r.vazao !== null && r.vazao > 0).length;
  const avgVazao = wellsWithVazao > 0 ? totalVazao / wellsWithVazao : 0;

  const formatNumber = (val: number) =>
    new Intl.NumberFormat('pt-BR').format(val);

  const formatDecimal = (val: number) =>
    new Intl.NumberFormat('pt-BR', {
      minimumFractionDigits: 2,
      maximumFractionDigits: 2,
    }).format(val);

  if (isLoading && records.length === 0) {
    return (
      <div className="grid grid-cols-2 lg:grid-cols-4 gap-3 sm:gap-4">
        {[0, 1, 2, 3].map((idx) => (
          <div
            key={idx}
            className="bg-white border border-slate-200/90 rounded-2xl p-4 sm:p-5 shadow-xs animate-pulse"
          >
            <div className="flex items-center justify-between mb-3">
              <div className="h-3.5 w-28 bg-slate-200 rounded" />
              <div className="w-8 h-8 rounded-lg bg-slate-100" />
            </div>
            <div className="h-7 w-24 bg-slate-200 rounded mb-2" />
            <div className="h-3 w-36 bg-slate-100 rounded" />
          </div>
        ))}
      </div>
    );
  }

  return (
    <div className="grid grid-cols-2 lg:grid-cols-4 gap-3 sm:gap-4">
      {/* 1. Total de Poços Encontrados */}
      <div className="bg-white border border-slate-200/90 rounded-2xl p-3.5 sm:p-5 flex flex-col justify-between shadow-xs">
        <div className="flex items-center justify-between gap-2 mb-2.5">
          <span className="text-xs font-semibold text-slate-700 truncate">
            Poços Encontrados
          </span>
          <div className="w-8 h-8 rounded-lg bg-sky-50 text-sky-600 flex items-center justify-center shrink-0">
            <Database className="w-4 h-4" />
          </div>
        </div>
        <div className="flex flex-wrap items-baseline gap-2">
          <span className="text-xl sm:text-2xl font-bold tracking-tight text-slate-900 font-mono tabular-nums">
            {hasStatusFilter
              ? formatNumber(records.length)
              : totalServerCount !== null
              ? formatNumber(totalServerCount)
              : formatNumber(records.length)}
          </span>
          {!hasStatusFilter && totalServerCount !== null && totalServerCount > records.length && (
            <span className="text-[11px] text-slate-500 font-mono tabular-nums">
              ({records.length} na página)
            </span>
          )}
        </div>
        <p className="mt-2 text-[11px] sm:text-xs text-slate-500 truncate">
          {hasStatusFilter
            ? `Filtrados de ${formatNumber(loadedRawCount)} analisados`
            : 'Total no filtro da base SNIRH'}
        </p>
      </div>

      {/* 2. Outorgas Vencidas (Destaque Vermelho) */}
      <div className="bg-white border border-rose-200/90 rounded-2xl p-3.5 sm:p-5 flex flex-col justify-between shadow-xs">
        <div className="flex items-center justify-between gap-2 mb-2.5">
          <span className="text-xs font-semibold text-rose-900 truncate">
            Outorgas Vencidas
          </span>
          <div className="w-8 h-8 rounded-lg bg-rose-50 text-rose-600 flex items-center justify-center shrink-0">
            <AlertTriangle className="w-4 h-4" />
          </div>
        </div>
        <div className="flex flex-wrap items-baseline gap-2">
          <span className="text-xl sm:text-2xl font-bold tracking-tight text-rose-700 font-mono tabular-nums">
            {formatNumber(expiredCount)}
          </span>
          <span className="text-[11px] text-rose-600/90 font-mono tabular-nums font-semibold">
            {records.length > 0 ? `${Math.round((expiredCount / records.length) * 100)}%` : '0%'}
          </span>
        </div>
        <p className="mt-2 text-[11px] sm:text-xs text-slate-500 truncate">
          Validade expirada no lote exibido
        </p>
      </div>

      {/* 3. A Vencer em até 180 dias (Destaque Âmbar) */}
      <div className="bg-white border border-amber-200/90 rounded-2xl p-3.5 sm:p-5 flex flex-col justify-between shadow-xs">
        <div className="flex items-center justify-between gap-2 mb-2.5">
          <span className="text-xs font-semibold text-amber-900 truncate">
            A Vencer (até 180d)
          </span>
          <div className="w-8 h-8 rounded-lg bg-amber-50 text-amber-600 flex items-center justify-center shrink-0">
            <Clock className="w-4 h-4" />
          </div>
        </div>
        <div className="flex flex-wrap items-baseline gap-2">
          <span className="text-xl sm:text-2xl font-bold tracking-tight text-amber-700 font-mono tabular-nums">
            {formatNumber(expiring180Count)}
          </span>
          <span className="text-[11px] text-amber-700 font-mono tabular-nums">
            {expiring90Count} em ≤ 90d
          </span>
        </div>
        <p className="mt-2 text-[11px] sm:text-xs text-slate-500 truncate">
          Oportunidades de renovação próxima
        </p>
      </div>

      {/* 4. Vazão Total Outorgada */}
      <div className="bg-white border border-slate-200/90 rounded-2xl p-3.5 sm:p-5 flex flex-col justify-between shadow-xs">
        <div className="flex items-center justify-between gap-2 mb-2.5">
          <span className="text-xs font-semibold text-slate-700 truncate">
            Vazão Total Outorgada
          </span>
          <div className="w-8 h-8 rounded-lg bg-emerald-50 text-emerald-600 flex items-center justify-center shrink-0">
            <Droplets className="w-4 h-4" />
          </div>
        </div>
        <div className="min-w-0">
          <span className="text-lg sm:text-2xl font-bold tracking-tight text-emerald-700 font-mono tabular-nums block truncate">
            {formatDecimal(totalVazao)} <span className="text-xs sm:text-sm font-semibold">m³/h</span>
          </span>
        </div>
        <p className="mt-2 text-[11px] sm:text-xs text-slate-500 truncate font-mono tabular-nums">
          Média: {formatDecimal(avgVazao)} m³/h ({wellsWithVazao} poços)
        </p>
      </div>
    </div>
  );
};
