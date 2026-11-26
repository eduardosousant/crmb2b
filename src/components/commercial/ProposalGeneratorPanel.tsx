import React, { useEffect, useMemo, useState } from 'react';
import {
  CommercialProposal,
  PROPOSAL_STATUS_LABELS,
  ProposalItem,
  ProposalStatus,
  WELL_SERVICE_CATALOG,
} from '../../types/commercial';
import { useAuth } from '../../context/AuthContext';
import { useLeads } from '../../context/LeadContext';
import { useCommercial } from '../../context/CommercialContext';
import {
  buildProposalWhatsAppSummary,
  buildWhatsAppDirectUrl,
  extractWellInfoFromLead,
  formatShortDate,
} from '../../lib/commercialUtils';
import { formatBRL } from '../../lib/utils';
import {
  Check,
  Copy,
  ExternalLink,
  Eye,
  FileText,
  PenLine,
  Plus,
  Printer,
  Save,
  Trash2,
  Droplets,
  CheckCircle2,
} from 'lucide-react';

interface ProposalGeneratorPanelProps {
  preselectedLeadId?: string | null;
  onClearPreselectedLead?: () => void;
}

function createEmptyItem(): ProposalItem {
  return {
    id: crypto.randomUUID(),
    descricao: '',
    unidade: 'serviço',
    quantidade: 1,
    valor_unitario: 0,
  };
}

