import React, { useEffect, useRef, useState } from 'react';
import L from 'leaflet';
import 'leaflet/dist/leaflet.css';
import { OutorgaExpirationStatus, OutorgaWellRecord } from '../../types/outorgas';
import { formatVazao, getGoogleMapsUrl } from '../../lib/snirhApi';
import { Map as MapIcon, Layers, Maximize2, Loader2 } from 'lucide-react';

interface OutorgasMapProps {
  records: OutorgaWellRecord[];
  focusedRecord: OutorgaWellRecord | null;
  onSelectDetails: (record: OutorgaWellRecord) => void;
  onProspectWell?: (record: OutorgaWellRecord) => void;
  prospectedWellKeys?: Set<string>;
  onOpenProspectedLead?: (record: OutorgaWellRecord) => void;
  isLoading: boolean;
}

const STATUS_MARKER_STYLE: Record<
  OutorgaExpirationStatus,
  { fill: string; stroke: string; label: string }
> = {
  valid: { fill: '#16a34a', stroke: '#14532d', label: 'Vigente' },
  expiring_90: { fill: '#d97706', stroke: '#78350f', label: 'Vence em ≤ 90d' },
  expiring_180: { fill: '#f59e0b', stroke: '#78350f', label: 'Vence em ≤ 180d' },
  expired: { fill: '#dc2626', stroke: '#7f1d1d', label: 'Vencida' },
  unknown: { fill: '#64748b', stroke: '#1e293b', label: 'Sem data' },
};

const MT_DEFAULT_CENTER: [number, number] = [-12.6819, -56.9211];
const MT_DEFAULT_ZOOM = 5;

