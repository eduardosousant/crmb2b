import React, { useEffect, useMemo, useState } from 'react';
import { OutorgaExpirationStatus, OutorgaWellRecord } from '../../types/outorgas';
import { UserProfile } from '../../types';
import { formatCoord, formatVazao, getGoogleMapsUrl } from '../../lib/snirhApi';
import {
  Download,
  Eye,
  MapPin,
  ExternalLink,
  ChevronLeft,
  ChevronRight,
  AlertTriangle,
  Clock,
  CheckCircle2,
  HelpCircle,
  Table2,
  UserPlus,
  Users,
  Loader2,
  X,
} from 'lucide-react';

interface OutorgasTableProps {
  records: OutorgaWellRecord[];
  isLoading: boolean;
  currentPage: number;
  pageSize: number;
  totalServerCount: number | null;
  hasNextPage: boolean;
  hasStatusFilter: boolean;
  onPageChange: (nextPage: number) => void;
  onViewDetails: (record: OutorgaWellRecord) => void;
  onFocusOnMap: (record: OutorgaWellRecord) => void;
  onExportCsv: () => void;
  onProspectWell?: (record: OutorgaWellRecord) => void;
  onBulkProspectWells?: (
    records: OutorgaWellRecord[],
    assignedRep?: { id?: string; nome?: string }
  ) => Promise<void>;
  availableSalesReps?: UserProfile[];
  canAssignRep?: boolean;
  prospectedWellKeys?: Set<string>;
  onOpenProspectedLead?: (record: OutorgaWellRecord) => void;
}

function renderStatusBadge(status: OutorgaExpirationStatus, daysUntil: number | null) {
  if (status === 'expired') {
    const overdue = daysUntil !== null ? Math.abs(daysUntil) : null;
    return (
      <span className="inline-flex items-center gap-1 px-2 py-0.5 rounded-md text-[11px] font-bold bg-rose-50 text-rose-800 border border-rose-200 whitespace-nowrap">
        <AlertTriangle className="w-3 h-3 text-rose-600 shrink-0" />
        <span>Vencida</span>
        {overdue !== null && (
          <span className="font-mono tabular-nums text-[10px] opacity-80">({overdue}d)</span>
        )}
      </span>
    );
  }
  if (status === 'expiring_90' || status === 'expiring_180') {
    return (
      <span className="inline-flex items-center gap-1 px-2 py-0.5 rounded-md text-[11px] font-bold bg-amber-50 text-amber-900 border border-amber-200 whitespace-nowrap">
        <Clock className="w-3 h-3 text-amber-600 shrink-0" />
        <span>Alerta</span>
        {daysUntil !== null && (
          <span className="font-mono tabular-nums text-[10px] opacity-85">({daysUntil}d)</span>
        )}
      </span>
    );
  }
  if (status === 'valid') {
    return (
      <span className="inline-flex items-center gap-1 px-2 py-0.5 rounded-md text-[11px] font-bold bg-emerald-50 text-emerald-800 border border-emerald-200 whitespace-nowrap">
        <CheckCircle2 className="w-3 h-3 text-emerald-600 shrink-0" />
        <span>Vigente</span>
      </span>
    );
  }
  return (
    <span className="inline-flex items-center gap-1 px-2 py-0.5 rounded-md text-[11px] font-semibold bg-slate-100 text-slate-600 border border-slate-200 whitespace-nowrap">
      <HelpCircle className="w-3 h-3 text-slate-400 shrink-0" />
      <span>Sem data</span>
    </span>
  );
}