export const ProposalGeneratorPanel: React.FC<ProposalGeneratorPanelProps> = ({
  preselectedLeadId,
  onClearPreselectedLead,
}) => {
  const { userProfile, companies, canEditLeads } = useAuth();
  const { leads, updateLead, refreshLeads } = useLeads();
  const { proposals, createProposal, updateProposal, updateProposalStatus, deleteProposal } =
    useCommercial();

  const [mobileView, setMobileView] = useState<'editor' | 'preview'>('editor');
  const [editingProposalId, setEditingProposalId] = useState<string | null>(null);
  const [selectedLeadId, setSelectedLeadId] = useState<string>('');

  const [leadNome, setLeadNome] = useState('');
  const [contatoNome, setContatoNome] = useState('');
  const [contatoTelefone, setContatoTelefone] = useState('');
  const [contatoEmail, setContatoEmail] = useState('');
  const [processoSnirh, setProcessoSnirh] = useState('');
  const [municipioUf, setMunicipioUf] = useState('');
  const [vazaoInfo, setVazaoInfo] = useState('');
  const [titulo, setTitulo] = useState(
    'Regularização e Renovação de Outorga de Poço Tubular Profundo'
  );
  const [itens, setItens] = useState<ProposalItem[]>([
    {
      id: 'initial-1',
      descricao: WELL_SERVICE_CATALOG[0].descricao,
      unidade: WELL_SERVICE_CATALOG[0].unidade,
      quantidade: 1,
      valor_unitario: WELL_SERVICE_CATALOG[0].valor_unitario,
    },
  ]);
  const [descontoPct, setDescontoPct] = useState<number>(0);
  const [validadeDias, setValidadeDias] = useState<number>(15);
  const [prazoExecucao, setPrazoExecucao] = useState('30 dias úteis após envio dos documentos');
  const [condicoesPagamento, setCondicoesPagamento] = useState(
    '50% na aprovação da proposta e 50% no protocolo junto ao órgão ambiental'
  );
  const [observacoesTecnicas, setObservacoesTecnicas] = useState(
    'Inclui ART do responsável técnico habilitado, acompanhamento processual e suporte às eventuais notificações técnicas. Taxas estaduais de protocolo (DAR/boleto do órgão) correm por conta do contratante.'
  );
  const [syncWithLead, setSyncWithLead] = useState(true);

  const [isSaving, setIsSaving] = useState(false);
  const [feedback, setFeedback] = useState<string | null>(null);
  const [copiedSummary, setCopiedSummary] = useState(false);

  const issuerCompany = useMemo(() => {
    const activeName = (userProfile?.empresa_nome || 'Grupo Comercial Alpha').trim().toLowerCase();
    return (
      companies.find((c) => c.nome.trim().toLowerCase() === activeName) || {
        nome: userProfile?.empresa_nome || 'Grupo Comercial Alpha',
        razao_social: userProfile?.empresa_nome || 'Grupo Comercial Alpha',
        cnpj: '',
        cidade_uf: '',
        telefone: userProfile?.telefone || '',
        email_contato: userProfile?.email || '',
      }
    );
  }, [companies, userProfile]);

  const applyLeadToForm = (leadId: string) => {
    setSelectedLeadId(leadId);
    const lead = leads.find((l) => l.id === leadId);
    if (!lead) return;

    const well = extractWellInfoFromLead(lead);
    setLeadNome(lead.nome_empresa || '');
    setContatoNome(lead.contato_nome || '');
    setContatoTelefone(lead.telefone || '');
    setContatoEmail(lead.email || '');
    setProcessoSnirh(well.processo || '');
    setMunicipioUf(well.municipioUf || '');
    setVazaoInfo(well.vazao || '');
    if (well.isFromSnirh) {
      setTitulo(
        well.vigencia.toLowerCase().includes('vencida')
          ? 'Renovação de Outorga Vencida e Regularização Técnica de Poço Artesiano'
          : 'Assessoria Técnica e Regularização de Outorga Subterrânea'
      );
    }
  };

  useEffect(() => {
    if (preselectedLeadId) {
      setEditingProposalId(null);
      applyLeadToForm(preselectedLeadId);
      onClearPreselectedLead?.();
    }
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [preselectedLeadId]);

  const subtotal = useMemo(
    () =>
      itens.reduce(
        (acc, item) => acc + (Number(item.quantidade) || 0) * (Number(item.valor_unitario) || 0),
        0
      ),
    [itens]
  );

  const discountAmount = useMemo(
    () => subtotal * (Math.min(100, Math.max(0, descontoPct)) / 100),
    [subtotal, descontoPct]
  );

  const valorTotal = Math.max(0, subtotal - discountAmount);

  const currentProposalNumber = useMemo(() => {
    if (editingProposalId) {
      return proposals.find((p) => p.id === editingProposalId)?.numero || 'PROP-EDIT';
    }
    const year = new Date().getFullYear();
    return `PROP-${year}-${String(proposals.length + 1).padStart(3, '0')}`;
  }, [editingProposalId, proposals]);

  const addCatalogItem = (catalogId: string) => {
    const found = WELL_SERVICE_CATALOG.find((c) => c.id === catalogId);
    if (!found) return;
    setItens((prev) => [
      ...prev,
      {
        id: crypto.randomUUID(),
        descricao: found.descricao,
        unidade: found.unidade,
        quantidade: 1,
        valor_unitario: found.valor_unitario,
      },
    ]);
  };

  const updateItem = (id: string, patch: Partial<ProposalItem>) => {
    setItens((prev) => prev.map((it) => (it.id === id ? { ...it, ...patch } : it)));
  };

  const removeItem = (id: string) => {
    setItens((prev) => (prev.length > 1 ? prev.filter((it) => it.id !== id) : prev));
  };

  const handleSaveProposal = async (markAsSent = false) => {
    if (!leadNome.trim()) {
      setFeedback('Informe o nome da empresa/cliente para salvar a proposta.');
      return;
    }

    const validItems = itens.filter((i) => i.descricao.trim());
    if (validItems.length === 0) {
      setFeedback('Adicione pelo menos um serviço com descrição na proposta.');
      return;
    }

    setIsSaving(true);
    setFeedback(null);

    try {
      const status: ProposalStatus = markAsSent ? 'enviada' : 'rascunho';

      if (editingProposalId) {
        await updateProposal(editingProposalId, {
          lead_id: selectedLeadId || undefined,
          lead_nome: leadNome.trim(),
          contato_nome: contatoNome.trim(),
          contato_telefone: contatoTelefone.trim() || undefined,
          contato_email: contatoEmail.trim() || undefined,
          processo_snirh: processoSnirh.trim() || undefined,
          municipio_uf: municipioUf.trim() || undefined,
          vazao_info: vazaoInfo.trim() || undefined,
          titulo: titulo.trim(),
          itens: validItems,
          desconto_percentual: descontoPct,
          valor_total: valorTotal,
          validade_dias: validadeDias,
          prazo_execucao: prazoExecucao.trim(),
          condicoes_pagamento: condicoesPagamento.trim(),
          observacoes_tecnicas: observacoesTecnicas.trim() || undefined,
          status,
        });
      } else {
        const created = await createProposal({
          lead_id: selectedLeadId || undefined,
          lead_nome: leadNome.trim(),
          contato_nome: contatoNome.trim(),
          contato_telefone: contatoTelefone.trim() || undefined,
          contato_email: contatoEmail.trim() || undefined,
          processo_snirh: processoSnirh.trim() || undefined,
          municipio_uf: municipioUf.trim() || undefined,
          vazao_info: vazaoInfo.trim() || undefined,
          titulo: titulo.trim(),
          itens: validItems,
          desconto_percentual: descontoPct,
          valor_total: valorTotal,
          validade_dias: validadeDias,
          prazo_execucao: prazoExecucao.trim(),
          condicoes_pagamento: condicoesPagamento.trim(),
          observacoes_tecnicas: observacoesTecnicas.trim() || undefined,
          status,
        });
        setEditingProposalId(created.id);
      }

      if (syncWithLead && selectedLeadId) {
        const linkedLead = leads.find((l) => l.id === selectedLeadId);
        if (linkedLead) {
          const nextStage =
            linkedLead.estagio === 'Prospecção' || linkedLead.estagio === 'Primeiro Contato'
              ? 'Proposta Enviada'
              : linkedLead.estagio;
          const nowStr = new Date().toLocaleDateString('pt-BR', {
            day: '2-digit',
            month: '2-digit',
            year: 'numeric',
            hour: '2-digit',
            minute: '2-digit',
          });
          const logLine = `[${nowStr}] Proposta ${currentProposalNumber} gerada (${formatBRL(
            valorTotal
          )}) — ${titulo.trim()}`;
          await updateLead(linkedLead.id, {
            valor_proposta: valorTotal,
            estagio: nextStage,
            historico_conversa: linkedLead.historico_conversa?.trim()
              ? `${linkedLead.historico_conversa.trim()}\n${logLine}`
              : logLine,
          });
          await refreshLeads();
        }
      }

      setFeedback(
        syncWithLead && selectedLeadId
          ? `Proposta ${currentProposalNumber} salva e sincronizada com o Funil CRM!`
          : `Proposta ${currentProposalNumber} salva no histórico!`
      );
      setTimeout(() => setFeedback(null), 4000);
    } finally {
      setIsSaving(false);
    }
  };

  const handleLoadProposal = (prop: CommercialProposal) => {
    setEditingProposalId(prop.id);
    setSelectedLeadId(prop.lead_id || '');
    setLeadNome(prop.lead_nome);
    setContatoNome(prop.contato_nome || '');
    setContatoTelefone(prop.contato_telefone || '');
    setContatoEmail(prop.contato_email || '');
    setProcessoSnirh(prop.processo_snirh || '');
    setMunicipioUf(prop.municipio_uf || '');
    setVazaoInfo(prop.vazao_info || '');
    setTitulo(prop.titulo);
    setItens(prop.itens.length > 0 ? prop.itens : [createEmptyItem()]);
    setDescontoPct(prop.desconto_percentual || 0);
    setValidadeDias(prop.validade_dias || 15);
    setPrazoExecucao(prop.prazo_execucao || '');
    setCondicoesPagamento(prop.condicoes_pagamento || '');
    setObservacoesTecnicas(prop.observacoes_tecnicas || '');
    window.scrollTo({ top: 0, behavior: 'smooth' });
  };

  const handleNewBlank = () => {
    setEditingProposalId(null);
    setSelectedLeadId('');
    setLeadNome('');
    setContatoNome('');
    setContatoTelefone('');
    setContatoEmail('');
    setProcessoSnirh('');
    setMunicipioUf('');
    setVazaoInfo('');
    setDescontoPct(0);
    setItens([
      {
        id: crypto.randomUUID(),
        descricao: WELL_SERVICE_CATALOG[0].descricao,
        unidade: WELL_SERVICE_CATALOG[0].unidade,
        quantidade: 1,
        valor_unitario: WELL_SERVICE_CATALOG[0].valor_unitario,
      },
    ]);
  };

  const whatsAppSummaryText = useMemo(
    () =>
      buildProposalWhatsAppSummary(
        {
          numero: currentProposalNumber,
          titulo,
          lead_nome: leadNome || 'Cliente',
          contato_nome: contatoNome || 'Cliente',
          processo_snirh: processoSnirh || undefined,
          municipio_uf: municipioUf || undefined,
          itens,
          desconto_percentual: descontoPct,
          valor_total: valorTotal,
          validade_dias: validadeDias,
          prazo_execucao: prazoExecucao,
          condicoes_pagamento: condicoesPagamento,
        },
        issuerCompany.nome
      ),
    [
      currentProposalNumber,
      titulo,
      leadNome,
      contatoNome,
      processoSnirh,
      municipioUf,
      itens,
      descontoPct,
      valorTotal,
      validadeDias,
      prazoExecucao,
      condicoesPagamento,
      issuerCompany.nome,
    ]
  );

  const waUrl = buildWhatsAppDirectUrl(contatoTelefone, whatsAppSummaryText);

  const handleCopySummary = () => {
    navigator.clipboard.writeText(whatsAppSummaryText);
    setCopiedSummary(true);
    setTimeout(() => setCopiedSummary(false), 2000);
  };

  const todayFormatted = new Date().toLocaleDateString('pt-BR', {
    day: '2-digit',
    month: 'long',
    year: 'numeric',
  });

  return (
    <div className="space-y-6">
      {/* Top Action Bar (hidden on print) */}
      <div className="no-print bg-white border border-slate-200 rounded-xl p-4 flex flex-col lg:flex-row lg:items-center justify-between gap-3">
        <div className="flex flex-wrap items-center gap-3">
          <div>
            <h2 className="text-sm font-bold text-slate-900">
              Gerador de Propostas Técnicas e Comerciais
            </h2>
            <p className="text-xs text-slate-500">
              Documento <span className="font-mono font-semibold text-slate-700">{currentProposalNumber}</span> · Emissão em PDF A4 e envio imediato via WhatsApp
            </p>
          </div>
          {editingProposalId && (
            <button
              type="button"
              onClick={handleNewBlank}
              className="px-2.5 py-1 text-xs font-semibold text-slate-700 bg-slate-100 hover:bg-slate-200 rounded-lg cursor-pointer"
            >
              + Nova Proposta
            </button>
          )}
        </div>

        <div className="flex flex-wrap items-center gap-2">
          {/* Mobile switch */}
          <div className="xl:hidden inline-flex items-center p-0.5 bg-slate-100 rounded-lg mr-auto sm:mr-0">
            <button
              type="button"
              onClick={() => setMobileView('editor')}
              className={`inline-flex items-center gap-1 px-2.5 py-1 text-xs font-semibold rounded-md cursor-pointer ${
                mobileView === 'editor' ? 'bg-white text-slate-900 shadow-2xs' : 'text-slate-600'
              }`}
            >
              <PenLine className="w-3.5 h-3.5" />
              <span>Editar</span>
            </button>
            <button
              type="button"
              onClick={() => setMobileView('preview')}
              className={`inline-flex items-center gap-1 px-2.5 py-1 text-xs font-semibold rounded-md cursor-pointer ${
                mobileView === 'preview' ? 'bg-white text-slate-900 shadow-2xs' : 'text-slate-600'
              }`}
            >
              <Eye className="w-3.5 h-3.5" />
              <span>Prévia A4</span>
            </button>
          </div>

          <button
            type="button"
            onClick={handleCopySummary}
            className="inline-flex items-center gap-1.5 px-3 py-2 text-xs font-semibold text-slate-700 bg-slate-100 hover:bg-slate-200 rounded-lg transition-colors cursor-pointer whitespace-nowrap"
          >
            {copiedSummary ? (
              <>
                <Check className="w-3.5 h-3.5 text-emerald-600" />
                <span className="text-emerald-700">Resumo Copiado</span>
              </>
            ) : (
              <>
                <Copy className="w-3.5 h-3.5" />
                <span>Copiar Texto WhatsApp</span>
              </>
            )}
          </button>

          {waUrl && (
            <a
              href={waUrl}
              target="_blank"
              rel="noopener noreferrer"
              onClick={() => {
                if (canEditLeads && leadNome.trim()) handleSaveProposal(true);
              }}
              className="inline-flex items-center gap-1.5 px-3.5 py-2 text-xs font-bold text-emerald-800 bg-emerald-50 hover:bg-emerald-100 border border-emerald-200 rounded-lg transition-colors whitespace-nowrap"
            >
              <span>Enviar no WhatsApp</span>
              <ExternalLink className="w-3.5 h-3.5" />
            </a>
          )}

          <button
            type="button"
            onClick={() => window.print()}
            className="inline-flex items-center gap-1.5 px-3.5 py-2 text-xs font-bold text-slate-800 bg-white hover:bg-slate-50 border border-slate-300 rounded-lg transition-colors cursor-pointer whitespace-nowrap"
          >
            <Printer className="w-3.5 h-3.5" />
            <span>Imprimir / Salvar PDF</span>
          </button>

          {canEditLeads && (
            <button
              type="button"
              disabled={isSaving}
              onClick={() => handleSaveProposal(false)}
              className="inline-flex items-center gap-1.5 px-4 py-2 text-xs font-bold text-white bg-emerald-600 hover:bg-emerald-500 rounded-lg transition-colors cursor-pointer whitespace-nowrap disabled:opacity-50"
            >
              <Save className="w-3.5 h-3.5" />
              <span>{isSaving ? 'Salvando...' : 'Salvar Proposta'}</span>
            </button>
          )}
        </div>
      </div>

      {feedback && (
        <div className="no-print p-3 bg-emerald-50 border border-emerald-200 rounded-xl text-xs font-semibold text-emerald-900 flex items-center gap-2">
          <CheckCircle2 className="w-4 h-4 text-emerald-600 shrink-0" />
          <span>{feedback}</span>
        </div>
      )}

      {/* Split Editor + Live A4 Preview */}
      <div className="grid grid-cols-1 xl:grid-cols-12 gap-6 items-start">
        {/* Editor Column */}
        <div
          className={`no-print xl:col-span-6 space-y-5 ${
            mobileView === 'preview' ? 'hidden xl:block' : 'block'
          }`}
        >
          {/* Lead & Well Autofill */}
          <div className="bg-white border border-slate-200 rounded-xl p-5 space-y-4">
            <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-2">
              <h3 className="text-sm font-bold text-slate-900">1. Destinatário & Dados do Poço</h3>
              <select
                value={selectedLeadId}
                onChange={(e) => applyLeadToForm(e.target.value)}
                className="sm:w-64 bg-slate-50 border border-slate-200 rounded-lg px-2.5 py-1.5 text-xs text-slate-900 font-medium focus:outline-none focus:ring-2 focus:ring-emerald-500/20 focus:border-emerald-500"
              >
                <option value="">Importar dados de um Lead...</option>
                {leads.map((l) => (
                  <option key={l.id} value={l.id}>
                    {l.nome_empresa} — {l.estagio}
                  </option>
                ))}
              </select>
            </div>

            <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
              <div>
                <label className="block text-xs font-semibold text-slate-700 mb-1">
                  Empresa / Cliente *
                </label>
                <input
                  type="text"
                  value={leadNome}
                  onChange={(e) => setLeadNome(e.target.value)}
                  placeholder="Razão Social ou Fazenda"
                  className="w-full bg-slate-50 border border-slate-200 focus:bg-white rounded-lg px-3 py-2 text-xs text-slate-900 focus:outline-none focus:border-emerald-500"
                />
              </div>
              <div>
                <label className="block text-xs font-semibold text-slate-700 mb-1">
                  Contato / Responsável
                </label>
                <input
                  type="text"
                  value={contatoNome}
                  onChange={(e) => setContatoNome(e.target.value)}
                  placeholder="Nome do decisor"
                  className="w-full bg-slate-50 border border-slate-200 focus:bg-white rounded-lg px-3 py-2 text-xs text-slate-900 focus:outline-none focus:border-emerald-500"
                />
              </div>
              <div>
                <label className="block text-xs font-semibold text-slate-700 mb-1">
                  WhatsApp / Telefone
                </label>
                <input
                  type="text"
                  value={contatoTelefone}
                  onChange={(e) => setContatoTelefone(e.target.value)}
                  placeholder="(65) 99999-0000"
                  className="w-full bg-slate-50 border border-slate-200 focus:bg-white rounded-lg px-3 py-2 text-xs font-mono text-slate-900 focus:outline-none focus:border-emerald-500"
                />
              </div>
              <div>
                <label className="block text-xs font-semibold text-slate-700 mb-1">E-mail</label>
                <input
                  type="email"
                  value={contatoEmail}
                  onChange={(e) => setContatoEmail(e.target.value)}
                  placeholder="contato@empresa.com.br"
                  className="w-full bg-slate-50 border border-slate-200 focus:bg-white rounded-lg px-3 py-2 text-xs text-slate-900 focus:outline-none focus:border-emerald-500"
                />
              </div>
            </div>

            <div className="grid grid-cols-1 sm:grid-cols-3 gap-3 pt-2 border-t border-slate-100">
              <div>
                <label className="block text-xs font-semibold text-slate-700 mb-1">
                  Processo SNIRH / Outorga
                </label>
                <input
                  type="text"
                  value={processoSnirh}
                  onChange={(e) => setProcessoSnirh(e.target.value)}
                  placeholder="Ex: 2021/004812"
                  className="w-full bg-slate-50 border border-slate-200 focus:bg-white rounded-lg px-3 py-2 text-xs font-mono text-slate-900 focus:outline-none focus:border-emerald-500"
                />
              </div>
              <div>
                <label className="block text-xs font-semibold text-slate-700 mb-1">
                  Município / UF
                </label>
                <input
                  type="text"
                  value={municipioUf}
                  onChange={(e) => setMunicipioUf(e.target.value)}
                  placeholder="Ex: Cuiabá / MT"
                  className="w-full bg-slate-50 border border-slate-200 focus:bg-white rounded-lg px-3 py-2 text-xs text-slate-900 focus:outline-none focus:border-emerald-500"
                />
              </div>
              <div>
                <label className="block text-xs font-semibold text-slate-700 mb-1">
                  Vazão Outorgada
                </label>
                <input
                  type="text"
                  value={vazaoInfo}
                  onChange={(e) => setVazaoInfo(e.target.value)}
                  placeholder="Ex: 15,00 m³/h"
                  className="w-full bg-slate-50 border border-slate-200 focus:bg-white rounded-lg px-3 py-2 text-xs font-mono text-slate-900 focus:outline-none focus:border-emerald-500"
                />
              </div>
            </div>

            <div>
              <label className="block text-xs font-semibold text-slate-700 mb-1">
                Objeto / Título da Proposta
              </label>
              <input
                type="text"
                value={titulo}
                onChange={(e) => setTitulo(e.target.value)}
                className="w-full bg-slate-50 border border-slate-200 focus:bg-white rounded-lg px-3 py-2 text-xs font-semibold text-slate-900 focus:outline-none focus:border-emerald-500"
              />
            </div>
          </div>

          {/* Service Catalog & Line Items */}
          <div className="bg-white border border-slate-200 rounded-xl p-5 space-y-4">
            <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-2">
              <h3 className="text-sm font-bold text-slate-900">
                2. Itens e Serviços Técnicos
              </h3>
              <button
                type="button"
                onClick={() => setItens((prev) => [...prev, createEmptyItem()])}
                className="inline-flex items-center gap-1 px-2.5 py-1.5 text-xs font-semibold text-emerald-800 bg-emerald-50 hover:bg-emerald-100 rounded-lg cursor-pointer w-fit"
              >
                <Plus className="w-3.5 h-3.5" />
                <span>Linha personalizada</span>
              </button>
            </div>

            {/* Quick Well Service Catalog */}
            <div className="space-y-1.5">
              <span className="text-[11px] font-semibold text-slate-500 block">
                Adicionar rapidamente do catálogo de poços e recursos hídricos:
              </span>
              <div className="flex flex-wrap gap-1.5">
                {WELL_SERVICE_CATALOG.map((cat) => (
                  <button
                    key={cat.id}
                    type="button"
                    onClick={() => addCatalogItem(cat.id)}
                    className="px-2.5 py-1 text-[11px] font-medium text-slate-700 bg-slate-100 hover:bg-sky-50 hover:text-sky-900 border border-slate-200 hover:border-sky-300 rounded-lg transition-colors cursor-pointer"
                    title={`${cat.descricao} — ${formatBRL(cat.valor_unitario)}`}
                  >
                    + {cat.categoria}: {cat.descricao.split(' ').slice(0, 3).join(' ')} (
                    <span className="font-mono tabular-nums">{formatBRL(cat.valor_unitario)}</span>)
                  </button>
                ))}
              </div>
            </div>

            {/* Editable Items List */}
            <div className="space-y-2.5 pt-2 border-t border-slate-100">
              {itens.map((item, index) => (
                <div
                  key={item.id}
                  className="p-3 rounded-lg bg-slate-50 border border-slate-200/80 space-y-2"
                >
                  <div className="flex items-start gap-2">
                    <span className="text-xs font-mono text-slate-400 pt-2 w-5 shrink-0">
                      {String(index + 1).padStart(2, '0')}
                    </span>
                    <input
                      type="text"
                      value={item.descricao}
                      onChange={(e) => updateItem(item.id, { descricao: e.target.value })}
                      placeholder="Descrição detalhada do serviço técnico"
                      className="flex-1 bg-white border border-slate-200 rounded-lg px-2.5 py-1.5 text-xs text-slate-900 focus:outline-none focus:border-emerald-500"
                    />
                    <button
                      type="button"
                      onClick={() => removeItem(item.id)}
                      disabled={itens.length === 1}
                      className="p-1.5 text-slate-400 hover:text-rose-600 rounded-lg cursor-pointer disabled:opacity-30"
                      title="Remover item"
                    >
                      <Trash2 className="w-3.5 h-3.5" />
                    </button>
                  </div>

                  <div className="grid grid-cols-3 sm:grid-cols-4 gap-2 pl-7">
                    <div>
                      <label className="text-[10px] font-semibold text-slate-500 block mb-0.5">
                        Unidade
                      </label>
                      <input
                        type="text"
                        value={item.unidade}
                        onChange={(e) => updateItem(item.id, { unidade: e.target.value })}
                        className="w-full bg-white border border-slate-200 rounded-md px-2 py-1 text-xs text-slate-800"
                      />
                    </div>
                    <div>
                      <label className="text-[10px] font-semibold text-slate-500 block mb-0.5">
                        Qtd
                      </label>
                      <input
                        type="number"
                        min={1}
                        step="1"
                        value={item.quantidade}
                        onChange={(e) =>
                          updateItem(item.id, { quantidade: Math.max(1, Number(e.target.value) || 1) })
                        }
                        className="w-full bg-white border border-slate-200 rounded-md px-2 py-1 text-xs font-mono tabular-nums text-slate-800"
                      />
                    </div>
                    <div>
                      <label className="text-[10px] font-semibold text-slate-500 block mb-0.5">
                        Valor Unit. (R$)
                      </label>
                      <input
                        type="number"
                        min={0}
                        step="50"
                        value={item.valor_unitario}
                        onChange={(e) =>
                          updateItem(item.id, {
                            valor_unitario: Math.max(0, Number(e.target.value) || 0),
                          })
                        }
                        className="w-full bg-white border border-slate-200 rounded-md px-2 py-1 text-xs font-mono tabular-nums text-slate-800"
                      />
                    </div>
                    <div className="col-span-3 sm:col-span-1 flex sm:flex-col justify-between sm:justify-end items-center sm:items-end pt-1">
                      <span className="text-[10px] font-semibold text-slate-500">Total Item</span>
                      <span className="text-xs font-mono tabular-nums font-bold text-slate-900">
                        {formatBRL(item.quantidade * item.valor_unitario)}
                      </span>
                    </div>
                  </div>
                </div>
              ))}
            </div>

            {/* Totals & Commercial Terms */}
            <div className="grid grid-cols-1 sm:grid-cols-3 gap-3 pt-3 border-t border-slate-100">
              <div>
                <label className="block text-xs font-semibold text-slate-700 mb-1">
                  Desconto (%)
                </label>
                <input
                  type="number"
                  min={0}
                  max={100}
                  step="1"
                  value={descontoPct}
                  onChange={(e) =>
                    setDescontoPct(Math.min(100, Math.max(0, Number(e.target.value) || 0)))
                  }
                  className="w-full bg-slate-50 border border-slate-200 rounded-lg px-3 py-2 text-xs font-mono tabular-nums text-slate-900"
                />
              </div>
              <div>
                <label className="block text-xs font-semibold text-slate-700 mb-1">
                  Validade (dias)
                </label>
                <input
                  type="number"
                  min={1}
                  max={180}
                  value={validadeDias}
                  onChange={(e) => setValidadeDias(Math.max(1, Number(e.target.value) || 15))}
                  className="w-full bg-slate-50 border border-slate-200 rounded-lg px-3 py-2 text-xs font-mono tabular-nums text-slate-900"
                />
              </div>
              <div className="flex flex-col justify-end text-right">
                <span className="text-[11px] text-slate-500">Investimento Total</span>
                <span className="text-lg font-bold font-mono tabular-nums text-emerald-700">
                  {formatBRL(valorTotal)}
                </span>
              </div>
            </div>

            <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
              <div>
                <label className="block text-xs font-semibold text-slate-700 mb-1">
                  Prazo de Execução
                </label>
                <input
                  type="text"
                  value={prazoExecucao}
                  onChange={(e) => setPrazoExecucao(e.target.value)}
                  className="w-full bg-slate-50 border border-slate-200 rounded-lg px-3 py-2 text-xs text-slate-900"
                />
              </div>
              <div>
                <label className="block text-xs font-semibold text-slate-700 mb-1">
                  Condições de Pagamento
                </label>
                <input
                  type="text"
                  value={condicoesPagamento}
                  onChange={(e) => setCondicoesPagamento(e.target.value)}
                  className="w-full bg-slate-50 border border-slate-200 rounded-lg px-3 py-2 text-xs text-slate-900"
                />
              </div>
            </div>

            <div>
              <label className="block text-xs font-semibold text-slate-700 mb-1">
                Observações Técnicas & Premissas
              </label>
              <textarea
                rows={3}
                value={observacoesTecnicas}
                onChange={(e) => setObservacoesTecnicas(e.target.value)}
                className="w-full bg-slate-50 border border-slate-200 rounded-lg p-2.5 text-xs text-slate-900 resize-none"
              />
            </div>

            {selectedLeadId && canEditLeads && (
              <label className="inline-flex items-center gap-2 text-xs text-slate-600 cursor-pointer pt-1">
                <input
                  type="checkbox"
                  checked={syncWithLead}
                  onChange={(e) => setSyncWithLead(e.target.checked)}
                  className="rounded border-slate-300 text-emerald-600 focus:ring-emerald-500"
                />
                <span>
                  Ao salvar, atualizar automaticamente o valor do lead e mover para{' '}
                  <strong>Proposta Enviada</strong>
                </span>
              </label>
            )}
          </div>
        </div>

        {/* Live A4 Printable Preview Column */}
        <div
          className={`xl:col-span-6 ${
            mobileView === 'editor' ? 'hidden xl:block' : 'block'
          }`}
        >
          <article className="proposal-print-sheet bg-white border border-slate-200 rounded-xl p-6 sm:p-8 space-y-6 text-slate-900">
            {/* Document Header */}
            <div className="flex flex-col sm:flex-row sm:items-start justify-between gap-4 pb-5 border-b border-slate-200">
              <div className="space-y-1">
                <div className="flex items-center gap-2">
                  <div className="w-8 h-8 rounded-lg bg-emerald-700 text-white flex items-center justify-center shrink-0">
                    <Droplets className="w-4 h-4" />
                  </div>
                  <div>
                    <h1 className="text-base font-bold tracking-tight text-slate-900">
                      {issuerCompany.nome}
                    </h1>
                    {issuerCompany.razao_social &&
                      issuerCompany.razao_social !== issuerCompany.nome && (
                        <p className="text-[11px] text-slate-500">{issuerCompany.razao_social}</p>
                      )}
                  </div>
                </div>
                <div className="text-[11px] text-slate-500 flex flex-wrap items-center gap-x-2 gap-y-0.5 pt-1">
                  {issuerCompany.cnpj && (
                    <span className="font-mono tabular-nums">CNPJ {issuerCompany.cnpj}</span>
                  )}
                  {issuerCompany.cidade_uf && (
                    <>
                      <span>·</span>
                      <span>{issuerCompany.cidade_uf}</span>
                    </>
                  )}
                  {issuerCompany.telefone && (
                    <>
                      <span>·</span>
                      <span className="font-mono tabular-nums">{issuerCompany.telefone}</span>
                    </>
                  )}
                </div>
              </div>

              <div className="sm:text-right shrink-0">
                <p className="text-xs font-semibold text-emerald-700">Proposta Técnica Comercial</p>
                <p className="text-sm font-bold font-mono tabular-nums text-slate-900 mt-0.5">
                  {currentProposalNumber}
                </p>
                <p className="text-[11px] text-slate-500 mt-0.5">{todayFormatted}</p>
              </div>
            </div>

            {/* Client & Well Data */}
            <div className="grid grid-cols-1 sm:grid-cols-2 gap-4 text-xs bg-slate-50/80 border border-slate-200/80 rounded-lg p-4">
              <div className="space-y-1">
                <span className="text-[11px] font-semibold text-slate-500 block">Cliente</span>
                <p className="font-bold text-slate-900 text-sm">
                  {leadNome || 'Nome da Empresa / Empreendimento'}
                </p>
                {contatoNome && <p className="text-slate-700">A/C: {contatoNome}</p>}
                {(contatoTelefone || contatoEmail) && (
                  <p className="text-slate-500 font-mono text-[11px]">
                    {[contatoTelefone, contatoEmail].filter(Boolean).join(' · ')}
                  </p>
                )}
              </div>

              <div className="space-y-1">
                <span className="text-[11px] font-semibold text-slate-500 block">
                  Referência Técnica / Outorga
                </span>
                <p className="font-semibold text-slate-900">
                  {processoSnirh ? `Processo ${processoSnirh}` : 'Atendimento Comercial'}
                </p>
                <p className="text-slate-600">
                  {[municipioUf, vazaoInfo ? `Vazão: ${vazaoInfo}` : ''].filter(Boolean).join(' · ') ||
                    'Localidade a confirmar'}
                </p>
                <p className="text-slate-500 text-[11px]">
                  Consultor: {userProfile?.nome || userProfile?.email || 'Equipe Comercial'}
                </p>
              </div>
            </div>

            {/* Scope Title */}
            <div>
              <span className="text-[11px] font-semibold text-slate-500 block">
                Objeto da Proposta
              </span>
              <h2 className="text-sm font-bold text-slate-900 mt-0.5">{titulo || 'Escopo Técnico'}</h2>
            </div>

            {/* Items Table */}
            <div className="overflow-x-auto">
              <table className="w-full text-left border-collapse text-xs">
                <thead>
                  <tr className="border-y border-slate-200 bg-slate-50 text-slate-600 text-[11px] font-semibold">
                    <th className="py-2.5 px-2.5">Descrição do Serviço</th>
                    <th className="py-2.5 px-2 text-center whitespace-nowrap">Qtd</th>
                    <th className="py-2.5 px-2 text-right whitespace-nowrap">Unitário</th>
                    <th className="py-2.5 px-2.5 text-right whitespace-nowrap">Total</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-slate-100">
                  {itens.map((it) => (
                    <tr key={it.id}>
                      <td className="py-2.5 px-2.5 text-slate-800 leading-relaxed">
                        {it.descricao || 'Serviço técnico'}
                      </td>
                      <td className="py-2.5 px-2 text-center font-mono tabular-nums text-slate-600 whitespace-nowrap">
                        {it.quantidade} {it.unidade}
                      </td>
                      <td className="py-2.5 px-2 text-right font-mono tabular-nums text-slate-600 whitespace-nowrap">
                        {formatBRL(it.valor_unitario)}
                      </td>
                      <td className="py-2.5 px-2.5 text-right font-mono tabular-nums font-semibold text-slate-900 whitespace-nowrap">
                        {formatBRL(it.quantidade * it.valor_unitario)}
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>

            {/* Totals Summary */}
            <div className="flex justify-end">
              <div className="w-full sm:w-64 space-y-1.5 text-xs pt-2 border-t border-slate-200">
                <div className="flex items-center justify-between text-slate-600">
                  <span>Subtotal</span>
                  <span className="font-mono tabular-nums">{formatBRL(subtotal)}</span>
                </div>
                {descontoPct > 0 && (
                  <div className="flex items-center justify-between text-emerald-700">
                    <span>Desconto ({descontoPct}%)</span>
                    <span className="font-mono tabular-nums">- {formatBRL(discountAmount)}</span>
                  </div>
                )}
                <div className="flex items-center justify-between pt-2 border-t border-slate-200 text-sm font-bold text-slate-900">
                  <span>Total Geral</span>
                  <span className="font-mono tabular-nums text-emerald-700">
                    {formatBRL(valorTotal)}
                  </span>
                </div>
              </div>
            </div>

            {/* Terms */}
            <div className="grid grid-cols-1 sm:grid-cols-2 gap-4 pt-4 border-t border-slate-200 text-xs">
              <div>
                <span className="text-[11px] font-semibold text-slate-500 block">
                  Prazo Estimado de Execução
                </span>
                <p className="text-slate-800 mt-0.5">{prazoExecucao || 'A combinar'}</p>
              </div>
              <div>
                <span className="text-[11px] font-semibold text-slate-500 block">
                  Condições de Pagamento
                </span>
                <p className="text-slate-800 mt-0.5">{condicoesPagamento || 'A combinar'}</p>
              </div>
            </div>

            {observacoesTecnicas && (
              <div className="text-xs pt-2">
                <span className="text-[11px] font-semibold text-slate-500 block">
                  Premissas e Observações Técnicas
                </span>
                <p className="text-slate-600 mt-1 leading-relaxed whitespace-pre-line">
                  {observacoesTecnicas}
                </p>
              </div>
            )}

            {/* Validity & Signature Block */}
            <div className="pt-6 border-t border-slate-200 flex flex-col sm:flex-row sm:items-end justify-between gap-6 text-[11px] text-slate-500">
              <div>
                <p>
                  Proposta válida por <strong className="text-slate-800">{validadeDias} dias</strong> a
                  partir da data de emissão.
                </p>
              </div>
              <div className="w-56 border-t border-slate-300 pt-1.5 text-center">
                <p className="font-semibold text-slate-800">
                  {userProfile?.nome || issuerCompany.nome}
                </p>
                <p>{issuerCompany.nome}</p>
              </div>
            </div>
          </article>
        </div>
      </div>

      {/* Saved Proposals History Table */}
      <div className="no-print bg-white border border-slate-200 rounded-xl overflow-hidden">
        <div className="px-5 py-3.5 border-b border-slate-100 flex items-center justify-between">
          <div>
            <h3 className="text-sm font-bold text-slate-900">Histórico de Propostas Emitidas</h3>
            <p className="text-xs text-slate-500">
              Reabra qualquer proposta para editar, imprimir PDF ou atualizar o status comercial
            </p>
          </div>
          <span className="text-xs font-mono tabular-nums font-semibold text-slate-600">
            {proposals.length} {proposals.length === 1 ? 'proposta' : 'propostas'}
          </span>
        </div>

        {proposals.length === 0 ? (
          <div className="py-10 text-center text-xs text-slate-500">
            <FileText className="w-7 h-7 text-slate-300 mx-auto mb-2" />
            Nenhuma proposta salva ainda. Preencha o formulário acima e clique em{' '}
            <strong>Salvar Proposta</strong>.
          </div>
        ) : (
          <div className="overflow-x-auto">
            <table className="w-full text-left border-collapse text-xs">
              <thead>
                <tr className="bg-slate-50 border-b border-slate-200 text-slate-600 text-[11px] font-semibold">
                  <th className="py-2.5 px-4">Número</th>
                  <th className="py-2.5 px-4">Cliente / Poço</th>
                  <th className="py-2.5 px-4">Data</th>
                  <th className="py-2.5 px-4 text-right">Valor</th>
                  <th className="py-2.5 px-4">Status</th>
                  <th className="py-2.5 px-4 text-right">Ações</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-100">
                {proposals.map((prop) => (
                  <tr key={prop.id} className="hover:bg-slate-50/80 transition-colors">
                    <td className="py-3 px-4 font-mono tabular-nums font-bold text-slate-900 whitespace-nowrap">
                      {prop.numero}
                    </td>
                    <td className="py-3 px-4">
                      <div className="font-semibold text-slate-900">{prop.lead_nome}</div>
                      <div className="text-[11px] text-slate-500 truncate max-w-xs">
                        {[prop.processo_snirh ? `Proc. ${prop.processo_snirh}` : '', prop.municipio_uf]
                          .filter(Boolean)
                          .join(' · ') || prop.titulo}
                      </div>
                    </td>
                    <td className="py-3 px-4 font-mono tabular-nums text-slate-600 whitespace-nowrap">
                      {formatShortDate(prop.created_at)}
                    </td>
                    <td className="py-3 px-4 text-right font-mono tabular-nums font-bold text-slate-900 whitespace-nowrap">
                      {formatBRL(prop.valor_total)}
                    </td>
                    <td className="py-3 px-4 whitespace-nowrap">
                      <select
                        disabled={!canEditLeads}
                        value={prop.status}
                        onChange={(e) =>
                          updateProposalStatus(prop.id, e.target.value as ProposalStatus)
                        }
                        className="bg-slate-50 border border-slate-200 rounded-md px-2 py-1 text-xs font-semibold text-slate-800 cursor-pointer disabled:opacity-60"
                      >
                        {(Object.keys(PROPOSAL_STATUS_LABELS) as ProposalStatus[]).map((st) => (
                          <option key={st} value={st}>
                            {PROPOSAL_STATUS_LABELS[st]}
                          </option>
                        ))}
                      </select>
                    </td>
                    <td className="py-3 px-4 text-right whitespace-nowrap">
                      <div className="inline-flex items-center gap-1.5">
                        <button
                          type="button"
                          onClick={() => handleLoadProposal(prop)}
                          className="px-2.5 py-1 text-xs font-semibold text-slate-700 bg-slate-100 hover:bg-slate-200 rounded-md cursor-pointer"
                        >
                          Abrir / PDF
                        </button>
                        {canEditLeads && (
                          <button
                            type="button"
                            onClick={() => deleteProposal(prop.id)}
                            className="p-1.5 text-slate-400 hover:text-rose-600 hover:bg-rose-50 rounded-md cursor-pointer"
                            title="Excluir proposta"
                          >
                            <Trash2 className="w-3.5 h-3.5" />
                          </button>
                        )}
                      </div>
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        )}
      </div>
    </div>
  );
};
