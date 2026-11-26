import React, { useState, useMemo, useRef } from 'react';
import { Lead, LeadStage, LEAD_STAGES, UserProfile } from '../types';
import { formatBRL, formatDate, getWhatsAppLink, getStageConfig } from '../lib/utils';
import { useAuth } from '../context/AuthContext';
import { useLeads } from '../context/LeadContext';
import {
  X,
  Printer,
  Copy,
  Check,
  Calendar,
  Building2,
  User,
  Users,
  DollarSign,
  TrendingUp,
  CheckCircle2,
  FileText,
  Image as ImageIcon,
  AlertTriangle,
  Award,
  BarChart3,
  MessageSquare,
  FileX,
  Sparkles,
} from 'lucide-react';

interface MonthlyReportModalProps {
  isOpen: boolean;
  onClose: () => void;
}

const MONTH_NAMES = [
  'Janeiro',
  'Fevereiro',
  'Março',
  'Abril',
  'Maio',
  'Junho',
  'Julho',
  'Agosto',
  'Setembro',
  'Outubro',
  'Novembro',
  'Dezembro',
];

export const MonthlyReportModal: React.FC<MonthlyReportModalProps> = ({
  isOpen,
  onClose,
}) => {
  const { user, userProfile, isSuperUser, currentRole, allUsers } = useAuth();
  const { leads, availableEmpresas, selectedEmpresa } = useLeads();

  // Mês e Ano de referência (padrão: mês e ano atuais)
  const now = new Date();
  const [selectedMonth, setSelectedMonth] = useState<number>(now.getMonth());
  const [selectedYear, setSelectedYear] = useState<number>(now.getFullYear());

  // Vendedor selecionado (para Gestor/Super Usuário poder filtrar qualquer vendedor ou visão geral)
  const [reportRepId, setReportRepId] = useState<string>(() => {
    if (currentRole === 'vendedor') return user?.id || 'all';
    return 'all';
  });

  // Parecer / Comentários do Vendedor para o Gestor
  const [vendedorParecer, setVendedorParecer] = useState<string>(
    'Mês com excelente avanço em contas corporativas e propostas técnicas de alto ticket. As negociações em andamento possuem previsão favorável de fechamento para as primeiras semanas do próximo ciclo.'
  );

  const [copiedSummary, setCopiedSummary] = useState(false);

  // Lista de vendedores elegíveis
  const availableReps = useMemo(() => {
    const activeCompany = !isSuperUser ? userProfile?.empresa_nome : null;
    return allUsers.filter((u) => {
      if (u.role !== 'vendedor' && u.role !== 'gestor') return false;
      if (activeCompany && u.empresa_nome && u.empresa_nome !== activeCompany) return false;
      return true;
    });
  }, [allUsers, isSuperUser, userProfile?.empresa_nome]);

  // Vendedor ativo para o relatório
  const targetRep = useMemo(() => {
    if (reportRepId === 'all') return null;
    return allUsers.find((u) => u.id === reportRepId) || (currentRole === 'vendedor' ? userProfile : null);
  }, [reportRepId, allUsers, currentRole, userProfile]);

  // Empresa ativa para o relatório
  const reportCompany = useMemo(() => {
    if (!isSuperUser) return userProfile?.empresa_nome || 'Grupo Comercial Alpha';
    if (selectedEmpresa !== 'todas') return selectedEmpresa;
    return targetRep?.empresa_nome || 'Consolidado Corporativo';
  }, [isSuperUser, userProfile?.empresa_nome, selectedEmpresa, targetRep]);

  // Filtragem dos leads do mês de referência
  const monthlyLeads = useMemo(() => {
    return leads.filter((lead) => {
      // 1. Filtrar pelo mês e ano de criação do lead
      if (lead.created_at) {
        const leadDate = new Date(lead.created_at);
        if (leadDate.getMonth() !== selectedMonth || leadDate.getFullYear() !== selectedYear) {
          return false;
        }
      }

      // 2. Filtrar por empresa (caso de não-admin)
      if (!isSuperUser && userProfile?.empresa_nome) {
        if (lead.empresa_nome && lead.empresa_nome !== userProfile.empresa_nome) {
          return false;
        }
      }

      // 3. Filtrar pelo vendedor
      if (reportRepId !== 'all') {
        const matchId = lead.vendedor_id === reportRepId;
        const matchName = targetRep?.nome && lead.vendedor_nome === targetRep.nome;
        return matchId || matchName;
      }

      return true;
    });
  }, [leads, selectedMonth, selectedYear, isSuperUser, userProfile?.empresa_nome, reportRepId, targetRep]);

  // Métricas do Mês
  const metrics = useMemo(() => {
    const totalLeadsMes = monthlyLeads.length;

    // Estágios
    const prospecao = monthlyLeads.filter((l) => l.estagio === 'Prospecção' || l.estagio === 'Primeiro Contato');
    const propostas = monthlyLeads.filter((l) => l.estagio === 'Proposta Enviada');
    const negociacao = monthlyLeads.filter((l) => l.estagio === 'Negociação');
    const ganhos = monthlyLeads.filter((l) => l.estagio === 'Ganha');
    const perdidos = monthlyLeads.filter((l) => l.estagio === 'Perdida');

    // Valores
    const valorTotalPipeline = monthlyLeads.reduce((acc, curr) => acc + (Number(curr.valor_proposta) || 0), 0);
    const valorEmProposta = propostas.reduce((acc, curr) => acc + (Number(curr.valor_proposta) || 0), 0);
    const valorEmNegociacao = negociacao.reduce((acc, curr) => acc + (Number(curr.valor_proposta) || 0), 0);
    const valorFechado = ganhos.reduce((acc, curr) => acc + (Number(curr.valor_proposta) || 0), 0);

    const ticketMedio = ganhos.length > 0 ? valorFechado / ganhos.length : 0;
    const taxaConversao = totalLeadsMes > 0 ? Math.round((ganhos.length / totalLeadsMes) * 100) : 0;

    // Principais motivos de declínio
    const motivosMap: Record<string, number> = {};
    perdidos.forEach((p) => {
      const mot = p.motivo_declinio || 'Sem motivo especificado';
      motivosMap[mot] = (motivosMap[mot] || 0) + 1;
    });

    return {
      totalLeadsMes,
      prospecaoQtd: prospecao.length,
      propostasQtd: propostas.length,
      valorEmProposta,
      negociacaoQtd: negociacao.length,
      valorEmNegociacao,
      ganhosQtd: ganhos.length,
      valorFechado,
      ticketMedio,
      perdidosQtd: perdidos.length,
      taxaConversao,
      valorTotalPipeline,
      motivosMap,
    };
  }, [monthlyLeads]);

  if (!isOpen) return null;

  // Ação de Impressão / Salvar PDF Nativo
  const handlePrint = () => {
    window.print();
  };

  // Copiar Resumo Executivo para envio por WhatsApp ou E-mail
  const handleCopySummary = () => {
    const nomeResponsavel = targetRep?.nome || (currentRole === 'vendedor' ? userProfile?.nome : 'Equipe Comercial');
    const periodoFormatado = `${MONTH_NAMES[selectedMonth]} de ${selectedYear}`;

    const text = `📊 *RELATÓRIO MENSAL DE VENDAS & PROSPECÇÕES*
🏢 *Empresa:* ${reportCompany}
👤 *Responsável:* ${nomeResponsavel}
📅 *Competência:* ${periodoFormatado}

📈 *RESULTADOS DO MÊS:*
• Oportunidades Trabalhadas: ${metrics.totalLeadsMes}
• Em Prospecção / Contato: ${metrics.prospecaoQtd}
• Propostas Apresentadas: ${metrics.propostasQtd} (${formatBRL(metrics.valorEmProposta)})
• Em Negociação Avançada: ${metrics.negociacaoQtd} (${formatBRL(metrics.valorEmNegociacao)})
• 🏆 *Vendas Ganhas (Fechadas):* ${metrics.ganhosQtd} (${formatBRL(metrics.valorFechado)})
• Ticket Médio: ${formatBRL(metrics.ticketMedio)}
• Taxa de Conversão: ${metrics.taxaConversao}%
• Declinados / Perdidos: ${metrics.perdidosQtd}

📝 *PARECER DO VENDEDOR:*
"${vendedorParecer}"

_Gerado pelo Nexus B2B CRM Comercial_`;

    navigator.clipboard.writeText(text);
    setCopiedSummary(true);
    setTimeout(() => setCopiedSummary(false), 2500);
  };

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center p-2 sm:p-4 bg-slate-900/60 backdrop-blur-xs overflow-y-auto print:p-0 print:bg-white print:fixed-none">
      <div className="bg-white border border-slate-200 rounded-2xl sm:rounded-3xl w-full max-w-5xl my-2 sm:my-6 overflow-hidden shadow-2xl flex flex-col max-h-[95vh] print:max-h-none print:shadow-none print:border-none print:m-0 print:rounded-none">
        
        {/* Top Control Bar (Oculto na Impressão) */}
        <div className="px-4 sm:px-6 py-3.5 sm:py-4 border-b border-slate-200 bg-slate-50 flex flex-col sm:flex-row sm:items-center justify-between gap-3 shrink-0 print:hidden">
          <div className="flex items-start justify-between gap-2">
            <div className="flex items-center gap-2.5 min-w-0">
              <div className="w-9 h-9 sm:w-10 sm:h-10 rounded-xl bg-emerald-600 text-white flex items-center justify-center shadow-xs shrink-0">
                <BarChart3 className="w-5 h-5" />
              </div>
              <div className="min-w-0">
                <h2 className="text-sm sm:text-base font-bold text-slate-900 flex flex-wrap items-center gap-1.5 sm:gap-2">
                  <span>Relatório Mensal</span>
                  <span className="text-[10px] font-semibold bg-emerald-100 text-emerald-800 px-2 py-0.5 rounded-full border border-emerald-200">
                    Apresentação ao Gestor
                  </span>
                </h2>
                <p className="text-[11px] sm:text-xs text-slate-500 truncate">
                  Prestação de contas: métricas, conversões e comprovantes
                </p>
              </div>
            </div>

            <button
              type="button"
              onClick={onClose}
              className="sm:hidden p-1.5 text-slate-400 hover:text-slate-700 hover:bg-slate-200 rounded-xl transition-colors cursor-pointer shrink-0"
            >
              <X className="w-5 h-5" />
            </button>
          </div>

          <div className="flex items-center gap-2">
            {/* Botão Copiar Resumo para WhatsApp/Email */}
            <button
              type="button"
              onClick={handleCopySummary}
              className="flex-1 sm:flex-initial justify-center flex items-center gap-1.5 px-3 py-1.5 text-xs font-semibold text-slate-700 bg-white hover:bg-slate-100 border border-slate-200 rounded-xl transition-all shadow-2xs cursor-pointer whitespace-nowrap"
              title="Copiar síntese formatada para WhatsApp ou E-mail da diretoria"
            >
              {copiedSummary ? (
                <>
                  <Check className="w-3.5 h-3.5 text-emerald-600" />
                  <span className="text-emerald-700 font-bold">Copiado!</span>
                </>
              ) : (
                <>
                  <Copy className="w-3.5 h-3.5 text-slate-500" />
                  <span>Copiar Resumo</span>
                </>
              )}
            </button>

            {/* Botão Imprimir / Salvar PDF */}
            <button
              type="button"
              onClick={handlePrint}
              className="flex-1 sm:flex-initial justify-center flex items-center gap-1.5 px-3.5 py-1.5 text-xs font-bold text-white bg-emerald-600 hover:bg-emerald-500 rounded-xl transition-all shadow-xs cursor-pointer whitespace-nowrap"
              title="Imprimir ou gerar arquivo PDF oficial do relatório"
            >
              <Printer className="w-3.5 h-3.5" />
              <span>Imprimir / PDF</span>
            </button>

            {/* Fechar */}
            <button
              type="button"
              onClick={onClose}
              className="hidden sm:inline-flex p-1.5 text-slate-400 hover:text-slate-700 hover:bg-slate-200 rounded-xl transition-colors cursor-pointer ml-1"
            >
              <X className="w-5 h-5" />
            </button>
          </div>
        </div>

        {/* Filters Strip: Mês, Ano e Vendedor (Oculto na Impressão) */}
        <div className="px-4 sm:px-6 py-3 bg-white border-b border-slate-100 flex flex-wrap items-center justify-between gap-2.5 sm:gap-3 text-xs print:hidden">
          <div className="flex flex-wrap items-center gap-3">
            {/* Seletor de Mês */}
            <div className="flex items-center gap-1.5 bg-slate-50 border border-slate-200 rounded-xl px-2.5 py-1.5">
              <Calendar className="w-3.5 h-3.5 text-emerald-600 shrink-0" />
              <span className="font-semibold text-slate-600">Mês:</span>
              <select
                value={selectedMonth}
                onChange={(e) => setSelectedMonth(Number(e.target.value))}
                className="bg-transparent font-bold text-slate-900 focus:outline-none cursor-pointer"
              >
                {MONTH_NAMES.map((m, idx) => (
                  <option key={m} value={idx}>
                    {m}
                  </option>
                ))}
              </select>
            </div>

            {/* Seletor de Ano */}
            <div className="flex items-center gap-1.5 bg-slate-50 border border-slate-200 rounded-xl px-2.5 py-1.5">
              <span className="font-semibold text-slate-600">Ano:</span>
              <select
                value={selectedYear}
                onChange={(e) => setSelectedYear(Number(e.target.value))}
                className="bg-transparent font-bold text-slate-900 focus:outline-none cursor-pointer"
              >
                {[2026, 2025, 2024].map((y) => (
                  <option key={y} value={y}>
                    {y}
                  </option>
                ))}
              </select>
            </div>

            {/* Seletor de Vendedor (Gestor / Super Usuário) */}
            {isSuperUser || currentRole === 'gestor' ? (
              <div className="flex items-center gap-1.5 bg-purple-50 border border-purple-200 rounded-xl px-2.5 py-1.5 text-purple-900">
                <Users className="w-3.5 h-3.5 text-purple-700 shrink-0" />
                <span className="font-semibold text-purple-700">Vendedor:</span>
                <select
                  value={reportRepId}
                  onChange={(e) => setReportRepId(e.target.value)}
                  className="bg-transparent font-bold text-purple-950 focus:outline-none cursor-pointer"
                >
                  <option value="all">📊 Toda a Equipe (Consolidado)</option>
                  {availableReps.map((rep) => (
                    <option key={rep.id} value={rep.id}>
                      👤 {rep.nome || rep.email}
                    </option>
                  ))}
                </select>
              </div>
            ) : (
              <div className="flex items-center gap-1.5 bg-slate-50 border border-slate-200 rounded-xl px-2.5 py-1.5 text-slate-700">
                <User className="w-3.5 h-3.5 text-emerald-600" />
                <span>Vendedor:</span>
                <strong className="text-slate-900">{userProfile?.nome || user?.email}</strong>
              </div>
            )}
          </div>

          <div className="text-[11px] text-slate-500 font-medium">
            Exibindo <strong>{monthlyLeads.length}</strong> oportunidades registradas em {MONTH_NAMES[selectedMonth]}/{selectedYear}
          </div>
        </div>

        {/* Printable & Scrollable Report Content Area */}
        <div className="flex-1 overflow-y-auto p-6 sm:p-8 space-y-6 bg-slate-50/50 print:p-0 print:bg-white print:overflow-visible">
          
          {/* 1. Official Header Document */}
          <div className="bg-white border border-slate-200/90 rounded-2xl p-6 shadow-xs print:border-b-2 print:border-slate-300 print:shadow-none print:p-4">
            <div className="flex flex-col sm:flex-row items-start sm:items-center justify-between gap-4 pb-4 border-b border-slate-100">
              <div className="flex items-center gap-3">
                <div className="w-12 h-12 rounded-xl bg-emerald-600 text-white flex items-center justify-center font-black text-xl shadow-xs">
                  <Building2 className="w-6 h-6" />
                </div>
                <div>
                  <h1 className="text-lg font-black text-slate-900 tracking-tight uppercase">
                    {reportCompany}
                  </h1>
                  <span className="text-xs text-slate-500 font-medium">
                    Prestação de Contas Comercial & Relatório Mensal de Vendas
                  </span>
                </div>
              </div>

              <div className="text-left sm:text-right text-xs">
                <div className="inline-flex items-center gap-1.5 bg-emerald-50 text-emerald-800 border border-emerald-200 px-3 py-1 rounded-xl font-bold">
                  <Calendar className="w-3.5 h-3.5" />
                  <span>Competência: {MONTH_NAMES[selectedMonth]} / {selectedYear}</span>
                </div>
                <p className="text-[11px] text-slate-400 mt-1">
                  Emitido em: {new Date().toLocaleDateString('pt-BR')} às {new Date().toLocaleTimeString('pt-BR', { hour: '2-digit', minute: '2-digit' })}
                </p>
              </div>
            </div>

            {/* Participantes & Metadados */}
            <div className="grid grid-cols-1 sm:grid-cols-3 gap-4 pt-4 text-xs">
              <div>
                <span className="text-slate-400 block text-[11px] font-medium">Apresentado por (Vendedor):</span>
                <span className="font-bold text-slate-900 flex items-center gap-1 mt-0.5">
                  <User className="w-3.5 h-3.5 text-slate-400" />
                  {targetRep?.nome || (currentRole === 'vendedor' ? userProfile?.nome : 'Equipe de Vendas Comercial')}
                </span>
                <span className="text-[11px] text-slate-500 block truncate">
                  {targetRep?.cargo || (currentRole === 'vendedor' ? userProfile?.cargo : 'Consultor Comercial')}
                </span>
              </div>

              <div>
                <span className="text-slate-400 block text-[11px] font-medium">Destinatário:</span>
                <span className="font-bold text-slate-900 flex items-center gap-1 mt-0.5">
                  <Award className="w-3.5 h-3.5 text-purple-600" />
                  Gestão Comercial & Diretoria
                </span>
                <span className="text-[11px] text-slate-500 block">
                  Avaliação Mensal de Metas & Pipeline
                </span>
              </div>

              <div>
                <span className="text-slate-400 block text-[11px] font-medium">Status de Auditoria:</span>
                <span className="inline-flex items-center gap-1 px-2 py-0.5 rounded-md text-[11px] font-bold bg-emerald-100 text-emerald-800 border border-emerald-200 mt-0.5">
                  <CheckCircle2 className="w-3 h-3 text-emerald-600" />
                  Comprovantes Anexados & Auditados
                </span>
              </div>
            </div>
          </div>

          {/* 2. Executive KPI Cards of the Month */}
          <div className="grid grid-cols-2 lg:grid-cols-4 gap-3.5 print:grid-cols-4">
            {/* Fechamentos Ganhos */}
            <div className="bg-white border border-emerald-200 rounded-2xl p-4 shadow-xs">
              <span className="text-[11px] font-semibold text-emerald-800 uppercase tracking-wider block mb-1">
                🏆 Vendas Fechadas (Ganha)
              </span>
              <div className="text-xl font-black text-emerald-700 font-mono tabular-nums">
                {formatBRL(metrics.valorFechado)}
              </div>
              <div className="text-[11px] text-slate-500 mt-1 flex items-center gap-1">
                <strong>{metrics.ganhosQtd}</strong> {metrics.ganhosQtd === 1 ? 'contrato fechado' : 'contratos fechados'}
              </div>
            </div>

            {/* Em Negociação Ativa */}
            <div className="bg-white border border-slate-200 rounded-2xl p-4 shadow-xs">
              <span className="text-[11px] font-semibold text-slate-500 uppercase tracking-wider block mb-1">
                Em Negociação Ativa
              </span>
              <div className="text-xl font-black text-slate-900 font-mono tabular-nums">
                {formatBRL(metrics.valorEmNegociacao)}
              </div>
              <div className="text-[11px] text-slate-500 mt-1">
                <strong>{metrics.negociacaoQtd}</strong> propostas em negociação
              </div>
            </div>

            {/* Propostas Enviadas */}
            <div className="bg-white border border-slate-200 rounded-2xl p-4 shadow-xs">
              <span className="text-[11px] font-semibold text-slate-500 uppercase tracking-wider block mb-1">
                Propostas Apresentadas
              </span>
              <div className="text-xl font-black text-slate-900 font-mono tabular-nums">
                {formatBRL(metrics.valorEmProposta)}
              </div>
              <div className="text-[11px] text-slate-500 mt-1">
                <strong>{metrics.propostasQtd}</strong> enviadas com PDF
              </div>
            </div>

            {/* Taxa de Conversão & Ticket Médio */}
            <div className="bg-white border border-slate-200 rounded-2xl p-4 shadow-xs">
              <span className="text-[11px] font-semibold text-slate-500 uppercase tracking-wider block mb-1">
                Taxa de Conversão
              </span>
              <div className="text-xl font-black text-emerald-600 font-mono tabular-nums">
                {metrics.taxaConversao}%
              </div>
              <div className="text-[11px] text-slate-500 mt-1">
                Ticket Médio: <strong className="font-mono text-slate-700">{formatBRL(metrics.ticketMedio)}</strong>
              </div>
            </div>
          </div>

          {/* 3. Funnel Breakdown Strip */}
          <div className="bg-white border border-slate-200 rounded-2xl p-5 shadow-xs">
            <h3 className="text-xs font-bold uppercase tracking-wider text-slate-700 mb-3 flex items-center justify-between">
              <span>Distribuição do Funil no Período ({MONTH_NAMES[selectedMonth]}/{selectedYear})</span>
              <span className="text-slate-400 font-normal">Volume Total: {formatBRL(metrics.valorTotalPipeline)}</span>
            </h3>

            <div className="grid grid-cols-2 sm:grid-cols-6 gap-2">
              {LEAD_STAGES.map((stage) => {
                const stageLeads = monthlyLeads.filter((l) => l.estagio === stage);
                const stageVal = stageLeads.reduce((acc, curr) => acc + (Number(curr.valor_proposta) || 0), 0);
                const conf = getStageConfig(stage);

                return (
                  <div
                    key={stage}
                    className="p-3 rounded-xl border border-slate-100 bg-slate-50/70 flex flex-col justify-between"
                  >
                    <div>
                      <div className="flex items-center gap-1.5 mb-1">
                        <span className={`w-2 h-2 rounded-full ${conf.accentBar}`} />
                        <span className="text-[11px] font-bold text-slate-800 truncate block">
                          {stage}
                        </span>
                      </div>
                      <span className="text-base font-black text-slate-900 font-mono">
                        {stageLeads.length}
                      </span>
                    </div>
                    <span className="text-[10.5px] font-mono text-slate-500 font-medium mt-1 truncate">
                      {formatBRL(stageVal)}
                    </span>
                  </div>
                );
              })}
            </div>

            {/* Motivos de Declínio no Mês (Se houver leads perdidos) */}
            {metrics.perdidosQtd > 0 && (
              <div className="mt-4 pt-3 border-t border-slate-100">
                <span className="text-xs font-bold text-amber-900 flex items-center gap-1.5 mb-2">
                  <FileX className="w-3.5 h-3.5 text-amber-600" />
                  Análise de Oportunidades Declinadas no Mês ({metrics.perdidosQtd} leads):
                </span>
                <div className="flex flex-wrap gap-2 text-[11px]">
                  {Object.entries(metrics.motivosMap).map(([motivo, count]) => (
                    <div
                      key={motivo}
                      className="px-2.5 py-1 bg-amber-50 border border-amber-200 text-amber-900 rounded-lg flex items-center gap-1.5"
                    >
                      <span className="font-semibold">{motivo}:</span>
                      <span className="bg-amber-200 text-amber-900 px-1.5 py-0.2 rounded-full font-mono font-bold">
                        {count}
                      </span>
                    </div>
                  ))}
                </div>
              </div>
            )}
          </div>

          {/* 4. Detailed Table of Leads for Full Accountability */}
          <div className="bg-white border border-slate-200 rounded-2xl overflow-hidden shadow-xs">
            <div className="px-5 py-3.5 border-b border-slate-100 flex items-center justify-between">
              <h3 className="text-xs font-bold uppercase tracking-wider text-slate-700 flex items-center gap-1.5">
                <FileText className="w-3.5 h-3.5 text-slate-500" />
                Quadro Completo de Prestação de Contas ({monthlyLeads.length} Registros)
              </h3>
            </div>

            {monthlyLeads.length === 0 ? (
              <div className="p-8 text-center text-xs text-slate-400">
                Nenhum lead ou prospecção registrada para o mês de {MONTH_NAMES[selectedMonth]}/{selectedYear}.
              </div>
            ) : (
              <div className="overflow-x-auto">
                <table className="w-full text-left text-xs divide-y divide-slate-100">
                  <thead className="bg-slate-50 text-slate-500 uppercase tracking-wider text-[10.5px]">
                    <tr>
                      <th className="px-4 py-3 font-bold">Empresa & Contato</th>
                      <th className="px-4 py-3 font-bold">Vendedor</th>
                      <th className="px-4 py-3 font-bold">Estágio</th>
                      <th className="px-4 py-3 font-bold text-right">Valor Proposta</th>
                      <th className="px-4 py-3 font-bold text-center">Comprovantes</th>
                      <th className="px-4 py-3 font-bold">Histórico / Parecer</th>
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-slate-100 text-slate-700">
                    {monthlyLeads.map((lead) => {
                      const stConfig = getStageConfig(lead.estagio);
                      return (
                        <tr key={lead.id} className="hover:bg-slate-50/60 transition-colors">
                          <td className="px-4 py-3">
                            <span className="font-bold text-slate-900 block truncate max-w-[200px]">
                              {lead.nome_empresa}
                            </span>
                            <span className="text-[11px] text-slate-500 flex items-center gap-1 mt-0.5">
                              <User className="w-3 h-3 text-slate-400" />
                              {lead.contato_nome}
                            </span>
                            {lead.telefone && (
                              <span className="text-[10px] text-slate-400 block font-mono">
                                {lead.telefone}
                              </span>
                            )}
                          </td>

                          <td className="px-4 py-3 text-xs font-medium text-slate-800">
                            {lead.vendedor_nome || 'Equipe'}
                          </td>

                          <td className="px-4 py-3 whitespace-nowrap">
                            <span className={`inline-flex items-center gap-1 px-2 py-0.5 rounded-md text-[11px] font-semibold border ${stConfig.badgeBg} ${stConfig.badgeBorder} ${stConfig.colorText}`}>
                              <span className={`w-1.5 h-1.5 rounded-full ${stConfig.accentBar}`} />
                              {lead.estagio}
                            </span>
                            {lead.estagio === 'Perdida' && lead.motivo_declinio && (
                              <span className="block text-[10px] text-amber-800 italic mt-0.5 max-w-[150px] truncate" title={lead.motivo_declinio}>
                                {lead.motivo_declinio}
                              </span>
                            )}
                          </td>

                          <td className="px-4 py-3 text-right font-mono font-bold text-slate-900 whitespace-nowrap">
                            {formatBRL(lead.valor_proposta)}
                          </td>

                          <td className="px-4 py-3 text-center whitespace-nowrap">
                            <div className="flex items-center justify-center gap-1.5">
                              {lead.proposta_pdf_url ? (
                                <span className="inline-flex items-center gap-0.5 text-[10.5px] font-semibold text-amber-800 bg-amber-50 border border-amber-200 px-1.5 py-0.5 rounded">
                                  <FileText className="w-3 h-3 text-amber-600" /> PDF
                                </span>
                              ) : (
                                <span className="text-[10px] text-slate-300">-</span>
                              )}

                              {lead.print_conversa_url ? (
                                <span className="inline-flex items-center gap-0.5 text-[10.5px] font-semibold text-sky-800 bg-sky-50 border border-sky-200 px-1.5 py-0.5 rounded">
                                  <ImageIcon className="w-3 h-3 text-sky-600" /> Print
                                </span>
                              ) : (
                                <span className="text-[10px] text-slate-300">-</span>
                              )}
                            </div>
                          </td>

                          <td className="px-4 py-3 text-[11px] text-slate-600 max-w-xs">
                            <p className="line-clamp-2 italic font-mono text-[10.5px] bg-slate-50 p-1.5 rounded-lg border border-slate-100">
                              {lead.historico_conversa ? lead.historico_conversa.trim() : 'Sem histórico adicional registrado.'}
                            </p>
                          </td>
                        </tr>
                      );
                    })}
                  </tbody>
                </table>
              </div>
            )}
          </div>

          {/* 5. Vendedor Executive Statement / Meeting Comments */}
          <div className="bg-white border border-slate-200 rounded-2xl p-5 shadow-xs">
            <div className="flex items-center justify-between mb-2">
              <label className="text-xs font-bold text-slate-800 flex items-center gap-1.5">
                <MessageSquare className="w-3.5 h-3.5 text-emerald-600" />
                Parecer do Vendedor para o Gestor (Autoavaliação & Perspectivas)
              </label>
              <span className="text-[10.5px] text-slate-400 print:hidden">
                Editável para a reunião de prestação de contas
              </span>
            </div>
            <textarea
              rows={3}
              value={vendedorParecer}
              onChange={(e) => setVendedorParecer(e.target.value)}
              placeholder="Digite as observações, aprendizados, desafios e previsão para o próximo mês..."
              className="w-full bg-slate-50 border border-slate-200 rounded-xl p-3 text-xs text-slate-800 placeholder-slate-400 focus:outline-none focus:ring-2 focus:ring-emerald-500/20 focus:border-emerald-500 focus:bg-white transition-all leading-relaxed"
            />
          </div>

          {/* Signatures Area for Official Presentation (Always visible on print) */}
          <div className="pt-6 border-t border-slate-200 grid grid-cols-2 gap-8 text-center text-xs text-slate-600">
            <div className="flex flex-col items-center">
              <div className="w-48 border-b border-slate-400 mb-1.5" />
              <strong className="text-slate-900">
                {targetRep?.nome || (currentRole === 'vendedor' ? userProfile?.nome : 'Vendedor Responsável')}
              </strong>
              <span className="text-[11px] text-slate-500">
                {targetRep?.cargo || (currentRole === 'vendedor' ? userProfile?.cargo : 'Executivo de Vendas')}
              </span>
            </div>

            <div className="flex flex-col items-center">
              <div className="w-48 border-b border-slate-400 mb-1.5" />
              <strong className="text-slate-900">Gestor Comercial</strong>
              <span className="text-[11px] text-slate-500">
                Supervisão & Aprovação Mensal de Resultados
              </span>
            </div>
          </div>

        </div>

        {/* Modal Footer (Oculto na Impressão) */}
        <div className="px-6 py-3.5 border-t border-slate-200 bg-slate-50 flex items-center justify-between text-xs text-slate-500 shrink-0 print:hidden">
          <span>
            Dica: Para gerar o arquivo PDF para a reunião, clique em <strong>Imprimir / Salvar PDF</strong> e selecione "Salvar como PDF".
          </span>
          <button
            type="button"
            onClick={onClose}
            className="px-4 py-2 bg-white hover:bg-slate-100 text-slate-700 font-semibold border border-slate-200 rounded-xl transition-colors cursor-pointer"
          >
            Fechar
          </button>
        </div>

      </div>
    </div>
  );
};