function createSafePopupElement(
  record: OutorgaWellRecord,
  onSelectDetails: (r: OutorgaWellRecord) => void,
  onProspectWell?: (r: OutorgaWellRecord) => void,
  isAlreadyInCrm?: boolean,
  onOpenProspectedLead?: (r: OutorgaWellRecord) => void
): HTMLElement {
  const container = document.createElement('div');
  container.style.minWidth = '245px';
  container.style.maxWidth = '295px';
  container.style.fontFamily = "'Plus Jakarta Sans', system-ui, sans-serif";
  container.style.fontSize = '12px';
  container.style.lineHeight = '1.45';
  container.style.color = '#0f172a';

  const statusMeta = STATUS_MARKER_STYLE[record.status];

  const header = document.createElement('div');
  header.style.display = 'flex';
  header.style.alignItems = 'center';
  header.style.justifyContent = 'space-between';
  header.style.gap = '8px';
  header.style.marginBottom = '6px';

  const location = document.createElement('strong');
  location.textContent = `${record.municipio}${record.uf ? ` / ${record.uf}` : ''}`;
  location.style.fontSize = '13px';
  location.style.color = '#0f172a';

  const statusBadge = document.createElement('span');
  statusBadge.textContent = statusMeta.label;
  statusBadge.style.fontSize = '10px';
  statusBadge.style.fontWeight = '700';
  statusBadge.style.padding = '2px 6px';
  statusBadge.style.borderRadius = '6px';
  statusBadge.style.color = '#ffffff';
  statusBadge.style.backgroundColor = statusMeta.fill;
  statusBadge.style.whiteSpace = 'nowrap';

  header.appendChild(location);
  header.appendChild(statusBadge);
  container.appendChild(header);

  const addField = (label: string, value: string, mono = false) => {
    const row = document.createElement('div');
    row.style.marginBottom = '3px';
    const lbl = document.createElement('span');
    lbl.textContent = `${label}: `;
    lbl.style.color = '#64748b';
    lbl.style.fontWeight = '600';

    const val = document.createElement('span');
    val.textContent = value;
    val.style.color = '#1e293b';
    if (mono) {
      val.style.fontFamily = "'JetBrains Mono', monospace";
      val.style.fontWeight = '600';
    }

    row.appendChild(lbl);
    row.appendChild(val);
    container.appendChild(row);
  };

  addField('Requerente', record.requerente);
  if (record.empreendimento && record.empreendimento !== record.requerente) {
    addField('Empreendimento', record.empreendimento);
  }
  addField('Finalidade', record.finalidade);
  addField('Vazão', formatVazao(record.vazao), true);
  addField('Vencimento', record.dataFimFormatted, true);

  const actionsWrap = document.createElement('div');
  actionsWrap.style.display = 'flex';
  actionsWrap.style.flexDirection = 'column';
  actionsWrap.style.gap = '6px';
  actionsWrap.style.marginTop = '10px';
  actionsWrap.style.paddingTop = '8px';
  actionsWrap.style.borderTop = '1px solid #e2e8f0';

  // Primary CTA: Start Prospecting directly from the clicked well
  if (isAlreadyInCrm && onOpenProspectedLead) {
    const viewLeadBtn = document.createElement('button');
    viewLeadBtn.type = 'button';
    viewLeadBtn.textContent = '✓ Já no Funil CRM · Ver Lead';
    viewLeadBtn.style.width = '100%';
    viewLeadBtn.style.padding = '7px 10px';
    viewLeadBtn.style.borderRadius = '8px';
    viewLeadBtn.style.backgroundColor = '#ecfdf5';
    viewLeadBtn.style.color = '#065f46';
    viewLeadBtn.style.border = '1px solid #a7f3d0';
    viewLeadBtn.style.fontWeight = '700';
    viewLeadBtn.style.fontSize = '11.5px';
    viewLeadBtn.style.cursor = 'pointer';
    viewLeadBtn.addEventListener('click', (e) => {
      e.preventDefault();
      e.stopPropagation();
      onOpenProspectedLead(record);
    });
    actionsWrap.appendChild(viewLeadBtn);
  } else if (onProspectWell) {
    const prospectBtn = document.createElement('button');
    prospectBtn.type = 'button';
    prospectBtn.textContent = '+ Iniciar Prospecção no CRM';
    prospectBtn.style.width = '100%';
    prospectBtn.style.padding = '7px 10px';
    prospectBtn.style.borderRadius = '8px';
    prospectBtn.style.backgroundColor = '#059669';
    prospectBtn.style.color = '#ffffff';
    prospectBtn.style.border = 'none';
    prospectBtn.style.fontWeight = '700';
    prospectBtn.style.fontSize = '11.5px';
    prospectBtn.style.cursor = 'pointer';
    prospectBtn.addEventListener('click', (e) => {
      e.preventDefault();
      e.stopPropagation();
      onProspectWell(record);
    });
    actionsWrap.appendChild(prospectBtn);
  }

  // Secondary row: Google Maps + Full Technical Details
  const secondaryRow = document.createElement('div');
  secondaryRow.style.display = 'flex';
  secondaryRow.style.alignItems = 'center';
  secondaryRow.style.gap = '6px';

  if (record.lat !== null && record.lng !== null) {
    const gmapsLink = document.createElement('a');
    gmapsLink.href = getGoogleMapsUrl(record.lat, record.lng);
    gmapsLink.target = '_blank';
    gmapsLink.rel = 'noopener noreferrer';
    gmapsLink.textContent = 'Google Maps';
    gmapsLink.style.flex = '1';
    gmapsLink.style.textAlign = 'center';
    gmapsLink.style.padding = '5px 8px';
    gmapsLink.style.borderRadius = '8px';
    gmapsLink.style.backgroundColor = '#f8fafc';
    gmapsLink.style.color = '#0f172a';
    gmapsLink.style.border = '1px solid #cbd5e1';
    gmapsLink.style.fontWeight = '600';
    gmapsLink.style.fontSize = '11px';
    gmapsLink.style.textDecoration = 'none';
    secondaryRow.appendChild(gmapsLink);
  }

  const detailsBtn = document.createElement('button');
  detailsBtn.type = 'button';
  detailsBtn.textContent = 'Ver Detalhes';
  detailsBtn.style.flex = '1';
  detailsBtn.style.padding = '5px 10px';
  detailsBtn.style.borderRadius = '8px';
  detailsBtn.style.backgroundColor = '#f1f5f9';
  detailsBtn.style.color = '#0f172a';
  detailsBtn.style.border = '1px solid #cbd5e1';
  detailsBtn.style.fontWeight = '600';
  detailsBtn.style.fontSize = '11px';
  detailsBtn.style.cursor = 'pointer';
  detailsBtn.addEventListener('click', (e) => {
    e.preventDefault();
    e.stopPropagation();
    onSelectDetails(record);
  });
  secondaryRow.appendChild(detailsBtn);

  actionsWrap.appendChild(secondaryRow);
  container.appendChild(actionsWrap);
  return container;
}

type BaseMapMode = 'esri_hybrid' | 'esri_street' | 'osm';

