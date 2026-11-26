import React, { useEffect, useMemo, useState } from 'react';
import {
  WHATSAPP_CATEGORY_LABELS,
  WhatsAppTemplate,
  WhatsAppTemplateCategory,
} from '../../types/commercial';
import { useAuth } from '../../context/AuthContext';
import { useLeads } from '../../context/LeadContext';
import { useCommercial } from '../../context/CommercialContext';
import {
  buildWhatsAppDirectUrl,
  extractWellInfoFromLead,
  interpolateWhatsAppTemplate,
} from '../../lib/commercialUtils';
import { getLeadInertia } from '../../lib/utils';
import {
  Check,
  CheckCircle2,
  Copy,
  ExternalLink,
  MessageCircle,
  Plus,
  RotateCcw,
  Save,
  Trash2,
  X,
} from 'lucide-react';

interface WhatsAppScriptsPanelProps {
  preselectedLeadId?: string | null;
  onClearPreselectedLead?: () => void;
}

const VARIABLES = [
  '{contato}',
  '{empresa}',
  '{processo}',
  '{municipio}',
  '{vazao}',
  '{valor}',
  '{vendedor}',
  '{minha_empresa}',
];

export const WhatsAppScriptsPanel: React.FC<WhatsAppScriptsPanelProps> = ({
  preselectedLeadId,
  onClearPreselectedLead,
}) => {
  const { userProfile, canEditLeads } = useAuth();
  const { leads, registerFollowUp, updateLead } = useLeads();
  const { templates, saveTemplate, deleteTemplate, resetDefaultTemplates } = useCommercial();

  const [categoryFilter, setCategoryFilter] = useState<'all' | WhatsAppTemplateCategory>('all');
  const [selectedTemplateId, setSelectedTemplateId] = useState<string>(templates[0]?.id || '');
  const [selectedLeadId, setSelectedLeadId] = useState<string>(leads[0]?.id || '');
  const [phoneOverride, setPhoneOverride] = useState<string>('');
  const [composedText, setComposedText] = useState<string>('');

  const [copied, setCopied] = useState(false);
  const [loggedFeedback, setLoggedFeedback] = useState<string | null>(null);

  // Template creator/editor modal inline
  const [isEditingTemplate, setIsEditingTemplate] = useState(false);
  const [draftTplId, setDraftTplId] = useState<string | undefined>(undefined);
  const [draftTplTitle, setDraftTplTitle] = useState('');
  const [draftTplCat, setDraftTplCat] = useState<WhatsAppTemplateCategory>('outorga_vencida');
  const [draftTplBody, setDraftTplBody] = useState('');

  const selectedLead = useMemo(
    () => leads.find((l) => l.id === selectedLeadId) || null,
    [leads, selectedLeadId]
  );

  const selectedTemplate = useMemo(
    () => templates.find((t) => t.id === selectedTemplateId) || templates[0] || null,
    [templates, selectedTemplateId]
  );

  useEffect(() => {
    if (preselectedLeadId) {
      const target = leads.find((l) => l.id === preselectedLeadId);
      if (target) {
        setSelectedLeadId(target.id);
        setPhoneOverride(target.telefone || '');
        const well = extractWellInfoFromLead(target);
        const inertia = getLeadInertia(target);
        // Smart template suggestion based on lead context
        if (well.vigencia.toLowerCase().includes('vencida')) {
          const tpl = templates.find((t) => t.categoria === 'outorga_vencida');
          if (tpl) setSelectedTemplateId(tpl.id);
        } else if (well.vigencia.toLowerCase().includes('vencer')) {
          const tpl = templates.find((t) => t.categoria === 'outorga_vencer');
          if (tpl) setSelectedTemplateId(tpl.id);
        } else if (inertia.isStale) {
          const tpl = templates.find((t) => t.categoria === 'inercia');
          if (tpl) setSelectedTemplateId(tpl.id);
        }
      }
      onClearPreselectedLead?.();
    }
  }, [preselectedLeadId, leads, templates, onClearPreselectedLead]);

  useEffect(() => {
    setPhoneOverride(selectedLead?.telefone || '');
  }, [selectedLead]);

  useEffect(() => {
    if (!selectedTemplate) return;
    const interpolated = interpolateWhatsAppTemplate(selectedTemplate.corpo, {
      lead: selectedLead,
      vendedorNome: userProfile?.nome || userProfile?.email?.split('@')[0],
      minhaEmpresa: userProfile?.empresa_nome || 'nossa equipe',
    });
    setComposedText(interpolated);
  }, [selectedTemplate, selectedLead, userProfile?.nome, userProfile?.email, userProfile?.empresa_nome]);

  const visibleTemplates = useMemo(() => {
    if (categoryFilter === 'all') return templates;
    return templates.filter((t) => t.categoria === categoryFilter);
  }, [templates, categoryFilter]);

  const activePhone = phoneOverride.trim() || selectedLead?.telefone || '';
  const waUrl = buildWhatsAppDirectUrl(activePhone, composedText);

  const handleCopy = () => {
    navigator.clipboard.writeText(composedText);
    setCopied(true);
    setTimeout(() => setCopied(false), 2000);
  };

  const handleLogWhatsAppFollowUp = async () => {
    if (!selectedLead) return;
    const cleanSnippet = composedText.replace(/\s+/g, ' ').slice(0, 140);
    await registerFollowUp(
      selectedLead.id,
      `Abordagem WhatsApp (${selectedTemplate?.titulo || 'Mensagem'}): "${cleanSnippet}..."`
    );
    if (phoneOverride.trim() && phoneOverride.trim() !== (selectedLead.telefone || '').trim()) {
      await updateLead(selectedLead.id, { telefone: phoneOverride.trim() });
    }
    setLoggedFeedback(`Follow-up registrado no histórico de ${selectedLead.nome_empresa}!`);
    setTimeout(() => setLoggedFeedback(null), 3500);
  };

  const openNewTemplateEditor = () => {
    setDraftTplId(undefined);
    setDraftTplTitle('');
    setDraftTplCat('outorga_vencida');
    setDraftTplBody(
      'Olá {contato}! Aqui é {vendedor} da {minha_empresa}. Sobre o poço de {empresa} ({processo} em {municipio})...'
    );
    setIsEditingTemplate(true);
  };

  const openEditTemplateEditor = (tpl: WhatsAppTemplate) => {
    setDraftTplId(tpl.id);
    setDraftTplTitle(tpl.titulo);
    setDraftTplCat(tpl.categoria);
    setDraftTplBody(tpl.corpo);
    setIsEditingTemplate(true);
  };

  const handleSaveDraftTemplate = (e: React.FormEvent) => {
    e.preventDefault();
    if (!draftTplTitle.trim() || !draftTplBody.trim()) return;
    saveTemplate({
      id: draftTplId,
      titulo: draftTplTitle.trim(),
      categoria: draftTplCat,
      corpo: draftTplBody.trim(),
      custom: true,
    });
    setIsEditingTemplate(false);
  };

  const wellInfo = extractWellInfoFromLead(selectedLead);

  return (
    <div className="grid grid-cols-1 xl:grid-cols-12 gap-5 items-start">
      {/* Left Column: Template Library */}
      <div className="xl:col-span-5 bg-white border border-slate-200 rounded-xl p-4 space-y-4">
        <div className="flex items-center justify-between gap-2">
          <div>
            <h2 className="text-sm font-bold text-slate-900">Scripts de Abordagem WhatsApp</h2>
            <p className="text-xs text-slate-500">
              Roteiros prontos com preenchimento automático do poço e do cliente
            </p>
          </div>
          <div className="flex items-center gap-1.5">
            <button
              type="button"
              onClick={resetDefaultTemplates}
              className="p-1.5 text-slate-400 hover:text-slate-700 hover:bg-slate-100 rounded-lg cursor-pointer"
              title="Restaurar modelos padrão"
            >
              <RotateCcw className="w-3.5 h-3.5" />
            </button>
            <button
              type="button"
              onClick={openNewTemplateEditor}
              className="inline-flex items-center gap-1 px-2.5 py-1.5 text-xs font-bold text-white bg-emerald-600 hover:bg-emerald-500 rounded-lg cursor-pointer whitespace-nowrap"
            >
              <Plus className="w-3.5 h-3.5" />
              <span>Novo Script</span>
            </button>
          </div>
        </div>

        {/* Category Filter */}
        <div className="flex flex-wrap items-center gap-1 p-1 bg-slate-100 rounded-lg">
          <button
            type="button"
            onClick={() => setCategoryFilter('all')}
            className={`px-2.5 py-1 text-[11px] font-semibold rounded-md cursor-pointer ${
              categoryFilter === 'all' ? 'bg-white text-slate-900 shadow-2xs' : 'text-slate-600'
            }`}
          >
            Todos
          </button>
          {(Object.keys(WHATSAPP_CATEGORY_LABELS) as WhatsAppTemplateCategory[]).map((cat) => (
            <button
              key={cat}
              type="button"
              onClick={() => setCategoryFilter(cat)}
              className={`px-2.5 py-1 text-[11px] font-semibold rounded-md cursor-pointer ${
                categoryFilter === cat ? 'bg-white text-slate-900 shadow-2xs' : 'text-slate-600'
              }`}
            >
              {WHATSAPP_CATEGORY_LABELS[cat]}
            </button>
          ))}
        </div>

        {/* Template Editor Inline */}
        {isEditingTemplate && (
          <form
            onSubmit={handleSaveDraftTemplate}
            className="p-3.5 rounded-lg bg-slate-50 border border-slate-200 space-y-3"
          >
            <div className="flex items-center justify-between">
              <span className="text-xs font-bold text-slate-900">
                {draftTplId ? 'Editar Script' : 'Criar Novo Script'}
              </span>
              <button
                type="button"
                onClick={() => setIsEditingTemplate(false)}
                className="p-1 text-slate-400 hover:text-slate-700 cursor-pointer"
              >
                <X className="w-4 h-4" />
              </button>
            </div>
            <input
              type="text"
              required
              value={draftTplTitle}
              onChange={(e) => setDraftTplTitle(e.target.value)}
              placeholder="Nome do script (ex: Follow-up Pós-Visita)"
              className="w-full bg-white border border-slate-200 rounded-lg px-2.5 py-1.5 text-xs text-slate-900"
            />
            <select
              value={draftTplCat}
              onChange={(e) => setDraftTplCat(e.target.value as WhatsAppTemplateCategory)}
              className="w-full bg-white border border-slate-200 rounded-lg px-2.5 py-1.5 text-xs text-slate-900"
            >
              {(Object.keys(WHATSAPP_CATEGORY_LABELS) as WhatsAppTemplateCategory[]).map((cat) => (
                <option key={cat} value={cat}>
                  {WHATSAPP_CATEGORY_LABELS[cat]}
                </option>
              ))}
            </select>
            <div className="space-y-1">
              <span className="text-[10.5px] text-slate-500 block">
                Clique para inserir variável dinâmica:
              </span>
              <div className="flex flex-wrap gap-1">
                {VARIABLES.map((v) => (
                  <button
                    key={v}
                    type="button"
                    onClick={() => setDraftTplBody((prev) => `${prev} ${v}`)}
                    className="px-1.5 py-0.5 text-[10.5px] font-mono bg-white border border-slate-200 hover:border-emerald-400 rounded text-slate-700 cursor-pointer"
                  >
                    {v}
                  </button>
                ))}
              </div>
            </div>
            <textarea
              rows={4}
              required
              value={draftTplBody}
              onChange={(e) => setDraftTplBody(e.target.value)}
              className="w-full bg-white border border-slate-200 rounded-lg p-2.5 text-xs text-slate-900"
            />
            <div className="flex justify-end gap-2">
              <button
                type="button"
                onClick={() => setIsEditingTemplate(false)}
                className="px-3 py-1.5 text-xs font-semibold text-slate-600 hover:bg-slate-200 rounded-lg cursor-pointer"
              >
                Cancelar
              </button>
              <button
                type="submit"
                className="inline-flex items-center gap-1 px-3 py-1.5 text-xs font-bold text-white bg-emerald-600 hover:bg-emerald-500 rounded-lg cursor-pointer"
              >
                <Save className="w-3.5 h-3.5" />
                <span>Salvar Script</span>
              </button>
            </div>
          </form>
        )}

        {/* Template List */}
        <div className="divide-y divide-slate-100 border-t border-slate-100">
          {visibleTemplates.map((tpl) => {
            const isSelected = selectedTemplate?.id === tpl.id;
            return (
              <div
                key={tpl.id}
                onClick={() => setSelectedTemplateId(tpl.id)}
                className={`py-3 px-2.5 rounded-lg cursor-pointer transition-colors ${
                  isSelected ? 'bg-emerald-50/70' : 'hover:bg-slate-50'
                }`}
              >
                <div className="flex items-start justify-between gap-2">
                  <div className="min-w-0">
                    <p
                      className={`text-xs font-bold truncate ${
                        isSelected ? 'text-emerald-900' : 'text-slate-900'
                      }`}
                    >
                      {tpl.titulo}
                    </p>
                    <p className="text-[11px] text-slate-500 mt-0.5">
                      {WHATSAPP_CATEGORY_LABELS[tpl.categoria]}
                    </p>
                  </div>
                  <div className="flex items-center gap-1 shrink-0">
                    <button
                      type="button"
                      onClick={(e) => {
                        e.stopPropagation();
                        openEditTemplateEditor(tpl);
                      }}
                      className="px-2 py-1 text-[11px] font-semibold text-slate-600 hover:text-slate-900 hover:bg-white rounded cursor-pointer"
                    >
                      Editar
                    </button>
                    {tpl.custom && (
                      <button
                        type="button"
                        onClick={(e) => {
                          e.stopPropagation();
                          deleteTemplate(tpl.id);
                        }}
                        className="p-1 text-slate-400 hover:text-rose-600 rounded cursor-pointer"
                        title="Excluir script"
                      >
                        <Trash2 className="w-3.5 h-3.5" />
                      </button>
                    )}
                  </div>
                </div>
                <p className="text-[11.5px] text-slate-600 line-clamp-2 mt-1.5 leading-relaxed">
                  {tpl.corpo}
                </p>
              </div>
            );
          })}
        </div>
      </div>

      {/* Right Column: Live Composer & Instant Send */}
      <div className="xl:col-span-7 bg-white border border-slate-200 rounded-xl p-5 space-y-4">
        <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3 pb-3 border-b border-slate-100">
          <div>
            <h3 className="text-sm font-bold text-slate-900">
              Disparo Rápido Personalizado
            </h3>
            <p className="text-xs text-slate-500">
              Escolha o lead do funil para preencher automaticamente dados do poço e abrir no WhatsApp
            </p>
          </div>
          <MessageCircle className="w-5 h-5 text-emerald-600 shrink-0 hidden sm:block" />
        </div>

        <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
          <div>
            <label className="block text-xs font-semibold text-slate-700 mb-1">
              Selecionar Lead do Funil
            </label>
            <select
              value={selectedLeadId}
              onChange={(e) => setSelectedLeadId(e.target.value)}
              className="w-full bg-slate-50 border border-slate-200 focus:bg-white rounded-lg px-3 py-2 text-xs font-medium text-slate-900"
            >
              <option value="">Sem lead vinculado (texto genérico)</option>
              {leads.map((lead) => {
                const well = extractWellInfoFromLead(lead);
                return (
                  <option key={lead.id} value={lead.id}>
                    {lead.nome_empresa} ({lead.estagio}
                    {well.isFromSnirh ? ' · SNIRH' : ''})
                  </option>
                );
              })}
            </select>
          </div>

          <div>
            <label className="block text-xs font-semibold text-slate-700 mb-1">
              WhatsApp do Destinatário (DDD + Número)
            </label>
            <input
              type="text"
              value={phoneOverride}
              onChange={(e) => setPhoneOverride(e.target.value)}
              placeholder="(65) 99999-0000"
              className="w-full bg-slate-50 border border-slate-200 focus:bg-white rounded-lg px-3 py-2 text-xs font-mono text-slate-900"
            />
          </div>
        </div>

        {selectedLead && (
          <div className="text-xs text-slate-600 flex flex-wrap items-center gap-x-2 gap-y-1 bg-slate-50 border border-slate-200/80 rounded-lg px-3 py-2">
            <span className="font-semibold text-slate-800">{selectedLead.contato_nome}</span>
            <span>·</span>
            <span>{selectedLead.estagio}</span>
            {wellInfo.processo && (
              <>
                <span>·</span>
                <span className="font-mono text-sky-800 font-semibold">
                  Proc. {wellInfo.processo}
                </span>
              </>
            )}
            {wellInfo.municipioUf && (
              <>
                <span>·</span>
                <span>{wellInfo.municipioUf}</span>
              </>
            )}
          </div>
        )}

        <div>
          <div className="flex items-center justify-between mb-1">
            <label className="text-xs font-semibold text-slate-700">
              Mensagem Pronta (editável antes do envio)
            </label>
            <span className="text-[11px] font-mono tabular-nums text-slate-400">
              {composedText.length} caracteres
            </span>
          </div>
          <textarea
            rows={9}
            value={composedText}
            onChange={(e) => setComposedText(e.target.value)}
            className="w-full bg-slate-50 border border-slate-200 focus:bg-white rounded-xl p-3.5 text-xs leading-relaxed text-slate-900 focus:outline-none focus:ring-2 focus:ring-emerald-500/20 focus:border-emerald-500"
          />
        </div>

        {loggedFeedback && (
          <div className="p-2.5 bg-emerald-50 border border-emerald-200 rounded-lg text-xs font-semibold text-emerald-800 flex items-center gap-2">
            <CheckCircle2 className="w-4 h-4 text-emerald-600 shrink-0" />
            <span>{loggedFeedback}</span>
          </div>
        )}

        <div className="flex flex-wrap items-center justify-between gap-2 pt-2 border-t border-slate-100">
          <div className="flex flex-wrap items-center gap-2">
            <button
              type="button"
              onClick={handleCopy}
              className="inline-flex items-center gap-1.5 px-3.5 py-2 text-xs font-semibold text-slate-700 bg-slate-100 hover:bg-slate-200 rounded-lg cursor-pointer"
            >
              {copied ? (
                <>
                  <Check className="w-3.5 h-3.5 text-emerald-600" />
                  <span className="text-emerald-700">Copiado!</span>
                </>
              ) : (
                <>
                  <Copy className="w-3.5 h-3.5" />
                  <span>Copiar Mensagem</span>
                </>
              )}
            </button>

            {selectedLead && canEditLeads && (
              <button
                type="button"
                onClick={handleLogWhatsAppFollowUp}
                className="inline-flex items-center gap-1.5 px-3.5 py-2 text-xs font-semibold text-slate-800 bg-white hover:bg-slate-50 border border-slate-300 rounded-lg cursor-pointer"
              >
                <CheckCircle2 className="w-3.5 h-3.5 text-emerald-600" />
                <span>Registrar Follow-up no Lead</span>
              </button>
            )}
          </div>

          {waUrl ? (
            <a
              href={waUrl}
              target="_blank"
              rel="noopener noreferrer"
              className="inline-flex items-center gap-1.5 px-4 py-2 text-xs font-bold text-white bg-emerald-600 hover:bg-emerald-500 rounded-lg transition-colors whitespace-nowrap"
            >
              <MessageCircle className="w-4 h-4" />
              <span>Abrir no WhatsApp</span>
              <ExternalLink className="w-3.5 h-3.5" />
            </a>
          ) : (
            <span className="text-[11px] text-amber-700 font-medium">
              Informe um número de WhatsApp acima para abrir diretamente no app.
            </span>
          )}
        </div>
      </div>
    </div>
  );
};
