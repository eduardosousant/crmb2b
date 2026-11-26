import React, { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import {
  ArcGisFieldMeta,
  DEFAULT_FINALIDADES,
  OutorgasFilters,
  OutorgaWellRecord,
  SnirhFieldMapping,
} from '../../types/outorgas';
import {
  buildArcGisWhereClause,
  DEFAULT_FIELD_MAPPING,
  exportOutorgasToCsv,
  fetchDistinctFinalidades,
  fetchOutorgasCount,
  fetchOutorgasPage,
  fetchSnirhMetadata,
  matchesStatusFilter,
} from '../../lib/snirhApi';
import { OutorgasFilterPanel } from './OutorgasFilterPanel';
import { OutorgasKpiCards } from './OutorgasKpiCards';
import { OutorgasMap } from './OutorgasMap';
import { OutorgasTable } from './OutorgasTable';
import { OutorgaDetailModal } from './OutorgaDetailModal';
import {
  AlertCircle,
  Droplets,
  RefreshCw,
  CheckCircle2,
  Loader2,
} from 'lucide-react';

import { UserProfile } from '../../types';

interface OutorgasDashboardProps {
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

const INITIAL_FILTERS: OutorgasFilters = {
  uf: 'MT',
  municipio: '',
  finalidade: 'TODAS',
  status: 'all',
  buscaLivre: '',
};

const PAGE_SIZE = 100;
const STATUS_FILTER_BATCHES = 5; // 5 x 100 = 500 records per paginated batch when filtering expiration dates client-side

export const OutorgasDashboard: React.FC<OutorgasDashboardProps> = ({
  onProspectWell,
  onBulkProspectWells,
  availableSalesReps,
  canAssignRep,
  prospectedWellKeys,
  onOpenProspectedLead,
}) => {
  const [fieldMapping, setFieldMapping] = useState<SnirhFieldMapping>(DEFAULT_FIELD_MAPPING);
  const [fieldMetas, setFieldMetas] = useState<ArcGisFieldMeta[]>([]);
  const [metadataLoaded, setMetadataLoaded] = useState(false);

  const [finalidades, setFinalidades] = useState<string[]>([...DEFAULT_FINALIDADES]);
  const [isLoadingFinalidades, setIsLoadingFinalidades] = useState(false);

  const [draftFilters, setDraftFilters] = useState<OutorgasFilters>(INITIAL_FILTERS);
  const [appliedFilters, setAppliedFilters] = useState<OutorgasFilters>(INITIAL_FILTERS);

  const [rawRecords, setRawRecords] = useState<OutorgaWellRecord[]>([]);
  const [totalServerCount, setTotalServerCount] = useState<number | null>(null);
  const [currentPage, setCurrentPage] = useState(0);
  const [hasNextPage, setHasNextPage] = useState(false);

  const [isLoading, setIsLoading] = useState(true);
  const [errorMessage, setErrorMessage] = useState<string | null>(null);
  const [lastUpdatedAt, setLastUpdatedAt] = useState<Date | null>(null);

  const [selectedDetailRecord, setSelectedDetailRecord] = useState<OutorgaWellRecord | null>(null);
  const [focusedMapRecord, setFocusedMapRecord] = useState<OutorgaWellRecord | null>(null);

  const mapSectionRef = useRef<HTMLDivElement | null>(null);
  const requestIdRef = useRef(0);

  const hasStatusFilter = appliedFilters.status !== 'all';

  // Fetch paginated records from ANA/SNIRH ArcGIS REST API
  const executeQuery = useCallback(
    async (filters: OutorgasFilters, page: number, mapping: SnirhFieldMapping) => {
      const reqId = ++requestIdRef.current;
      setIsLoading(true);
      setErrorMessage(null);

      const where = buildArcGisWhereClause(filters, mapping);

      try {
        // Fetch count on page 0 or if unknown
        const countPromise =
          page === 0 ? fetchOutorgasCount(where).catch(() => null) : Promise.resolve(null);

        if (filters.status === 'all') {
          const [countResult, pageResult] = await Promise.all([
            countPromise,
            fetchOutorgasPage({
              where,
              offset: page * PAGE_SIZE,
              limit: PAGE_SIZE,
              mapping,
            }),
          ]);

          if (reqId !== requestIdRef.current) return;

          if (page === 0 && countResult !== null) {
            setTotalServerCount(countResult);
          }

          setRawRecords(pageResult.records);
          const effectiveTotal = page === 0 && countResult !== null ? countResult : totalServerCount;
          const moreAvailable =
            pageResult.exceededTransferLimit ||
            (effectiveTotal !== null
              ? (page + 1) * PAGE_SIZE < effectiveTotal
              : pageResult.records.length === PAGE_SIZE);
          setHasNextPage(moreAvailable);
        } else {
          // Expiration dates in SNIRH are stored as DD/MM/YYYY strings, so we scan up to 5
          // paginated 100-record batches per page and filter expiration status accurately client-side.
          const countResult = await countPromise;
          if (reqId !== requestIdRef.current) return;
          if (page === 0 && countResult !== null) {
            setTotalServerCount(countResult);
          }

          const accumulated: OutorgaWellRecord[] = [];
          let reachedEnd = false;

          for (let batchIdx = 0; batchIdx < STATUS_FILTER_BATCHES; batchIdx++) {
            const offset = (page * STATUS_FILTER_BATCHES + batchIdx) * PAGE_SIZE;
            const batchResult = await fetchOutorgasPage({
              where,
              offset,
              limit: PAGE_SIZE,
              mapping,
            });

            if (reqId !== requestIdRef.current) return;

            accumulated.push(...batchResult.records);
            if (batchResult.records.length < PAGE_SIZE && !batchResult.exceededTransferLimit) {
              reachedEnd = true;
              break;
            }
          }

          if (reqId !== requestIdRef.current) return;

          setRawRecords(accumulated);
          setHasNextPage(!reachedEnd);
        }

        setLastUpdatedAt(new Date());
      } catch (err: unknown) {
        if (reqId !== requestIdRef.current) return;
        const msg =
          err instanceof Error
            ? err.message
            : 'Não foi possível comunicar com o servidor da ANA/SNIRH.';
        setErrorMessage(
          `Não foi possível consultar a base de Outorgas da ANA/SNIRH no momento. Detalhe: ${msg}`
        );
      } finally {
        if (reqId === requestIdRef.current) {
          setIsLoading(false);
        }
      }
    },
    [totalServerCount]
  );

  // Initial bootstrap: inspect FeatureServer/0?f=json metadata, load distinct finalidades, and run initial MT query
  useEffect(() => {
    let active = true;

    async function bootstrap() {
      setIsLoading(true);
      let activeMapping = DEFAULT_FIELD_MAPPING;

      try {
        const { metadata, mapping } = await fetchSnirhMetadata();
        if (!active) return;
        activeMapping = mapping;
        setFieldMapping(mapping);
        setFieldMetas(metadata.fields);
        setMetadataLoaded(true);
      } catch (err) {
        console.warn('Falha ao inspecionar metadados SNIRH, usando mapeamento padrão:', err);
      }

      if (!active) return;

      // Load distinct finalidades for default UF (MT) in background
      setIsLoadingFinalidades(true);
      fetchDistinctFinalidades(INITIAL_FILTERS.uf, activeMapping)
        .then((list) => {
          if (active && list.length > 0) {
            setFinalidades(list);
          }
        })
        .catch(() => {
          // Keep DEFAULT_FINALIDADES fallback
        })
        .finally(() => {
          if (active) setIsLoadingFinalidades(false);
        });

      await executeQuery(INITIAL_FILTERS, 0, activeMapping);
    }

    bootstrap();
    return () => {
      active = false;
    };
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  // Refresh distinct finalidades when user changes UF in the filter dropdown
  const handleDraftChange = useCallback(
    (next: OutorgasFilters) => {
      const ufChanged = next.uf !== draftFilters.uf;
      setDraftFilters(next);

      if (ufChanged) {
        setIsLoadingFinalidades(true);
        fetchDistinctFinalidades(next.uf, fieldMapping)
          .then((list) => {
            if (list.length > 0) {
              setFinalidades(list);
            }
          })
          .catch(() => {
            // Keep existing finalidades list on transient failure
          })
          .finally(() => setIsLoadingFinalidades(false));
      }
    },
    [draftFilters.uf, fieldMapping]
  );

  const handleApplyFilters = useCallback(() => {
    setAppliedFilters(draftFilters);
    setCurrentPage(0);
    setFocusedMapRecord(null);
    executeQuery(draftFilters, 0, fieldMapping);
  }, [draftFilters, executeQuery, fieldMapping]);

  const handleResetFilters = useCallback(() => {
    setDraftFilters(INITIAL_FILTERS);
    setAppliedFilters(INITIAL_FILTERS);
    setCurrentPage(0);
    setFocusedMapRecord(null);
    executeQuery(INITIAL_FILTERS, 0, fieldMapping);
  }, [executeQuery, fieldMapping]);

  const handlePageChange = useCallback(
    (nextPage: number) => {
      setCurrentPage(nextPage);
      setFocusedMapRecord(null);
      executeQuery(appliedFilters, nextPage, fieldMapping);
    },
    [appliedFilters, executeQuery, fieldMapping]
  );

  const handleRetry = useCallback(() => {
    executeQuery(appliedFilters, currentPage, fieldMapping);
  }, [appliedFilters, currentPage, executeQuery, fieldMapping]);

  const displayedRecords = useMemo(() => {
    if (!hasStatusFilter) return rawRecords;
    return rawRecords.filter((rec) => matchesStatusFilter(rec.status, appliedFilters.status));
  }, [rawRecords, hasStatusFilter, appliedFilters.status]);

  const handleFocusOnMap = useCallback((record: OutorgaWellRecord) => {
    setFocusedMapRecord({ ...record });
    mapSectionRef.current?.scrollIntoView({ behavior: 'smooth', block: 'center' });
  }, []);

  const handleExportCsv = useCallback(() => {
    exportOutorgasToCsv(displayedRecords, appliedFilters.uf || 'BR');
  }, [displayedRecords, appliedFilters.uf]);

  return (
    <div className="space-y-5">
      {/* Section Header */}
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3">
        <div className="flex items-start sm:items-center gap-3 min-w-0">
          <div className="w-10 h-10 rounded-xl bg-sky-600 text-white flex items-center justify-center shadow-xs shrink-0">
            <Droplets className="w-5 h-5" />
          </div>
          <div className="min-w-0">
            <h1 className="text-lg sm:text-xl font-bold tracking-tight text-slate-900 truncate">
              Outorgas Estaduais Subterrâneas (Poços Artesianos)
            </h1>
            <p className="text-xs text-slate-500 mt-0.5">
              Monitoramento direto da base pública ArcGIS da ANA / SNIRH com georreferenciamento e alertas de validade
            </p>
          </div>
        </div>

        <div className="flex items-center gap-2 shrink-0">
          {metadataLoaded && !errorMessage && (
            <span className="hidden md:inline-flex items-center gap-1.5 px-2.5 py-1 text-[11px] font-semibold text-emerald-800 bg-emerald-50 border border-emerald-200/80 rounded-lg">
              <CheckCircle2 className="w-3.5 h-3.5 text-emerald-600" />
              <span>
                API SNIRH conectada
                {lastUpdatedAt
                  ? ` · ${lastUpdatedAt.toLocaleTimeString('pt-BR', {
                      hour: '2-digit',
                      minute: '2-digit',
                    })}`
                  : ''}
              </span>
            </span>
          )}

          <button
            type="button"
            onClick={handleRetry}
            disabled={isLoading}
            className="inline-flex items-center gap-1.5 px-3 py-1.5 text-xs font-semibold text-slate-700 hover:text-slate-900 bg-white hover:bg-slate-50 border border-slate-200 rounded-xl transition-colors cursor-pointer disabled:opacity-50 whitespace-nowrap shadow-2xs"
          >
            {isLoading ? (
              <Loader2 className="w-3.5 h-3.5 animate-spin text-emerald-600" />
            ) : (
              <RefreshCw className="w-3.5 h-3.5" />
            )}
            <span>Atualizar</span>
          </button>
        </div>
      </div>

      {/* Friendly Error Banner (ANA/SNIRH instability / CORS / timeout) */}
      {errorMessage && (
        <div className="bg-rose-50 border border-rose-200 rounded-2xl p-4 flex flex-col sm:flex-row sm:items-center justify-between gap-3 text-xs text-rose-900 shadow-xs">
          <div className="flex items-start gap-2.5">
            <AlertCircle className="w-5 h-5 text-rose-600 shrink-0 mt-0.5" />
            <div>
              <p className="font-bold text-rose-950">
                Falha temporária na comunicação com a API da ANA / SNIRH
              </p>
              <p className="text-rose-800 mt-0.5 leading-relaxed">{errorMessage}</p>
            </div>
          </div>
          <button
            type="button"
            onClick={handleRetry}
            disabled={isLoading}
            className="inline-flex items-center justify-center gap-1.5 px-4 py-2 text-xs font-bold text-white bg-rose-600 hover:bg-rose-500 rounded-xl transition-colors cursor-pointer whitespace-nowrap shrink-0 shadow-xs"
          >
            <RefreshCw className={`w-3.5 h-3.5 ${isLoading ? 'animate-spin' : ''}`} />
            <span>Tentar Novamente</span>
          </button>
        </div>
      )}

      {/* Filter Panel */}
      <OutorgasFilterPanel
        draftFilters={draftFilters}
        onChangeDraft={handleDraftChange}
        onApply={handleApplyFilters}
        onReset={handleResetFilters}
        finalidades={finalidades}
        isLoading={isLoading}
        isLoadingFinalidades={isLoadingFinalidades}
      />

      {/* Bloco A — Cards de Resumo (KPIs) */}
      <OutorgasKpiCards
        records={displayedRecords}
        totalServerCount={totalServerCount}
        loadedRawCount={rawRecords.length}
        hasStatusFilter={hasStatusFilter}
        isLoading={isLoading}
      />

      {/* Bloco B — Mapa Interativo Leaflet */}
      <div ref={mapSectionRef}>
        <OutorgasMap
          records={displayedRecords}
          focusedRecord={focusedMapRecord}
          onSelectDetails={(rec) => setSelectedDetailRecord(rec)}
          onProspectWell={onProspectWell}
          prospectedWellKeys={prospectedWellKeys}
          onOpenProspectedLead={onOpenProspectedLead}
          isLoading={isLoading}
        />
      </div>

      {/* Bloco C — Tabela Detalhada e Exportação */}
      <OutorgasTable
        records={displayedRecords}
        isLoading={isLoading}
        currentPage={currentPage}
        pageSize={PAGE_SIZE}
        totalServerCount={totalServerCount}
        hasNextPage={hasNextPage}
        hasStatusFilter={hasStatusFilter}
        onPageChange={handlePageChange}
        onViewDetails={(rec) => setSelectedDetailRecord(rec)}
        onFocusOnMap={handleFocusOnMap}
        onExportCsv={handleExportCsv}
        onProspectWell={onProspectWell}
        onBulkProspectWells={onBulkProspectWells}
        availableSalesReps={availableSalesReps}
        canAssignRep={canAssignRep}
        prospectedWellKeys={prospectedWellKeys}
        onOpenProspectedLead={onOpenProspectedLead}
      />

      {/* Modal com todos os atributos brutos da API SNIRH */}
      <OutorgaDetailModal
        record={selectedDetailRecord}
        fieldMetas={fieldMetas}
        onClose={() => setSelectedDetailRecord(null)}
        onProspectWell={onProspectWell}
      />
    </div>
  );
};