function buildBaseLayers(mode: BaseMapMode): L.TileLayer[] {
  if (mode === 'esri_hybrid') {
    return [
      L.tileLayer(
        'https://server.arcgisonline.com/ArcGIS/rest/services/World_Imagery/MapServer/tile/{z}/{y}/{x}',
        {
          attribution: '&copy; Esri &bull; OpenStreetMap',
          maxZoom: 19,
        }
      ),
      L.tileLayer(
        'https://server.arcgisonline.com/ArcGIS/rest/services/Reference/World_Transportation/MapServer/tile/{z}/{y}/{x}',
        {
          attribution: '',
          maxZoom: 19,
          opacity: 0.85,
        }
      ),
      L.tileLayer(
        'https://server.arcgisonline.com/ArcGIS/rest/services/Reference/World_Boundaries_and_Places/MapServer/tile/{z}/{y}/{x}',
        {
          attribution: '',
          maxZoom: 19,
        }
      ),
    ];
  }

  if (mode === 'esri_street') {
    return [
      L.tileLayer(
        'https://server.arcgisonline.com/ArcGIS/rest/services/World_Street_Map/MapServer/tile/{z}/{y}/{x}',
        {
          attribution: '&copy; Esri &bull; OpenStreetMap',
          maxZoom: 19,
        }
      ),
    ];
  }

  return [
    L.tileLayer('https://{s}.tile.openstreetmap.org/{z}/{x}/{y}.png', {
      attribution: '&copy; OpenStreetMap &bull; Esri',
      maxZoom: 19,
    }),
  ];
}

