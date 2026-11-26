import React from 'react';
import {
  BRAZILIAN_UFS,
  OutorgasFilters,
  OutorgaStatusFilter,
} from '../../types/outorgas';
import {
  Search,
  RotateCcw,
  MapPin,
  Droplets,
  CalendarClock,
  SlidersHorizontal,
  Loader2,
} from 'lucide-react';

interface OutorgasFilterPanelProps {
  draftFilters: OutorgasFilters;
  onChangeDraft: (next: OutorgasFilters) => void;
  onApply: () => void;
  onReset: () => void;
  finalidades: string[];
  isLoading: boolean;
  isLoadingFinalidades: boolean;
  activeWhereClause?: string;
}

const STATUS_OPTIONS: { value: OutorgaStatusFilter; label: string }[] = [
  { value: 'all', label: 'Todas' },
  { value: 'expired', label: 'Vencidas' },
  { value: 'expiring_90', label: 'Próx. 90 dias' },
  { value: 'expiring_180', label: 'Próx. 180 dias' },
  { value: 'valid', label: 'Vigentes' },
];

export const OutorgasFilterPanel: React.FC<OutorgasFilterPanelProps> = ({
  draftFilters,
  onChangeDraft,
  onApply,
  onReset,
  finalidades,
  isLoading,
  isLoadingFinalidades,
}) => {
  const handleSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    onApply();
  };

  return (
    <form
      onSubmit={handleSubmit}
      className="bg-white border border-slate-200/90 rounded-2xl p-4 sm:p-5 shadow-xs space-y-4"
    >
      {/* Top Row: Section Heading & Primary Actions */}
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3 pb-3 border-b border-slate-100">
        <div className="flex items-center gap-2.5 min-w-0">
          <div className="w-9 h-9 rounded-xl bg-emerald-50 border border-emerald-200/80 text-emerald-700 flex items-center justify-center shrink-0">
            <SlidersHorizontal className="w-4 h-4" />
          </div>
          <div className="min-w-0">
            <h2 className="text-sm font-bold text-slate-900 truncate">
              Filtros de Consulta — Outorgas Subterrâneas (ANA / SNIRH)
            </h2>
            <p className="text-xs text-slate-500 truncate">
              Consulte poços tubulares e outorgas estaduais por UF, município, finalidade e vencimento
            </p>
          </div>
        </div>

        <div className="flex items-center gap-2 shrink-0">
          <button
            type="button"
            onClick={onReset}
            disabled={isLoading}
            className="flex-1 sm:flex-initial inline-flex items-center justify-center gap-1.5 px-3.5 py-2 text-xs font-semibold text-slate-600 hover:text-slate-900 bg-slate-100 hover:bg-slate-200/80 rounded-xl transition-colors cursor-pointer disabled:opacity-50 whitespace-nowrap"
          >
            <RotateCcw className="w-3.5 h-3.5" />
            <span>Limpar</span>
          </button>

          <button
            type="submit"
            disabled={isLoading}
            className="flex-1 sm:flex-initial inline-flex items-center justify-center gap-1.5 px-4 py-2 text-xs font-bold text-white bg-emerald-600 hover:bg-emerald-500 rounded-xl transition-colors shadow-xs cursor-pointer disabled:opacity-60 whitespace-nowrap"
          >
            {isLoading ? (
              <Loader2 className="w-3.5 h-3.5 animate-spin" />
            ) : (
              <Search className="w-3.5 h-3.5" />
            )}
            <span>Buscar / Aplicar Filtros</span>
          </button>
        </div>
      </div>

      {/* Main Filter Fields Grid */}
      <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-3">
        {/* 1. Estado (UF) */}
        <div>
          <label
            htmlFor="snirh-uf"
            className="block text-xs font-semibold text-slate-700 mb-1.5"
          >
            Estado (UF)
          </label>
          <div className="relative">
            <MapPin className="w-3.5 h-3.5 text-slate-400 absolute left-3 top-1/2 -translate-y-1/2 pointer-events-none" />
            <select
              id="snirh-uf"
              value={draftFilters.uf}
              onChange={(e) =>
                onChangeDraft({
                  ...draftFilters,
                  uf: e.target.value,
                })
              }
              className="w-full bg-slate-50 hover:bg-slate-100/70 focus:bg-white border border-slate-200 rounded-xl pl-8 pr-3 py-2 text-xs font-semibold text-slate-900 focus:outline-none focus:ring-2 focus:ring-emerald-500/20 focus:border-emerald-500 transition-colors cursor-pointer"
            >
              <option value="TODOS">Todos os Estados (Brasil)</option>
              {BRAZILIAN_UFS.map((uf) => (
                <option key={uf} value={uf}>
                  {uf === 'MT' ? 'MT — Mato Grosso' : uf}
                </option>
              ))}
            </select>
          </div>
        </div>

        {/* 2. Município */}
        <div>
          <label
            htmlFor="snirh-municipio"
            className="block text-xs font-semibold text-slate-700 mb-1.5"
          >
            Município
          </label>
          <input
            id="snirh-municipio"
            type="text"
            value={draftFilters.municipio}
            onChange={(e) =>
              onChangeDraft({
                ...draftFilters,
                municipio: e.target.value,
              })
            }
            placeholder="Ex: Cuiabá, Sinop, Rondonópolis..."
            className="w-full bg-slate-50 hover:bg-slate-100/70 focus:bg-white border border-slate-200 rounded-xl px-3 py-2 text-xs text-slate-900 placeholder-slate-400 focus:outline-none focus:ring-2 focus:ring-emerald-500/20 focus:border-emerald-500 transition-colors"
          />
        </div>

        {/* 3. Finalidade / Uso */}
        <div>
          <label
            htmlFor="snirh-finalidade"
            className="block text-xs font-semibold text-slate-700 mb-1.5"
          >
            Finalidade / Uso
          </label>
          <div className="relative">
            <Droplets className="w-3.5 h-3.5 text-slate-400 absolute left-3 top-1/2 -translate-y-1/2 pointer-events-none" />
            <select
              id="snirh-finalidade"
              value={draftFilters.finalidade}
              onChange={(e) =>
                onChangeDraft({
                  ...draftFilters,
                  finalidade: e.target.value,
                })
              }
              disabled={isLoadingFinalidades}
              className="w-full bg-slate-50 hover:bg-slate-100/70 focus:bg-white border border-slate-200 rounded-xl pl-8 pr-3 py-2 text-xs font-medium text-slate-900 focus:outline-none focus:ring-2 focus:ring-emerald-500/20 focus:border-emerald-500 transition-colors cursor-pointer disabled:opacity-60"
            >
              <option value="TODAS">Todas as Finalidades</option>
              {finalidades.map((fin) => (
                <option key={fin} value={fin}>
                  {fin}
                </option>
              ))}
            </select>
          </div>
        </div>

        {/* 5. Busca Livre */}
        <div>
          <label
            htmlFor="snirh-busca-livre"
            className="block text-xs font-semibold text-slate-700 mb-1.5"
          >
            Busca Livre (Requerente, Processo ou CNARH)
          </label>
          <div className="relative">
            <Search className="w-3.5 h-3.5 text-slate-400 absolute left-3 top-1/2 -translate-y-1/2 pointer-events-none" />
            <input
              id="snirh-busca-livre"
              type="text"
              value={draftFilters.buscaLivre}
              onChange={(e) =>
                onChangeDraft({
                  ...draftFilters,
                  buscaLivre: e.target.value,
                })
              }
              placeholder="Nome, fazenda, CNPJ, ato ou CNARH..."
              className="w-full bg-slate-50 hover:bg-slate-100/70 focus:bg-white border border-slate-200 rounded-xl pl-8 pr-3 py-2 text-xs text-slate-900 placeholder-slate-400 focus:outline-none focus:ring-2 focus:ring-emerald-500/20 focus:border-emerald-500 transition-colors"
            />
          </div>
        </div>
      </div>

      {/* 4. Status de Vencimento da Outorga (Quick Segmented Control) */}
      <div className="pt-2 border-t border-slate-100 flex flex-col sm:flex-row sm:items-center justify-between gap-2.5">
        <div className="flex items-center gap-1.5 text-xs font-semibold text-slate-600 shrink-0">
          <CalendarClock className="w-3.5 h-3.5 text-slate-400" />
          <span>Status de Vencimento:</span>
        </div>

        <div className="flex items-center gap-1.5 overflow-x-auto pb-1 sm:pb-0 sm:flex-wrap">
          {STATUS_OPTIONS.map((opt) => {
            const isSelected = draftFilters.status === opt.value;
            let activeStyle = 'bg-slate-900 text-white shadow-xs';
            let idleStyle = 'bg-slate-100 text-slate-600 hover:bg-slate-200/80 hover:text-slate-900';

            if (opt.value === 'expired') {
              activeStyle = 'bg-rose-600 text-white shadow-xs';
              idleStyle = 'bg-rose-50 text-rose-800 border border-rose-200/80 hover:bg-rose-100';
            } else if (opt.value === 'expiring_90' || opt.value === 'expiring_180') {
              activeStyle = 'bg-amber-600 text-white shadow-xs';
              idleStyle = 'bg-amber-50 text-amber-900 border border-amber-200/80 hover:bg-amber-100';
            } else if (opt.value === 'valid') {
              activeStyle = 'bg-emerald-600 text-white shadow-xs';
              idleStyle = 'bg-emerald-50 text-emerald-800 border border-emerald-200/80 hover:bg-emerald-100';
            }

            return (
              <button
                key={opt.value}
                type="button"
                onClick={() =>
                  onChangeDraft({
                    ...draftFilters,
                    status: opt.value,
                  })
                }
                className={`px-3 py-1.5 text-xs font-semibold rounded-lg transition-colors cursor-pointer whitespace-nowrap shrink-0 ${
                  isSelected ? activeStyle : idleStyle
                }`}
              >
                {opt.label}
              </button>
            );
          })}
        </div>
      </div>
    </form>
  );
};
