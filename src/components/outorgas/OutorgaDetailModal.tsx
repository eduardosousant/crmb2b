import React, { useMemo, useState } from 'react';
import { ArcGisFieldMeta, OutorgaWellRecord } from '../../types/outorgas';
import { formatCoord, formatDateBR, formatVazao, getGoogleMapsUrl, parseArcGisDate } from '../../lib/snirhApi';
import {
  X,
  ExternalLink,
  Copy,
  Check,
  Search,
  MapPin,
  Droplets,
  Calendar,
  FileText,
  UserPlus,
  AlertTriangle,
  Clock,
  CheckCircle2,
} from 'lucide-react';

interface OutorgaDetailModalProps {
  record: OutorgaWellRecord | null;
  fieldMetas: ArcGisFieldMeta[];
  onClose: () => void;
  onProspectWell?: (record: OutorgaWellRecord) => void;
}

export const OutorgaDetailModal: React.FC<OutorgaDetailModalProps> = ({
  record,
  fieldMetas,
  onClose,
  onProspectWell,
}) => {
  const [attrSearch, setAttrSearch] = useState('');
  const [copiedJson, setCopiedJson] = useState(false);

  const aliasMap = useMemo(() => {
    const map = new Map<string, ArcGisFieldMeta>();
    for (const f of fieldMetas) {
      map.set(f.name.toLowerCase(), f);
    }
    return map;
  }, [fieldMetas]);

  if (!record) return null;

  const entries = Object.entries(record.rawAttributes).filter(([key, val]) => {
    if (!attrSearch.trim()) return true;
    const q = attrSearch.toLowerCase();
    const alias = aliasMap.get(key.toLowerCase())?.alias || '';
    const strVal = val === null || val === undefined ? '' : String(val);
    return (
      key.toLowerCase().includes(q) ||
      alias.toLowerCase().includes(q) ||
      strVal.toLowerCase().includes(q)
    );
  });

  const handleCopyJson = () => {
    navigator.clipboard.writeText(JSON.stringify(record.rawAttributes, null, 2));
    setCopiedJson(true);
    setTimeout(() => setCopiedJson(false), 2000);
  };

  const formatRawCell = (key: string, value: unknown): string => {
    if (value === null || value === undefined || value === '') return '—';
    const meta = aliasMap.get(key.toLowerCase());
    if (
      meta?.type === 'esriFieldTypeDate' ||
      (typeof value === 'number' && key.toLowerCase().includes('_dt_') && value > 1e10)
    ) {
      const parsed = parseArcGisDate(value);
      if (parsed) return `${formatDateBR(parsed)} (raw: ${value})`;
    }
    return String(value);
  };

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center p-2.5 sm:p-4 bg-slate-900/50 backdrop-blur-xs overflow-y-auto">
      <div className="bg-white border border-slate-200 rounded-2xl w-full max-w-4xl my-2 sm:my-6 overflow-hidden shadow-2xl flex flex-col max-h-[94vh]">
        {/* Header */}
        <div className="px-4 sm:px-6 py-4 border-b border-slate-100 flex flex-col sm:flex-row sm:items-start justify-between gap-3 bg-white shrink-0">
          <div className="flex items-start justify-between gap-2 min-w-0">
            <div className="min-w-0">
              <div className="flex flex-wrap items-center gap-2 text-xs text-slate-500 mb-1">
                <span className="font-mono tabular-nums font-bold text-slate-800">
                  {record.codigoProcesso}
                </span>
                <span aria-hidden="true">·</span>
                <span>
                  {record.municipio} / {record.uf || '—'}
                </span>
                {record.status === 'expired' && (
                  <span className="inline-flex items-center gap-1 px-2 py-0.5 rounded-md text-[11px] font-bold bg-rose-50 text-rose-800 border border-rose-200">
                    <AlertTriangle className="w-3 h-3 text-rose-600" />
                    Vencida
                  </span>
                )}
                {(record.status === 'expiring_90' || record.status === 'expiring_180') && (
                  <span className="inline-flex items-center gap-1 px-2 py-0.5 rounded-md text-[11px] font-bold bg-amber-50 text-amber-900 border border-amber-200">
                    <Clock className="w-3 h-3 text-amber-600" />
                    Vence em {record.daysUntilExpiration}d
                  </span>
                )}
                {record.status === 'valid' && (
                  <span className="inline-flex items-center gap-1 px-2 py-0.5 rounded-md text-[11px] font-bold bg-emerald-50 text-emerald-800 border border-emerald-200">
                    <CheckCircle2 className="w-3 h-3 text-emerald-600" />
                    Vigente
                  </span>
                )}
              </div>
              <h2 className="text-base sm:text-lg font-bold text-slate-900 truncate">
                {record.requerente}
              </h2>
              {record.empreendimento && record.empreendimento !== record.requerente && (
                <p className="text-xs text-slate-500 truncate mt-0.5">
                  Empreendimento: {record.empreendimento}
                </p>
              )}
            </div>

            <button
              type="button"
              onClick={onClose}
              className="sm:hidden p-1.5 text-slate-400 hover:text-slate-700 hover:bg-slate-100 rounded-xl cursor-pointer shrink-0"
            >
              <X className="w-5 h-5" />
            </button>
          </div>

          <div className="flex flex-wrap items-center gap-2 shrink-0">
            {record.lat !== null && record.lng !== null && (
              <a
                href={getGoogleMapsUrl(record.lat, record.lng)}
                target="_blank"
                rel="noopener noreferrer"
                className="flex-1 sm:flex-initial inline-flex items-center justify-center gap-1.5 px-3 py-1.5 text-xs font-semibold text-emerald-800 bg-emerald-50 hover:bg-emerald-100 border border-emerald-200 rounded-xl transition-colors whitespace-nowrap"
              >
                <MapPin className="w-3.5 h-3.5 text-emerald-700" />
                <span>Abrir no Google Maps</span>
                <ExternalLink className="w-3 h-3" />
              </a>
            )}

            {onProspectWell && (
              <button
                type="button"
                onClick={() => {
                  onClose();
                  onProspectWell(record);
                }}
                className="flex-1 sm:flex-initial inline-flex items-center justify-center gap-1.5 px-3 py-1.5 text-xs font-bold text-white bg-emerald-600 hover:bg-emerald-500 rounded-xl transition-colors cursor-pointer shadow-2xs whitespace-nowrap"
              >
                <UserPlus className="w-3.5 h-3.5" />
                <span>Prospectar no CRM</span>
              </button>
            )}

            <button
              type="button"
              onClick={onClose}
              className="hidden sm:inline-flex p-1.5 text-slate-400 hover:text-slate-700 hover:bg-slate-100 rounded-xl cursor-pointer"
            >
              <X className="w-5 h-5" />
            </button>
          </div>
        </div>

        {/* Structured Highlights Strip */}
        <div className="px-4 sm:px-6 py-3 bg-slate-50 border-b border-slate-100 grid grid-cols-2 sm:grid-cols-4 gap-3 text-xs shrink-0">
          <div>
            <span className="text-[11px] text-slate-500 block">Finalidade / Uso</span>
            <span className="font-semibold text-slate-900 mt-0.5 block truncate">
              {record.finalidade}
            </span>
          </div>

          <div>
            <span className="text-[11px] text-slate-500 block">Vazão & Profundidade</span>
            <span className="font-mono tabular-nums font-bold text-emerald-700 mt-0.5 flex items-center gap-1">
              <Droplets className="w-3.5 h-3.5 shrink-0" />
              {formatVazao(record.vazao)}
            </span>
            {record.profundidade !== null && (
              <span className="text-[11px] text-slate-500 font-mono tabular-nums">
                Profundidade: {record.profundidade} m
              </span>
            )}
          </div>

          <div>
            <span className="text-[11px] text-slate-500 block">Vigência da Outorga</span>
            <span className="font-mono tabular-nums font-semibold text-slate-900 mt-0.5 flex items-center gap-1">
              <Calendar className="w-3.5 h-3.5 text-slate-400 shrink-0" />
              {record.dataInicioFormatted} → {record.dataFimFormatted}
            </span>
          </div>

          <div>
            <span className="text-[11px] text-slate-500 block">Coordenadas (WGS84)</span>
            <span className="font-mono tabular-nums font-semibold text-slate-800 mt-0.5 block">
              {formatCoord(record.lat)}, {formatCoord(record.lng)}
            </span>
            {record.cpfCnpj && (
              <span className="text-[11px] text-slate-500 font-mono tabular-nums block truncate">
                CPF/CNPJ: {record.cpfCnpj}
              </span>
            )}
          </div>
        </div>

        {/* Raw Attributes Search Bar */}
        <div className="px-4 sm:px-6 py-3 bg-white border-b border-slate-100 flex flex-col sm:flex-row sm:items-center justify-between gap-2.5 shrink-0">
          <div className="flex items-center gap-2 text-xs font-bold text-slate-800">
            <FileText className="w-4 h-4 text-slate-500" />
            <span>
              Todos os Campos Brutos da API SNIRH ({entries.length} de{' '}
              {Object.keys(record.rawAttributes).length})
            </span>
          </div>

          <div className="flex items-center gap-2">
            <div className="relative flex-1 sm:w-64">
              <Search className="w-3.5 h-3.5 text-slate-400 absolute left-3 top-1/2 -translate-y-1/2" />
              <input
                type="text"
                value={attrSearch}
                onChange={(e) => setAttrSearch(e.target.value)}
                placeholder="Filtrar campo ou valor..."
                className="w-full bg-slate-50 border border-slate-200 rounded-xl pl-8 pr-3 py-1.5 text-xs text-slate-900 placeholder-slate-400 focus:outline-none focus:border-emerald-500"
              />
            </div>

            <button
              type="button"
              onClick={handleCopyJson}
              className="inline-flex items-center gap-1.5 px-3 py-1.5 text-xs font-semibold text-slate-700 hover:text-slate-900 bg-slate-100 hover:bg-slate-200/80 rounded-xl transition-colors cursor-pointer whitespace-nowrap shrink-0"
            >
              {copiedJson ? (
                <>
                  <Check className="w-3.5 h-3.5 text-emerald-600" />
                  <span className="text-emerald-700">JSON Copiado</span>
                </>
              ) : (
                <>
                  <Copy className="w-3.5 h-3.5" />
                  <span>Copiar JSON</span>
                </>
              )}
            </button>
          </div>
        </div>

        {/* Raw Attributes Table */}
        <div className="flex-1 overflow-y-auto p-4 sm:p-6 bg-white">
          <div className="border border-slate-200 rounded-xl overflow-hidden">
            <table className="w-full text-left border-collapse text-xs">
              <thead>
                <tr className="bg-slate-50 border-b border-slate-200 text-slate-600 text-[11px] font-bold">
                  <th className="py-2.5 px-3.5 w-1/3">Campo (API ArcGIS)</th>
                  <th className="py-2.5 px-3.5">Valor Retornado</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-100">
                {entries.map(([key, value]) => {
                  const meta = aliasMap.get(key.toLowerCase());
                  const formatted = formatRawCell(key, value);
                  const isEmpty = formatted === '—';
                  return (
                    <tr key={key} className="hover:bg-slate-50/70">
                      <td className="py-2 px-3.5 align-top">
                        <div className="font-mono text-[11px] font-semibold text-slate-800 break-all">
                          {key}
                        </div>
                        {meta?.alias && meta.alias.toLowerCase() !== key.toLowerCase() && (
                          <div className="text-[10.5px] text-slate-500 mt-0.5">{meta.alias}</div>
                        )}
                      </td>
                      <td
                        className={`py-2 px-3.5 font-mono text-[11.5px] break-words select-text ${
                          isEmpty ? 'text-slate-300' : 'text-slate-800'
                        }`}
                      >
                        {formatted}
                      </td>
                    </tr>
                  );
                })}
                {entries.length === 0 && (
                  <tr>
                    <td colSpan={2} className="py-8 text-center text-slate-400">
                      Nenhum atributo corresponde ao filtro "{attrSearch}".
                    </td>
                  </tr>
                )}
              </tbody>
            </table>
          </div>
        </div>

        {/* Footer */}
        <div className="px-4 sm:px-6 py-3 border-t border-slate-100 bg-slate-50 flex items-center justify-between text-xs text-slate-500 shrink-0">
          <span className="font-mono tabular-nums">OBJECTID: {record.objectId}</span>
          <button
            type="button"
            onClick={onClose}
            className="px-4 py-1.5 text-xs font-semibold text-slate-700 hover:text-slate-900 bg-white hover:bg-slate-100 border border-slate-200 rounded-xl transition-colors cursor-pointer"
          >
            Fechar
          </button>
        </div>
      </div>
    </div>
  );
};