export const OutorgasTable: React.FC<OutorgasTableProps> = ({
  records,
  isLoading,
  currentPage,
  pageSize,
  totalServerCount,
  hasNextPage,
  hasStatusFilter,
  onPageChange,
  onViewDetails,
  onFocusOnMap,
  onExportCsv,
  onProspectWell,
  onBulkProspectWells,
  availableSalesReps = [],
  canAssignRep = false,
  prospectedWellKeys,
  onOpenProspectedLead,
}) => {
  const [selectedIds, setSelectedIds] = useState<Set<string>>(new Set());
  const [assignedRepId, setAssignedRepId] = useState<string>('');
  const [isBulkSending, setIsBulkSending] = useState(false);

  // Clear selection when page or records change
  useEffect(() => {
    setSelectedIds(new Set());
  }, [records, currentPage]);

  const eligibleRecords = useMemo(
    () =>
      records.filter((r) => !prospectedWellKeys?.has(r.codigoProcesso.toUpperCase())),
    [records, prospectedWellKeys]
  );

  const selectedRecords = useMemo(
    () => eligibleRecords.filter((r) => selectedIds.has(r.id)),
    [eligibleRecords, selectedIds]
  );

  const allEligibleSelected =
    eligibleRecords.length > 0 && selectedRecords.length === eligibleRecords.length;

  const toggleRecordSelection = (id: string) => {
    setSelectedIds((prev) => {
      const next = new Set(prev);
      if (next.has(id)) next.delete(id);
      else next.add(id);
      return next;
    });
  };

  const toggleSelectAllEligible = () => {
    if (allEligibleSelected) {
      setSelectedIds(new Set());
    } else {
      setSelectedIds(new Set(eligibleRecords.map((r) => r.id)));
    }
  };

  const handleConfirmBulkProspect = async () => {
    if (!onBulkProspectWells || selectedRecords.length === 0) return;
    const rep = availableSalesReps.find((u) => u.id === assignedRepId);
    setIsBulkSending(true);
    try {
      await onBulkProspectWells(
        selectedRecords,
        rep ? { id: rep.id, nome: rep.nome || rep.email } : undefined
      );
      setSelectedIds(new Set());
    } finally {
      setIsBulkSending(false);
    }
  };

  const totalPages =
    !hasStatusFilter && totalServerCount !== null
      ? Math.max(1, Math.ceil(totalServerCount / pageSize))
      : null;

  const canBulkSelect = Boolean(onBulkProspectWells);

  return (
    <section className="bg-white border border-slate-200/90 rounded-2xl overflow-hidden shadow-xs">
      {/* Header Toolbar */}
      <div className="px-4 sm:px-5 py-3.5 border-b border-slate-100 flex flex-col sm:flex-row sm:items-center justify-between gap-3">
        <div className="flex items-center gap-2.5 min-w-0">
          <div className="w-8 h-8 rounded-lg bg-slate-100 text-slate-700 flex items-center justify-center shrink-0">
            <Table2 className="w-4 h-4" />
          </div>
          <div className="min-w-0">
            <h3 className="text-sm font-bold text-slate-900 truncate">
              Tabela Detalhada de Outorgas e Poços
            </h3>
            <p className="text-xs text-slate-500 truncate">
              Exibindo{' '}
              <strong className="font-mono tabular-nums text-slate-800">{records.length}</strong>{' '}
              registros
              {!hasStatusFilter && totalServerCount !== null && (
                <>
                  {' '}
                  · Página{' '}
                  <strong className="font-mono tabular-nums text-slate-800">
                    {currentPage + 1}
                  </strong>
                  {totalPages && (
                    <>
                      {' '}
                      de <strong className="font-mono tabular-nums">{totalPages}</strong>
                    </>
                  )}
                </>
              )}
            </p>
          </div>
        </div>

        <button
          type="button"
          onClick={onExportCsv}
          disabled={records.length === 0 || isLoading}
          className="inline-flex items-center justify-center gap-1.5 px-3.5 py-2 text-xs font-bold text-emerald-800 bg-emerald-50 hover:bg-emerald-100 border border-emerald-200/90 rounded-xl transition-colors cursor-pointer disabled:opacity-40 whitespace-nowrap shrink-0"
        >
          <Download className="w-3.5 h-3.5 text-emerald-700" />
          <span>Exportar CSV ({records.length})</span>
        </button>
      </div>

      {/* Bulk Prospecting Action Bar */}
      {canBulkSelect && selectedRecords.length > 0 && (
        <div className="px-4 sm:px-5 py-3 bg-emerald-50 border-b border-emerald-200 flex flex-col md:flex-row md:items-center justify-between gap-3 text-xs">
          <div className="flex items-center gap-2 text-emerald-950 font-semibold">
            <Users className="w-4 h-4 text-emerald-700 shrink-0" />
            <span>
              <strong className="font-mono tabular-nums">{selectedRecords.length}</strong>{' '}
              {selectedRecords.length === 1 ? 'poço selecionado' : 'poços selecionados'} para
              prospecção em lote
            </span>
            <button
              type="button"
              onClick={() => setSelectedIds(new Set())}
              className="inline-flex items-center gap-1 text-[11px] font-semibold text-emerald-800 hover:text-emerald-950 underline ml-1 cursor-pointer"
            >
              <X className="w-3 h-3" />
              <span>Limpar</span>
            </button>
          </div>

          <div className="flex flex-wrap items-center gap-2">
            {canAssignRep && availableSalesReps.length > 0 && (
              <select
                value={assignedRepId}
                onChange={(e) => setAssignedRepId(e.target.value)}
                className="bg-white border border-emerald-300 rounded-lg px-2.5 py-1.5 text-xs text-slate-900 font-medium focus:outline-none focus:border-emerald-600"
              >
                <option value="">Atribuir à minha carteira</option>
                {availableSalesReps.map((rep) => (
                  <option key={rep.id} value={rep.id}>
                    Vendedor: {rep.nome || rep.email}
                  </option>
                ))}
              </select>
            )}

            <button
              type="button"
              disabled={isBulkSending}
              onClick={handleConfirmBulkProspect}
              className="inline-flex items-center gap-1.5 px-4 py-1.5 text-xs font-bold text-white bg-emerald-600 hover:bg-emerald-500 rounded-lg transition-colors cursor-pointer disabled:opacity-50 whitespace-nowrap"
            >
              {isBulkSending ? (
                <>
                  <Loader2 className="w-3.5 h-3.5 animate-spin" />
                  <span>Enviando ao CRM...</span>
                </>
              ) : (
                <>
                  <UserPlus className="w-3.5 h-3.5" />
                  <span>Enviar {selectedRecords.length} ao Funil CRM</span>
                </>
              )}
            </button>
          </div>
        </div>
      )}

      {/* Table Wrapper */}
      <div className="overflow-x-auto">
        <table className="w-full text-left border-collapse text-xs">
          <thead>
            <tr className="bg-slate-50/90 border-b border-slate-200/80 text-slate-600 text-[11px] font-bold">
              {canBulkSelect && (
                <th className="py-3 pl-4 pr-2 w-10">
                  <input
                    type="checkbox"
                    checked={allEligibleSelected}
                    disabled={eligibleRecords.length === 0 || isLoading}
                    onChange={toggleSelectAllEligible}
                    title="Selecionar todos os poços disponíveis nesta página"
                    className="rounded border-slate-300 text-emerald-600 focus:ring-emerald-500 cursor-pointer disabled:opacity-40"
                  />
                </th>
              )}
              <th className="py-3 px-4 whitespace-nowrap">Código / Processo</th>
              <th className="py-3 px-4 whitespace-nowrap">Município / UF</th>
              <th className="py-3 px-4 whitespace-nowrap">Requerente / Finalidade</th>
              <th className="py-3 px-4 whitespace-nowrap">Coordenadas (Lat/Long)</th>
              <th className="py-3 px-4 text-right whitespace-nowrap">Vazão</th>
              <th className="py-3 px-4 whitespace-nowrap">Início</th>
              <th className="py-3 px-4 whitespace-nowrap">Vencimento</th>
              <th className="py-3 px-4 whitespace-nowrap">Status</th>
              <th className="py-3 px-4 text-right whitespace-nowrap">Ações</th>
            </tr>
          </thead>

          <tbody className="divide-y divide-slate-100">
            {isLoading && records.length === 0 ? (
              Array.from({ length: 8 }).map((_, idx) => (
                <tr key={idx} className="animate-pulse">
                  {canBulkSelect && (
                    <td className="py-3.5 pl-4 pr-2">
                      <div className="h-4 w-4 bg-slate-200 rounded" />
                    </td>
                  )}
                  <td className="py-3.5 px-4">
                    <div className="h-3.5 w-24 bg-slate-200 rounded" />
                  </td>
                  <td className="py-3.5 px-4">
                    <div className="h-3.5 w-28 bg-slate-200 rounded" />
                  </td>
                  <td className="py-3.5 px-4">
                    <div className="h-3.5 w-44 bg-slate-200 rounded mb-1" />
                    <div className="h-2.5 w-24 bg-slate-100 rounded" />
                  </td>
                  <td className="py-3.5 px-4">
                    <div className="h-3.5 w-32 bg-slate-100 rounded" />
                  </td>
                  <td className="py-3.5 px-4">
                    <div className="h-3.5 w-16 bg-slate-200 rounded ml-auto" />
                  </td>
                  <td className="py-3.5 px-4">
                    <div className="h-3.5 w-20 bg-slate-100 rounded" />
                  </td>
                  <td className="py-3.5 px-4">
                    <div className="h-3.5 w-20 bg-slate-200 rounded" />
                  </td>
                  <td className="py-3.5 px-4">
                    <div className="h-5 w-20 bg-slate-200 rounded" />
                  </td>
                  <td className="py-3.5 px-4">
                    <div className="h-6 w-24 bg-slate-100 rounded ml-auto" />
                  </td>
                </tr>
              ))
            ) : records.length === 0 ? (
              <tr>
                <td colSpan={canBulkSelect ? 10 : 9} className="py-12 px-4 text-center">
                  <p className="text-sm font-bold text-slate-800 mb-1">
                    Nenhum poço encontrado para os filtros atuais
                  </p>
                  <p className="text-xs text-slate-500 max-w-md mx-auto">
                    Tente ampliar o estado (UF), remover o filtro de finalidade ou alterar o status
                    de vencimento selecionado.
                  </p>
                </td>
              </tr>
            ) : (
              records.map((record) => {
                const alreadyInCrm = Boolean(
                  prospectedWellKeys?.has(record.codigoProcesso.toUpperCase())
                );
                const isSelected = selectedIds.has(record.id);

                return (
                <tr
                  key={record.id}
                  className={`transition-colors ${
                    isSelected ? 'bg-emerald-50/50' : 'hover:bg-slate-50/90'
                  }`}
                >
                  {canBulkSelect && (
                    <td className="py-3 pl-4 pr-2 align-top">
                      <input
                        type="checkbox"
                        checked={isSelected}
                        disabled={alreadyInCrm}
                        onChange={() => toggleRecordSelection(record.id)}
                        title={
                          alreadyInCrm
                            ? 'Este poço já está no Funil CRM'
                            : 'Selecionar para prospecção em lote'
                        }
                        className="mt-0.5 rounded border-slate-300 text-emerald-600 focus:ring-emerald-500 cursor-pointer disabled:opacity-35 disabled:cursor-not-allowed"
                      />
                    </td>
                  )}
                  {/* Código / Processo */}
                  <td className="py-3 px-4 whitespace-nowrap align-top">
                    <div className="font-mono tabular-nums font-bold text-slate-900">
                      {record.codigoProcesso}
                    </div>
                    {record.tipoAto && (
                      <div className="text-[11px] text-slate-500 mt-0.5 truncate max-w-[140px]">
                        {record.tipoAto}
                        {record.orgaoGestor ? ` · ${record.orgaoGestor}` : ''}
                      </div>
                    )}
                  </td>

                  {/* Município / UF */}
                  <td className="py-3 px-4 whitespace-nowrap align-top">
                    <div className="font-semibold text-slate-900">{record.municipio}</div>
                    <div className="text-[11px] text-slate-500 font-mono">
                      {record.uf || '—'}
                    </div>
                  </td>

                  {/* Requerente / Empreendimento */}
                  <td className="py-3 px-4 max-w-[260px] align-top">
                    <div
                      className="font-semibold text-slate-900 truncate"
                      title={record.requerente}
                    >
                      {record.requerente}
                    </div>
                    <div
                      className="text-[11px] text-slate-500 truncate mt-0.5"
                      title={`${record.finalidade}${record.empreendimento !== record.requerente ? ` · ${record.empreendimento}` : ''}`}
                    >
                      {record.finalidade}
                      {record.empreendimento && record.empreendimento !== record.requerente
                        ? ` · ${record.empreendimento}`
                        : ''}
                    </div>
                  </td>

                  {/* Coordenadas */}
                  <td className="py-3 px-4 whitespace-nowrap align-top">
                    {record.lat !== null && record.lng !== null ? (
                      <div className="flex flex-col gap-0.5">
                        <span className="font-mono tabular-nums text-[11px] text-slate-700">
                          {formatCoord(record.lat)}, {formatCoord(record.lng)}
                        </span>
                        <a
                          href={getGoogleMapsUrl(record.lat, record.lng)}
                          target="_blank"
                          rel="noopener noreferrer"
                          className="inline-flex items-center gap-1 text-[10.5px] font-semibold text-emerald-700 hover:text-emerald-800 hover:underline w-fit"
                        >
                          <span>Google Maps</span>
                          <ExternalLink className="w-2.5 h-2.5" />
                        </a>
                      </div>
                    ) : (
                      <span className="text-slate-400 font-mono">—</span>
                    )}
                  </td>

                  {/* Vazão */}
                  <td className="py-3 px-4 text-right whitespace-nowrap align-top">
                    <div className="font-mono tabular-nums font-bold text-slate-900">
                      {formatVazao(record.vazao)}
                    </div>
                    {record.profundidade !== null && (
                      <div className="text-[10.5px] text-slate-500 font-mono tabular-nums">
                        Prof: {record.profundidade} m
                      </div>
                    )}
                  </td>

                  {/* Data de Início */}
                  <td className="py-3 px-4 whitespace-nowrap align-top font-mono tabular-nums text-slate-600">
                    {record.dataInicioFormatted}
                  </td>

                  {/* Data de Vencimento */}
                  <td className="py-3 px-4 whitespace-nowrap align-top font-mono tabular-nums font-semibold text-slate-900">
                    {record.dataFimFormatted}
                  </td>

                  {/* Status */}
                  <td className="py-3 px-4 whitespace-nowrap align-top">
                    {renderStatusBadge(record.status, record.daysUntilExpiration)}
                  </td>

                  {/* Ações */}
                  <td className="py-3 px-4 whitespace-nowrap text-right align-top">
                    <div className="inline-flex items-center justify-end gap-1.5">
                      {record.lat !== null && record.lng !== null && (
                        <button
                          type="button"
                          onClick={() => onFocusOnMap(record)}
                          className="p-1.5 text-slate-500 hover:text-emerald-700 hover:bg-emerald-50 rounded-lg border border-slate-200/80 transition-colors cursor-pointer"
                          title="Localizar poço no mapa"
                        >
                          <MapPin className="w-3.5 h-3.5" />
                        </button>
                      )}

                      {prospectedWellKeys?.has(record.codigoProcesso.toUpperCase()) &&
                      onOpenProspectedLead ? (
                        <button
                          type="button"
                          onClick={() => onOpenProspectedLead(record)}
                          className="inline-flex items-center gap-1 px-2.5 py-1.5 text-[11px] font-bold text-emerald-800 bg-emerald-50 hover:bg-emerald-100 rounded-lg border border-emerald-200 transition-colors cursor-pointer whitespace-nowrap"
                          title="Este poço já possui lead no CRM · Clique para abrir"
                        >
                          <CheckCircle2 className="w-3.5 h-3.5 text-emerald-600" />
                          <span>No CRM</span>
                        </button>
                      ) : (
                        onProspectWell && (
                          <button
                            type="button"
                            onClick={() => onProspectWell(record)}
                            className="inline-flex items-center gap-1 px-2.5 py-1.5 text-[11px] font-bold text-white bg-emerald-600 hover:bg-emerald-500 rounded-lg transition-colors cursor-pointer whitespace-nowrap shadow-2xs"
                            title="Iniciar prospecção deste poço / requerente no Funil CRM"
                          >
                            <UserPlus className="w-3.5 h-3.5" />
                            <span>Prospectar</span>
                          </button>
                        )
                      )}

                      <button
                        type="button"
                        onClick={() => onViewDetails(record)}
                        className="inline-flex items-center gap-1 px-2.5 py-1.5 text-[11px] font-semibold text-slate-700 hover:text-slate-900 bg-slate-100 hover:bg-slate-200/80 rounded-lg transition-colors cursor-pointer whitespace-nowrap"
                      >
                        <Eye className="w-3.5 h-3.5" />
                        <span>Detalhes</span>
                      </button>
                    </div>
                  </td>
                </tr>
                );
              })
            )}
          </tbody>
        </table>
      </div>

      {/* Pagination Footer */}
      <div className="px-4 sm:px-5 py-3 bg-slate-50/80 border-t border-slate-100 flex flex-col sm:flex-row items-center justify-between gap-2.5 text-xs">
        <div className="text-slate-500">
          {hasStatusFilter ? (
            <span>
              Mostrando{' '}
              <strong className="font-mono tabular-nums text-slate-800">{records.length}</strong>{' '}
              outorgas compatíveis com o status selecionado (lote paginado de até 500 registros da API)
            </span>
          ) : (
            <span>
              Lote de <strong className="font-mono tabular-nums">{pageSize}</strong> registros por
              consulta (`resultOffset={currentPage * pageSize}`)
            </span>
          )}
        </div>

        <div className="flex items-center gap-2 shrink-0">
          <button
            type="button"
            disabled={currentPage === 0 || isLoading}
            onClick={() => onPageChange(Math.max(0, currentPage - 1))}
            className="inline-flex items-center gap-1 px-3 py-1.5 text-xs font-semibold text-slate-700 bg-white hover:bg-slate-100 border border-slate-200 rounded-xl transition-colors cursor-pointer disabled:opacity-40 whitespace-nowrap"
          >
            <ChevronLeft className="w-3.5 h-3.5" />
            <span>Anterior</span>
          </button>

          <span className="text-xs font-mono tabular-nums font-bold text-slate-700 px-2">
            Pág. {currentPage + 1}
            {totalPages ? ` / ${totalPages}` : ''}
          </span>

          <button
            type="button"
            disabled={!hasNextPage || isLoading}
            onClick={() => onPageChange(currentPage + 1)}
            className="inline-flex items-center gap-1 px-3 py-1.5 text-xs font-semibold text-slate-700 bg-white hover:bg-slate-100 border border-slate-200 rounded-xl transition-colors cursor-pointer disabled:opacity-40 whitespace-nowrap"
          >
            <span>Próxima</span>
            <ChevronRight className="w-3.5 h-3.5" />
          </button>
        </div>
      </div>
    </section>
  );
};