export const OutorgasMap: React.FC<OutorgasMapProps> = ({
  records,
  focusedRecord,
  onSelectDetails,
  onProspectWell,
  prospectedWellKeys,
  onOpenProspectedLead,
  isLoading,
}) => {
  const mapContainerRef = useRef<HTMLDivElement | null>(null);
  const mapInstanceRef = useRef<L.Map | null>(null);
  const baseLayerGroupRef = useRef<L.LayerGroup | null>(null);
  const markersLayerRef = useRef<L.LayerGroup | null>(null);
  const markerByIdRef = useRef<Map<string, L.CircleMarker>>(new Map());
  const lastFittedRecordsRef = useRef<OutorgaWellRecord[] | null>(null);

  const [baseLayer, setBaseLayer] = useState<BaseMapMode>('esri_hybrid');

  const plottedRecords = records.filter((r) => r.lat !== null && r.lng !== null);
  const counts = {
    valid: plottedRecords.filter((r) => r.status === 'valid').length,
    expiring: plottedRecords.filter((r) => r.status === 'expiring_90' || r.status === 'expiring_180')
      .length,
    expired: plottedRecords.filter((r) => r.status === 'expired').length,
    unknown: plottedRecords.filter((r) => r.status === 'unknown').length,
  };

  // Initialize Leaflet map once
  useEffect(() => {
    if (!mapContainerRef.current || mapInstanceRef.current) return;

    const map = L.map(mapContainerRef.current, {
      center: MT_DEFAULT_CENTER,
      zoom: MT_DEFAULT_ZOOM,
      zoomControl: true,
      scrollWheelZoom: true,
    });

    const baseGroup = L.layerGroup().addTo(map);
    baseLayerGroupRef.current = baseGroup;

    for (const layer of buildBaseLayers('esri_hybrid')) {
      layer.addTo(baseGroup);
    }

    const layerGroup = L.layerGroup().addTo(map);
    markersLayerRef.current = layerGroup;
    mapInstanceRef.current = map;

    // Ensure proper layout calculation after mount and on viewport/container resize
    const resizeTimer = setTimeout(() => {
      map.invalidateSize();
    }, 200);

    const resizeObserver =
      typeof ResizeObserver !== 'undefined'
        ? new ResizeObserver(() => {
            map.invalidateSize();
          })
        : null;
    resizeObserver?.observe(mapContainerRef.current);

    return () => {
      clearTimeout(resizeTimer);
      resizeObserver?.disconnect();
      map.remove();
      mapInstanceRef.current = null;
      baseLayerGroupRef.current = null;
      markersLayerRef.current = null;
      markerByIdRef.current.clear();
    };
  }, []);

  // Switch tile layers (Esri Satélite Híbrido / Esri Mapa / OpenStreetMap)
  useEffect(() => {
    const baseGroup = baseLayerGroupRef.current;
    if (!baseGroup) return;

    baseGroup.clearLayers();
    for (const layer of buildBaseLayers(baseLayer)) {
      layer.addTo(baseGroup);
    }
  }, [baseLayer]);

  // Render well markers whenever records or CRM prospecting status changes
  useEffect(() => {
    const map = mapInstanceRef.current;
    const group = markersLayerRef.current;
    if (!map || !group) return;

    group.clearLayers();
    markerByIdRef.current.clear();

    const boundsPoints: [number, number][] = [];

    for (const record of plottedRecords) {
      if (record.lat === null || record.lng === null) continue;
      const style = STATUS_MARKER_STYLE[record.status];
      const isAlreadyInCrm = Boolean(
        prospectedWellKeys?.has(record.codigoProcesso.toUpperCase())
      );

      const marker = L.circleMarker([record.lat, record.lng], {
        radius: isAlreadyInCrm ? 8.5 : record.status === 'expired' ? 7.5 : 6.5,
        fillColor: style.fill,
        color: isAlreadyInCrm ? '#38bdf8' : '#ffffff',
        weight: isAlreadyInCrm ? 3 : 2,
        opacity: 1,
        fillOpacity: 0.92,
      });

      marker.bindPopup(
        () =>
          createSafePopupElement(
            record,
            onSelectDetails,
            onProspectWell,
            isAlreadyInCrm,
            onOpenProspectedLead
          ),
        {
          maxWidth: 315,
        }
      );

      marker.addTo(group);
      markerByIdRef.current.set(record.id, marker);
      boundsPoints.push([record.lat, record.lng]);
    }

    // Only auto-fit bounds when the underlying records list changed (preserve zoom after prospecting)
    if (lastFittedRecordsRef.current !== records) {
      lastFittedRecordsRef.current = records;
      if (boundsPoints.length === 1) {
        map.setView(boundsPoints[0], 13, { animate: true });
      } else if (boundsPoints.length > 1) {
        map.fitBounds(L.latLngBounds(boundsPoints), {
          padding: [36, 36],
          maxZoom: 13,
        });
      }
    }
  }, [records, onSelectDetails, onProspectWell, prospectedWellKeys, onOpenProspectedLead]);

  // Pan & open popup when user clicks "Ver no Mapa" in the table
  useEffect(() => {
    if (!focusedRecord || focusedRecord.lat === null || focusedRecord.lng === null) return;
    const map = mapInstanceRef.current;
    if (!map) return;

    map.flyTo([focusedRecord.lat, focusedRecord.lng], 14, { duration: 0.8 });
    const marker = markerByIdRef.current.get(focusedRecord.id);
    if (marker) {
      setTimeout(() => marker.openPopup(), 350);
    }
  }, [focusedRecord]);

  const handleFitBounds = () => {
    const map = mapInstanceRef.current;
    if (!map || plottedRecords.length === 0) return;
    const pts = plottedRecords
      .filter((r) => r.lat !== null && r.lng !== null)
      .map((r) => [r.lat as number, r.lng as number] as [number, number]);
    if (pts.length === 1) {
      map.setView(pts[0], 13, { animate: true });
    } else if (pts.length > 1) {
      map.fitBounds(L.latLngBounds(pts), { padding: [36, 36], maxZoom: 13 });
    }
  };

  return (
    <section className="bg-white border border-slate-200/90 rounded-2xl overflow-hidden shadow-xs">
      {/* Map Header & Controls */}
      <div className="px-4 sm:px-5 py-3.5 border-b border-slate-100 flex flex-col md:flex-row md:items-center justify-between gap-3">
        <div className="flex items-center gap-2.5 min-w-0">
          <div className="w-8 h-8 rounded-lg bg-slate-100 text-slate-700 flex items-center justify-center shrink-0">
            <MapIcon className="w-4 h-4" />
          </div>
          <div className="min-w-0">
            <h3 className="text-sm font-bold text-slate-900 truncate">
              Mapa Georreferenciado de Poços Artesianos
            </h3>
            <p className="text-xs text-slate-500 truncate">
              <span className="font-mono tabular-nums font-semibold text-slate-700">
                {plottedRecords.length}
              </span>{' '}
              poços plotados com coordenadas WGS84 (EPSG:4326) · Clique no marcador para detalhes e rota
            </p>
          </div>
        </div>

        <div className="flex flex-wrap items-center gap-2 shrink-0">
          {/* Base Map Toggle (© Esri • OpenStreetMap) */}
          <div className="inline-flex items-center p-0.5 bg-slate-100 border border-slate-200/80 rounded-xl">
            <button
              type="button"
              onClick={() => setBaseLayer('esri_hybrid')}
              className={`inline-flex items-center gap-1 px-2.5 py-1 text-xs font-semibold rounded-lg transition-colors cursor-pointer whitespace-nowrap ${
                baseLayer === 'esri_hybrid'
                  ? 'bg-white text-slate-900 shadow-2xs'
                  : 'text-slate-600 hover:text-slate-900'
              }`}
            >
              <Layers className="w-3 h-3" />
              <span>Satélite Esri</span>
            </button>
            <button
              type="button"
              onClick={() => setBaseLayer('esri_street')}
              className={`px-2.5 py-1 text-xs font-semibold rounded-lg transition-colors cursor-pointer whitespace-nowrap ${
                baseLayer === 'esri_street'
                  ? 'bg-white text-slate-900 shadow-2xs'
                  : 'text-slate-600 hover:text-slate-900'
              }`}
            >
              Esri Mapa
            </button>
            <button
              type="button"
              onClick={() => setBaseLayer('osm')}
              className={`px-2.5 py-1 text-xs font-semibold rounded-lg transition-colors cursor-pointer whitespace-nowrap ${
                baseLayer === 'osm'
                  ? 'bg-white text-slate-900 shadow-2xs'
                  : 'text-slate-600 hover:text-slate-900'
              }`}
            >
              OpenStreetMap
            </button>
          </div>

          <button
            type="button"
            onClick={handleFitBounds}
            disabled={plottedRecords.length === 0}
            className="inline-flex items-center gap-1.5 px-3 py-1.5 text-xs font-semibold text-slate-700 hover:text-slate-900 bg-white hover:bg-slate-50 border border-slate-200 rounded-xl transition-colors cursor-pointer disabled:opacity-40 whitespace-nowrap"
            title="Centralizar mapa em todos os poços filtrados"
          >
            <Maximize2 className="w-3.5 h-3.5" />
            <span>Enquadrar Poços</span>
          </button>
        </div>
      </div>

      {/* Map Canvas */}
      <div className="relative w-full h-[380px] sm:h-[460px] lg:h-[520px] isolate bg-slate-100">
        <div ref={mapContainerRef} className="w-full h-full z-0" />

        {isLoading && (
          <div className="absolute inset-0 z-10 bg-white/70 backdrop-blur-[1px] flex items-center justify-center">
            <div className="bg-white border border-slate-200 rounded-xl px-4 py-2.5 shadow-md flex items-center gap-2 text-xs font-semibold text-slate-700">
              <Loader2 className="w-4 h-4 animate-spin text-emerald-600" />
              <span>Carregando coordenadas dos poços na API SNIRH...</span>
            </div>
          </div>
        )}
      </div>

      {/* Color Legend Strip */}
      <div className="px-4 sm:px-5 py-2.5 bg-slate-50 border-t border-slate-100 flex flex-wrap items-center justify-between gap-2 text-xs text-slate-600">
        <div className="flex flex-wrap items-center gap-x-4 gap-y-1.5">
          <span className="inline-flex items-center gap-1.5">
            <span className="w-2.5 h-2.5 rounded-full bg-emerald-600 shrink-0" />
            <span>
              Vigente (<strong className="font-mono tabular-nums">{counts.valid}</strong>)
            </span>
          </span>
          <span className="inline-flex items-center gap-1.5">
            <span className="w-2.5 h-2.5 rounded-full bg-amber-500 shrink-0" />
            <span>
              Vence em ≤ 180d (<strong className="font-mono tabular-nums">{counts.expiring}</strong>)
            </span>
          </span>
          <span className="inline-flex items-center gap-1.5">
            <span className="w-2.5 h-2.5 rounded-full bg-rose-600 shrink-0" />
            <span>
              Vencida (<strong className="font-mono tabular-nums">{counts.expired}</strong>)
            </span>
          </span>
          <span className="inline-flex items-center gap-1.5">
            <span className="w-2.5 h-2.5 rounded-full bg-slate-500 shrink-0" />
            <span>
              Sem data (<strong className="font-mono tabular-nums">{counts.unknown}</strong>)
            </span>
          </span>
        </div>

        <span className="text-[11px] text-slate-400">
          © Esri • OpenStreetMap · Fonte: ANA / SNIRH
        </span>
      </div>
    </section>
  );
};
