import React, { useMemo, useState } from 'react';
import {
  ResponsiveContainer,
  BarChart,
  Bar,
  XAxis,
  YAxis,
  CartesianGrid,
  Tooltip,
  Legend,
  Cell,
  PieChart,
  Pie,
} from 'recharts';
import { LEAD_STAGES } from '../../types';
import { useLeads } from '../../context/LeadContext';
import { useCommercial } from '../../context/CommercialContext';
import { extractWellInfoFromLead } from '../../lib/commercialUtils';
import { formatBRL } from '../../lib/utils';
import { BarChart3, Droplets, Target, TrendingUp, Users } from 'lucide-react';

type PeriodFilter = '30d' | '90d' | 'year' | 'all';

const STAGE_COLORS: Record<string, string> = {
  Prospecção: '#64748b',
  'Primeiro Contato': '#0284c7',
  'Proposta Enviada': '#d97706',
  Negociação: '#7c3aed',
  Ganha: '#059669',
  Perdida: '#dc2626',
};

const ORIGIN_COLORS = ['#0284c7', '#059669'];

export const BiDashboardPanel: React.FC = () => {
  const { leads } = useLeads();
  const { proposals } = useCommercial();
  const [period, setPeriod] = useState<PeriodFilter>('all');

  const scopedLeads = useMemo(() => {
    if (period === 'all') return leads;
    const now = Date.now();
    const days = period === '30d' ? 30 : period === '90d' ? 90 : 365;
    const cutoff = now - days * 24 * 3600000;
    return leads.filter((l) => {
      const ts = new Date(l.created_at || l.updated_at || Date.now()).getTime();
      return Number.isNaN(ts) || ts >= cutoff;
    });
  }, [leads, period]);

  const metrics = useMemo(() => {
    const total = scopedLeads.length;
    const wonLeads = scopedLeads.filter((l) => l.estagio === 'Ganha');
    const activeLeads = scopedLeads.filter((l) => l.estagio !== 'Ganha' && l.estagio !== 'Perdida');

    const wonValue = wonLeads.reduce((s, l) => s + (Number(l.valor_proposta) || 0), 0);
    const activeValue = activeLeads.reduce((s, l) => s + (Number(l.valor_proposta) || 0), 0);
    const avgTicket = wonLeads.length > 0 ? wonValue / wonLeads.length : 0;
    const conversionRate = total > 0 ? (wonLeads.length / total) * 100 : 0;

    const snirhLeads = scopedLeads.filter((l) => extractWellInfoFromLead(l).isFromSnirh);
    const snirhWon = snirhLeads.filter((l) => l.estagio === 'Ganha');
    const snirhConversion = snirhLeads.length > 0 ? (snirhWon.length / snirhLeads.length) * 100 : 0;

    return {
      total,
      wonCount: wonLeads.length,
      wonValue,
      activeCount: activeLeads.length,
      activeValue,
      avgTicket,
      conversionRate,
      snirhCount: snirhLeads.length,
      snirhWonCount: snirhWon.length,
      snirhConversion,
    };
  }, [scopedLeads]);

  // Chart 1: Funnel by stage
  const funnelData = useMemo(() => {
    return LEAD_STAGES.map((stage) => {
      const group = scopedLeads.filter((l) => l.estagio === stage);
      const valor = group.reduce((s, l) => s + (Number(l.valor_proposta) || 0), 0);
      return {
        stage,
        quantidade: group.length,
        valor,
        color: STAGE_COLORS[stage] || '#475569',
      };
    });
  }, [scopedLeads]);

  // Chart 2: Monthly Forecast vs Closed Revenue
  const monthlyData = useMemo(() => {
    const buckets = new Map<string, { label: string; sortKey: string; previsto: number; fechado: number }>();

    scopedLeads.forEach((lead) => {
      const d = new Date(lead.created_at || lead.updated_at || Date.now());
      if (Number.isNaN(d.getTime())) return;
      const sortKey = `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}`;
      const label = d.toLocaleDateString('pt-BR', { month: 'short', year: '2-digit' });
      const entry = buckets.get(sortKey) || { label, sortKey, previsto: 0, fechado: 0 };
      const val = Number(lead.valor_proposta) || 0;

      if (lead.estagio === 'Ganha') {
        entry.fechado += val;
      } else if (lead.estagio !== 'Perdida') {
        entry.previsto += val;
      }
      buckets.set(sortKey, entry);
    });

    return Array.from(buckets.values())
      .sort((a, b) => a.sortKey.localeCompare(b.sortKey))
      .slice(-6);
  }, [scopedLeads]);

  // Chart 3: Seller Performance Ranking
  const sellerData = useMemo(() => {
    const map = new Map<
      string,
      { nome: string; leads: number; fechados: number; valorFechado: number; emAberto: number }
    >();

    scopedLeads.forEach((lead) => {
      const nome = lead.vendedor_nome || 'Equipe Comercial';
      const entry = map.get(nome) || {
        nome,
        leads: 0,
        fechados: 0,
        valorFechado: 0,
        emAberto: 0,
      };
      entry.leads += 1;
      const val = Number(lead.valor_proposta) || 0;
      if (lead.estagio === 'Ganha') {
        entry.fechados += 1;
        entry.valorFechado += val;
      } else if (lead.estagio !== 'Perdida') {
        entry.emAberto += val;
      }
      map.set(nome, entry);
    });

    return Array.from(map.values())
      .map((item) => ({
        ...item,
        taxa: item.leads > 0 ? Math.round((item.fechados / item.leads) * 100) : 0,
      }))
      .sort((a, b) => b.valorFechado - a.valorFechado || b.leads - a.leads);
  }, [scopedLeads]);

  // Chart 4: Origin Breakdown (SNIRH vs Manual) + Decline Reasons
  const originData = useMemo(() => {
    const snirh = metrics.snirhCount;
    const manual = Math.max(0, metrics.total - snirh);
    return [
      { name: 'Poços ANA/SNIRH', value: snirh },
      { name: 'Prospecção Direta', value: manual },
    ].filter((d) => d.value > 0);
  }, [metrics.snirhCount, metrics.total]);

  const declineReasons = useMemo(() => {
    const counts = new Map<string, number>();
    scopedLeads
      .filter((l) => l.estagio === 'Perdida')
      .forEach((l) => {
        const reason = (l.motivo_declinio || 'Sem motivo registrado').trim();
        const shortReason = reason.length > 56 ? `${reason.slice(0, 56)}…` : reason;
        counts.set(shortReason, (counts.get(shortReason) || 0) + 1);
      });
    return Array.from(counts.entries())
      .map(([motivo, qtd]) => ({ motivo, qtd }))
      .sort((a, b) => b.qtd - a.qtd)
      .slice(0, 5);
  }, [scopedLeads]);

  return (
    <div className="space-y-5">
      {/* Period Selector */}
      <div className="bg-white border border-slate-200 rounded-xl p-4 flex flex-col sm:flex-row sm:items-center justify-between gap-3">
        <div>
          <h2 className="text-sm font-bold text-slate-900">
            Painel de BI & Inteligência de Conversão
          </h2>
          <p className="text-xs text-slate-500">
            Indicadores calculados em tempo real sobre a carteira visível ·{' '}
            <span className="font-mono tabular-nums font-semibold text-slate-700">
              {scopedLeads.length}
            </span>{' '}
            oportunidades e{' '}
            <span className="font-mono tabular-nums font-semibold text-slate-700">
              {proposals.length}
            </span>{' '}
            propostas emitidas
          </p>
        </div>

        <div className="inline-flex items-center gap-1 p-1 bg-slate-100 rounded-lg w-fit">
          {(
            [
              { id: '30d', label: '30 dias' },
              { id: '90d', label: '90 dias' },
              { id: 'year', label: '12 meses' },
              { id: 'all', label: 'Todo período' },
            ] as const
          ).map((p) => (
            <button
              key={p.id}
              type="button"
              onClick={() => setPeriod(p.id)}
              className={`px-3 py-1.5 text-xs font-semibold rounded-md transition-colors cursor-pointer whitespace-nowrap ${
                period === p.id
                  ? 'bg-white text-slate-900 shadow-2xs'
                  : 'text-slate-600 hover:text-slate-900'
              }`}
            >
              {p.label}
            </button>
          ))}
        </div>
      </div>

      {/* KPI Row */}
      <div className="grid grid-cols-1 sm:grid-cols-2 xl:grid-cols-4 gap-3">
        <div className="bg-white border border-slate-200 rounded-xl p-4">
          <div className="flex items-center justify-between text-xs font-semibold text-slate-600">
            <span>Taxa de Conversão Geral</span>
            <Target className="w-4 h-4 text-emerald-600" />
          </div>
          <div className="mt-2 text-2xl font-bold font-mono tabular-nums text-slate-900">
            {metrics.conversionRate.toFixed(1)}%
          </div>
          <p className="mt-1 text-[11px] text-slate-500 font-mono tabular-nums">
            {metrics.wonCount} fechados de {metrics.total} leads
          </p>
        </div>

        <div className="bg-white border border-slate-200 rounded-xl p-4">
          <div className="flex items-center justify-between text-xs font-semibold text-slate-600">
            <span>Origem Poços SNIRH</span>
            <Droplets className="w-4 h-4 text-sky-600" />
          </div>
          <div className="mt-2 text-2xl font-bold font-mono tabular-nums text-sky-700">
            {metrics.snirhCount}
          </div>
          <p className="mt-1 text-[11px] text-slate-500 font-mono tabular-nums">
            {metrics.snirhWonCount} ganhos ({metrics.snirhConversion.toFixed(0)}% conversão)
          </p>
        </div>

        <div className="bg-white border border-slate-200 rounded-xl p-4">
          <div className="flex items-center justify-between text-xs font-semibold text-slate-600">
            <span>Ticket Médio Fechado</span>
            <TrendingUp className="w-4 h-4 text-emerald-600" />
          </div>
          <div className="mt-2 text-2xl font-bold font-mono tabular-nums text-emerald-700">
            {formatBRL(metrics.avgTicket)}
          </div>
          <p className="mt-1 text-[11px] text-slate-500 font-mono tabular-nums">
            Total ganho: {formatBRL(metrics.wonValue)}
          </p>
        </div>

        <div className="bg-white border border-slate-200 rounded-xl p-4">
          <div className="flex items-center justify-between text-xs font-semibold text-slate-600">
            <span>Pipeline em Aberto</span>
            <BarChart3 className="w-4 h-4 text-amber-600" />
          </div>
          <div className="mt-2 text-2xl font-bold font-mono tabular-nums text-slate-900">
            {formatBRL(metrics.activeValue)}
          </div>
          <p className="mt-1 text-[11px] text-slate-500 font-mono tabular-nums">
            {metrics.activeCount} oportunidades ativas
          </p>
        </div>
      </div>

      {/* Charts Row 1 */}
      <div className="grid grid-cols-1 xl:grid-cols-2 gap-5">
        {/* Funnel Distribution */}
        <section className="bg-white border border-slate-200 rounded-xl p-5">
          <div className="mb-4">
            <h3 className="text-sm font-bold text-slate-900">Funil de Oportunidades por Estágio</h3>
            <p className="text-xs text-slate-500">
              Volume de leads em cada etapa para identificar gargalos de conversão
            </p>
          </div>
          <div className="h-72 w-full">
            <ResponsiveContainer width="100%" height="100%">
              <BarChart
                data={funnelData}
                layout="vertical"
                margin={{ top: 4, right: 24, left: 16, bottom: 4 }}
              >
                <CartesianGrid strokeDasharray="3 3" stroke="#e2e8f0" horizontal={false} />
                <XAxis
                  type="number"
                  allowDecimals={false}
                  tick={{ fontSize: 11, fill: '#64748b' }}
                />
                <YAxis
                  type="category"
                  dataKey="stage"
                  width={118}
                  tick={{ fontSize: 11, fill: '#334155', fontWeight: 600 }}
                />
                <Tooltip
                  formatter={(value: unknown, _name: unknown, props: { payload?: { valor?: number } }) => [
                    `${Number(value)} leads (${formatBRL(props?.payload?.valor || 0)})`,
                    'Volume',
                  ]}
                  contentStyle={{
                    borderRadius: '10px',
                    border: '1px solid #e2e8f0',
                    fontSize: '12px',
                  }}
                />
                <Bar dataKey="quantidade" radius={[0, 6, 6, 0]} barSize={22}>
                  {funnelData.map((entry) => (
                    <Cell key={entry.stage} fill={entry.color} />
                  ))}
                </Bar>
              </BarChart>
            </ResponsiveContainer>
          </div>
        </section>

        {/* Monthly Forecast vs Closed */}
        <section className="bg-white border border-slate-200 rounded-xl p-5">
          <div className="mb-4">
            <h3 className="text-sm font-bold text-slate-900">
              Receita em Negociação vs. Fechada por Mês
            </h3>
            <p className="text-xs text-slate-500">
              Evolução mensal do volume financeiro criado e convertido em contratos ganhos
            </p>
          </div>
          {monthlyData.length === 0 ? (
            <div className="h-72 flex items-center justify-center text-xs text-slate-400">
              Sem movimentação financeira no período selecionado.
            </div>
          ) : (
            <div className="h-72 w-full">
              <ResponsiveContainer width="100%" height="100%">
                <BarChart data={monthlyData} margin={{ top: 4, right: 16, left: 8, bottom: 4 }}>
                  <CartesianGrid strokeDasharray="3 3" stroke="#e2e8f0" vertical={false} />
                  <XAxis dataKey="label" tick={{ fontSize: 11, fill: '#475569' }} />
                  <YAxis
                    tick={{ fontSize: 11, fill: '#64748b' }}
                    tickFormatter={(v) =>
                      v >= 1000 ? `R$ ${Math.round(v / 1000)}k` : `R$ ${v}`
                    }
                  />
                  <Tooltip
                    formatter={(value: unknown, name: unknown) => [
                      formatBRL(Number(value) || 0),
                      name === 'fechado' ? 'Receita Fechada' : 'Em Aberto / Previsto',
                    ]}
                    contentStyle={{
                      borderRadius: '10px',
                      border: '1px solid #e2e8f0',
                      fontSize: '12px',
                    }}
                  />
                  <Legend
                    formatter={(val) => (val === 'fechado' ? 'Fechado (Ganha)' : 'Previsto (Ativos)')}
                    wrapperStyle={{ fontSize: '11px' }}
                  />
                  <Bar dataKey="previsto" fill="#94a3b8" radius={[6, 6, 0, 0]} maxBarSize={32} />
                  <Bar dataKey="fechado" fill="#059669" radius={[6, 6, 0, 0]} maxBarSize={32} />
                </BarChart>
              </ResponsiveContainer>
            </div>
          )}
        </section>
      </div>

      {/* Charts Row 2 */}
      <div className="grid grid-cols-1 xl:grid-cols-12 gap-5">
        {/* Seller Ranking */}
        <section className="xl:col-span-7 bg-white border border-slate-200 rounded-xl p-5 space-y-4">
          <div className="flex items-center justify-between">
            <div>
              <h3 className="text-sm font-bold text-slate-900">Desempenho por Vendedor</h3>
              <p className="text-xs text-slate-500">
                Ranking de leads trabalhados, fechamentos e valor convertido
              </p>
            </div>
            <Users className="w-4 h-4 text-slate-400" />
          </div>

          {sellerData.length === 0 ? (
            <p className="py-10 text-center text-xs text-slate-400">
              Nenhum vendedor com leads registrados neste período.
            </p>
          ) : (
            <div className="overflow-x-auto">
              <table className="w-full text-left border-collapse text-xs">
                <thead>
                  <tr className="bg-slate-50 border-y border-slate-200 text-slate-600 text-[11px] font-semibold">
                    <th className="py-2.5 px-3">Vendedor</th>
                    <th className="py-2.5 px-3 text-right">Leads</th>
                    <th className="py-2.5 px-3 text-right">Ganhos</th>
                    <th className="py-2.5 px-3 text-right">Conversão</th>
                    <th className="py-2.5 px-3 text-right">Em Aberto</th>
                    <th className="py-2.5 px-3 text-right">Fechado</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-slate-100">
                  {sellerData.map((row) => (
                    <tr key={row.nome} className="hover:bg-slate-50/70">
                      <td className="py-2.5 px-3 font-semibold text-slate-900">{row.nome}</td>
                      <td className="py-2.5 px-3 text-right font-mono tabular-nums text-slate-700">
                        {row.leads}
                      </td>
                      <td className="py-2.5 px-3 text-right font-mono tabular-nums font-semibold text-emerald-700">
                        {row.fechados}
                      </td>
                      <td className="py-2.5 px-3 text-right font-mono tabular-nums text-slate-700">
                        {row.taxa}%
                      </td>
                      <td className="py-2.5 px-3 text-right font-mono tabular-nums text-slate-600">
                        {formatBRL(row.emAberto)}
                      </td>
                      <td className="py-2.5 px-3 text-right font-mono tabular-nums font-bold text-emerald-700">
                        {formatBRL(row.valorFechado)}
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          )}
        </section>

        {/* Origin & Decline Breakdown */}
        <section className="xl:col-span-5 bg-white border border-slate-200 rounded-xl p-5 space-y-5">
          <div>
            <h3 className="text-sm font-bold text-slate-900">
              Origem dos Leads (SNIRH vs. Direta)
            </h3>
            <p className="text-xs text-slate-500">
              Participação dos poços captados na base ANA/SNIRH no pipeline
            </p>
          </div>

          {originData.length === 0 ? (
            <p className="py-6 text-center text-xs text-slate-400">Sem leads no período.</p>
          ) : (
            <div className="flex flex-col sm:flex-row items-center gap-4">
              <div className="h-44 w-44 shrink-0">
                <ResponsiveContainer width="100%" height="100%">
                  <PieChart>
                    <Pie
                      data={originData}
                      dataKey="value"
                      nameKey="name"
                      innerRadius={42}
                      outerRadius={68}
                      paddingAngle={3}
                    >
                      {originData.map((entry, idx) => (
                        <Cell key={entry.name} fill={ORIGIN_COLORS[idx % ORIGIN_COLORS.length]} />
                      ))}
                    </Pie>
                    <Tooltip
                      formatter={(val: unknown) => [`${Number(val)} leads`, 'Quantidade']}
                      contentStyle={{
                        borderRadius: '8px',
                        border: '1px solid #e2e8f0',
                        fontSize: '12px',
                      }}
                    />
                  </PieChart>
                </ResponsiveContainer>
              </div>
              <div className="flex-1 space-y-2.5 w-full text-xs">
                {originData.map((entry, idx) => {
                  const pct = metrics.total > 0 ? Math.round((entry.value / metrics.total) * 100) : 0;
                  return (
                    <div key={entry.name} className="space-y-1">
                      <div className="flex items-center justify-between">
                        <span className="font-semibold text-slate-800">{entry.name}</span>
                        <span className="font-mono tabular-nums font-bold text-slate-900">
                          {entry.value} ({pct}%)
                        </span>
                      </div>
                      <div className="h-1.5 bg-slate-100 rounded-full overflow-hidden">
                        <div
                          className="h-full rounded-full"
                          style={{
                            width: `${pct}%`,
                            backgroundColor: ORIGIN_COLORS[idx % ORIGIN_COLORS.length],
                          }}
                        />
                      </div>
                    </div>
                  );
                })}
              </div>
            </div>
          )}

          {/* Top Decline Reasons */}
          <div className="pt-4 border-t border-slate-100 space-y-2.5">
            <h4 className="text-xs font-bold text-slate-800">Principais Motivos de Declínio / Perda</h4>
            {declineReasons.length === 0 ? (
              <p className="text-xs text-slate-400">
                Nenhum lead declinado neste período.
              </p>
            ) : (
              <ul className="space-y-2 text-xs">
                {declineReasons.map((item) => (
                  <li
                    key={item.motivo}
                    className="flex items-center justify-between gap-2 text-slate-700"
                  >
                    <span className="truncate">{item.motivo}</span>
                    <span className="font-mono tabular-nums font-bold text-rose-700 shrink-0">
                      {item.qtd}x
                    </span>
                  </li>
                ))}
              </ul>
            )}
          </div>
        </section>
      </div>
    </div>
  );
};
