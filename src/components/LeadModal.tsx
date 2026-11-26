import React, { useState, useRef, useEffect } from 'react';
import { Lead, LeadStage, LEAD_STAGES, NewLeadInput } from '../types';
import { uploadToComprovantesBucket } from '../lib/supabase';
import { useAuth } from '../context/AuthContext';
import { useLeads } from '../context/LeadContext';
import {
  X,
  Upload,
  FileText,
  Image as ImageIcon,
  AlertCircle,
  CheckCircle2,
  FileUp,
  Loader2,
  Building2,
  DollarSign,
  User,
  Phone,
  Mail,
  Trash2,
  Link as LinkIcon,
  UserCheck,
  Shield,
} from 'lucide-react';

interface LeadModalProps {
  isOpen: boolean;
  onClose: () => void;
  onSave: (leadData: NewLeadInput) => Promise<void>;
  initialData?: Lead | null;
  prefillData?: Partial<NewLeadInput> | null;
  defaultStage?: LeadStage;
}

export const LeadModal: React.FC<LeadModalProps> = ({
  isOpen,
  onClose,
  onSave,
  initialData,
  prefillData,
  defaultStage = 'Prospecção',
}) => {
  const { user, userProfile, isSuperUser, currentRole, allUsers } = useAuth();
  const { availableEmpresas, availableSalesReps } = useLeads();

  const [nomeEmpresa, setNomeEmpresa] = useState('');
  const [contatoNome, setContatoNome] = useState('');
  const [telefone, setTelefone] = useState('');
  const [email, setEmail] = useState('');
  const [estagio, setEstagio] = useState<LeadStage>(defaultStage);
  const [valorProposta, setValorProposta] = useState<number | string>('');
  const [historicoConversa, setHistoricoConversa] = useState('');

  // Atribuição de Carteira e Empresa
  const [empresaNome, setEmpresaNome] = useState('');
  const [vendedorId, setVendedorId] = useState('');
  const [vendedorNome, setVendedorNome] = useState('');

  // URLs dos comprovantes
  const [propostaPdfUrl, setPropostaPdfUrl] = useState('');
  const [printConversaUrl, setPrintConversaUrl] = useState('');

  // Uploading state
  const [pdfFile, setPdfFile] = useState<File | null>(null);
  const [imageFile, setImageFile] = useState<File | null>(null);
  const [imagePreview, setImagePreview] = useState<string | null>(null);
  const [isUploadingPdf, setIsUploadingPdf] = useState(false);
  const [isUploadingImage, setIsUploadingImage] = useState(false);
  const [isSubmitting, setIsSubmitting] = useState(false);
  const [errorMessage, setErrorMessage] = useState<string | null>(null);

  // Manual URL input toggles
  const [showManualPdfUrl, setShowManualPdfUrl] = useState(false);
  const [showManualImageUrl, setShowManualImageUrl] = useState(false);

  const txtInputRef = useRef<HTMLInputElement>(null);
  const pdfInputRef = useRef<HTMLInputElement>(null);
  const imgInputRef = useRef<HTMLInputElement>(null);

  useEffect(() => {
    if (initialData) {
      setNomeEmpresa(initialData.nome_empresa || '');
      setContatoNome(initialData.contato_nome || '');
      setTelefone(initialData.telefone || '');
      setEmail(initialData.email || '');
      setEstagio(initialData.estagio || 'Prospecção');
      setValorProposta(initialData.valor_proposta ?? '');
      setHistoricoConversa(initialData.historico_conversa || '');
      setPropostaPdfUrl(initialData.proposta_pdf_url || '');
      setPrintConversaUrl(initialData.print_conversa_url || '');
      setImagePreview(initialData.print_conversa_url || null);
      setEmpresaNome(initialData.empresa_nome || userProfile?.empresa_nome || 'Grupo Comercial Alpha');
      setVendedorId(initialData.vendedor_id || user?.id || '');
      setVendedorNome(initialData.vendedor_nome || userProfile?.nome || '');
    } else {
      setNomeEmpresa(prefillData?.nome_empresa || '');
      setContatoNome(prefillData?.contato_nome || '');
      setTelefone(prefillData?.telefone || '');
      setEmail(prefillData?.email || '');
      setEstagio(prefillData?.estagio || defaultStage);
      setValorProposta(prefillData?.valor_proposta ?? '');
      setHistoricoConversa(prefillData?.historico_conversa || '');
      setPropostaPdfUrl(prefillData?.proposta_pdf_url || '');
      setPrintConversaUrl(prefillData?.print_conversa_url || '');
      setImagePreview(null);
      setPdfFile(null);
      setImageFile(null);
      setEmpresaNome(prefillData?.empresa_nome || userProfile?.empresa_nome || 'Grupo Comercial Alpha');
      setVendedorId(user?.id || '');
      setVendedorNome(userProfile?.nome || '');
    }
    setErrorMessage(null);
    setShowManualPdfUrl(false);
    setShowManualImageUrl(false);
  }, [initialData, prefillData, defaultStage, isOpen, userProfile, user]);

  if (!isOpen) return null;

  // Leitura de arquivo de transcrição .txt
  const handleTxtFileUpload = (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file) return;

    const reader = new FileReader();
    reader.onload = (event) => {
      const text = event.target?.result as string;
      if (text) {
        setHistoricoConversa((prev) =>
          prev ? `${prev}\n\n--- Arquivo importado (${file.name}) ---\n${text}` : text
        );
      }
    };
    reader.readAsText(file);
    e.target.value = '';
  };

  // Upload direto do PDF para o Bucket 'comprovantes'
  const handlePdfFileSelect = async (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file) return;

    if (file.type !== 'application/pdf' && !file.name.endsWith('.pdf')) {
      setErrorMessage('Por favor, selecione um arquivo em formato PDF.');
      return;
    }

    setPdfFile(file);
    setErrorMessage(null);
    setIsUploadingPdf(true);

    try {
      const publicUrl = await uploadToComprovantesBucket(file, 'propostas');
      setPropostaPdfUrl(publicUrl);
    } catch (err: unknown) {
      const msg = err instanceof Error ? err.message : 'Erro ao enviar PDF';
      console.warn('Falha no upload do PDF:', msg);
      setErrorMessage(`Falha no upload do PDF: ${msg}. Você pode inserir uma URL manual.`);
      setShowManualPdfUrl(true);
    } finally {
      setIsUploadingPdf(false);
    }
  };

  // Upload direto do Print da Conversa para o Bucket 'comprovantes'
  const handleImageFileSelect = async (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file) return;

    if (!file.type.startsWith('image/')) {
      setErrorMessage('Por favor, selecione um arquivo de imagem (PNG, JPG, WEBP).');
      return;
    }

    setImageFile(file);
    setImagePreview(URL.createObjectURL(file));
    setErrorMessage(null);
    setIsUploadingImage(true);

    try {
      const publicUrl = await uploadToComprovantesBucket(file, 'prints');
      setPrintConversaUrl(publicUrl);
    } catch (err: unknown) {
      const msg = err instanceof Error ? err.message : 'Erro ao enviar print';
      console.warn('Falha no upload da imagem:', msg);
      setErrorMessage(`Falha no upload da imagem: ${msg}. Você pode inserir uma URL manual.`);
      setShowManualImageUrl(true);
    } finally {
      setIsUploadingImage(false);
    }
  };

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setErrorMessage(null);

    if (!nomeEmpresa.trim()) {
      setErrorMessage('O nome da empresa é obrigatório.');
      return;
    }

    if (!contatoNome.trim()) {
      setErrorMessage('O nome do contato é obrigatório.');
      return;
    }

    setIsSubmitting(true);

    try {
      const resolvedRep = allUsers.find((u) => u.id === vendedorId);
      const repName = vendedorNome || resolvedRep?.nome || userProfile?.nome || 'Vendedor';

      await onSave({
        nome_empresa: nomeEmpresa.trim(),
        contato_nome: contatoNome.trim(),
        telefone: telefone.trim(),
        email: email.trim(),
        estagio,
        valor_proposta: Number(valorProposta) || 0,
        historico_conversa: historicoConversa.trim(),
        proposta_pdf_url: propostaPdfUrl.trim(),
        print_conversa_url: printConversaUrl.trim(),
        empresa_nome: empresaNome || userProfile?.empresa_nome || 'Grupo Comercial Alpha',
        vendedor_id: vendedorId || user?.id,
        vendedor_nome: repName,
      });
      onClose();
    } catch (err: unknown) {
      const msg = err instanceof Error ? err.message : 'Erro ao salvar lead';
      setErrorMessage(msg);
    } finally {
      setIsSubmitting(false);
    }
  };

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center p-2.5 sm:p-4 bg-slate-900/50 backdrop-blur-xs overflow-y-auto">
      <div className="bg-white border border-slate-200 rounded-2xl w-full max-w-2xl my-2 sm:my-8 overflow-hidden shadow-2xl flex flex-col max-h-[94vh]">
        {/* Header */}
        <div className="px-4 sm:px-6 py-3.5 sm:py-4 border-b border-slate-100 flex items-center justify-between bg-white shrink-0 gap-2">
          <div className="min-w-0">
            <h2 className="text-sm sm:text-base font-bold text-slate-900 flex items-center gap-2 truncate">
              <Building2 className="w-5 h-5 text-emerald-600 shrink-0" />
              <span className="truncate">
                {initialData ? 'Editar Lead Comercial' : 'Registrar Novo Lead Comercial'}
              </span>
            </h2>
            <p className="text-[11px] sm:text-xs text-slate-500 mt-0.5 truncate">
              Prestação de contas de prospecção, negociação e anexos comprobatórios
            </p>
          </div>
          <button
            type="button"
            onClick={onClose}
            className="p-1.5 text-slate-400 hover:text-slate-700 hover:bg-slate-100 rounded-lg transition-colors cursor-pointer shrink-0"
          >
            <X className="w-5 h-5" />
          </button>
        </div>

        {/* Form Body */}
        <form onSubmit={handleSubmit} className="overflow-y-auto p-4 sm:p-6 space-y-4 sm:space-y-5">
          {errorMessage && (
            <div className="p-3.5 bg-rose-50 border border-rose-200 rounded-xl flex items-start gap-2.5 text-xs text-rose-800 leading-relaxed shadow-2xs">
              <AlertCircle className="w-4 h-4 shrink-0 mt-0.5 text-rose-600" />
              <div className="flex-1">{errorMessage}</div>
            </div>
          )}

          {/* Dados Cadastrais Básicos */}
          <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
            <div>
              <label className="block text-xs font-semibold text-slate-700 mb-1.5">
                Nome da Empresa <span className="text-rose-500">*</span>
              </label>
              <div className="relative">
                <Building2 className="w-4 h-4 text-slate-400 absolute left-3 top-1/2 -translate-y-1/2" />
                <input
                  type="text"
                  required
                  value={nomeEmpresa}
                  onChange={(e) => setNomeEmpresa(e.target.value)}
                  placeholder="Ex: Logística Alfa S.A."
                  className="w-full bg-slate-50 border border-slate-200 rounded-xl pl-9 pr-3 py-2 text-xs text-slate-900 placeholder-slate-400 focus:outline-none focus:ring-2 focus:ring-emerald-500/20 focus:border-emerald-500 focus:bg-white transition-all"
                />
              </div>
            </div>

            <div>
              <label className="block text-xs font-semibold text-slate-700 mb-1.5">
                Nome do Contato / Decisor <span className="text-rose-500">*</span>
              </label>
              <div className="relative">
                <User className="w-4 h-4 text-slate-400 absolute left-3 top-1/2 -translate-y-1/2" />
                <input
                  type="text"
                  required
                  value={contatoNome}
                  onChange={(e) => setContatoNome(e.target.value)}
                  placeholder="Ex: Carlos Mendes (Diretor de TI)"
                  className="w-full bg-slate-50 border border-slate-200 rounded-xl pl-9 pr-3 py-2 text-xs text-slate-900 placeholder-slate-400 focus:outline-none focus:ring-2 focus:ring-emerald-500/20 focus:border-emerald-500 focus:bg-white transition-all"
                />
              </div>
            </div>

            <div>
              <label className="block text-xs font-semibold text-slate-700 mb-1.5">
                Telefone / WhatsApp
              </label>
              <div className="relative">
                <Phone className="w-4 h-4 text-slate-400 absolute left-3 top-1/2 -translate-y-1/2" />
                <input
                  type="text"
                  value={telefone}
                  onChange={(e) => setTelefone(e.target.value)}
                  placeholder="Ex: +55 11 98765-4321"
                  className="w-full bg-slate-50 border border-slate-200 rounded-xl pl-9 pr-3 py-2 text-xs text-slate-900 placeholder-slate-400 focus:outline-none focus:ring-2 focus:ring-emerald-500/20 focus:border-emerald-500 focus:bg-white transition-all"
                />
              </div>
            </div>

            <div>
              <label className="block text-xs font-semibold text-slate-700 mb-1.5">
                E-mail Corporativo
              </label>
              <div className="relative">
                <Mail className="w-4 h-4 text-slate-400 absolute left-3 top-1/2 -translate-y-1/2" />
                <input
                  type="email"
                  value={email}
                  onChange={(e) => setEmail(e.target.value)}
                  placeholder="carlos.mendes@empresa.com.br"
                  className="w-full bg-slate-50 border border-slate-200 rounded-xl pl-9 pr-3 py-2 text-xs text-slate-900 placeholder-slate-400 focus:outline-none focus:ring-2 focus:ring-emerald-500/20 focus:border-emerald-500 focus:bg-white transition-all"
                />
              </div>
            </div>
          </div>

          {/* Atribuição de Carteira & Empresa (Multi-carteira e Multi-empresa) */}
          <div className="grid grid-cols-1 md:grid-cols-2 gap-4 pt-2 border-t border-slate-100">
            <div>
              <label className="block text-xs font-semibold text-slate-700 mb-1.5 flex items-center gap-1.5">
                <UserCheck className="w-3.5 h-3.5 text-emerald-600" />
                Vendedor Responsável (Carteira)
              </label>
              {currentRole === 'vendedor' ? (
                <div className="w-full bg-slate-100 border border-slate-200 rounded-xl px-3 py-2 text-xs text-slate-700 font-medium flex items-center justify-between">
                  <span>{userProfile?.nome || user?.email || 'Minha Carteira'}</span>
                  <span className="text-[10px] bg-emerald-100 text-emerald-800 px-2 py-0.5 rounded font-semibold">
                    Minha Carteira
                  </span>
                </div>
              ) : (
                <select
                  value={vendedorId}
                  onChange={(e) => {
                    const selId = e.target.value;
                    setVendedorId(selId);
                    const found = allUsers.find((u) => u.id === selId);
                    if (found) setVendedorNome(found.nome || found.email);
                  }}
                  className="w-full bg-slate-50 border border-slate-200 rounded-xl px-3 py-2 text-xs text-slate-900 font-medium focus:outline-none focus:ring-2 focus:ring-emerald-500/20 focus:border-emerald-500 focus:bg-white transition-all cursor-pointer"
                >
                  <option value="">Selecione um vendedor da equipe...</option>
                  {allUsers
                    .filter((u) => u.role === 'vendedor' || u.role === 'gestor')
                    .map((rep) => (
                      <option key={rep.id} value={rep.id}>
                        {rep.nome || rep.email} ({rep.cargo || rep.role})
                      </option>
                    ))}
                </select>
              )}
            </div>

            <div>
              <label className="block text-xs font-semibold text-slate-700 mb-1.5 flex items-center gap-1.5">
                <Building2 className="w-3.5 h-3.5 text-purple-600" />
                Empresa Proprietária
              </label>
              {isSuperUser ? (
                <input
                  type="text"
                  list="lead-empresas"
                  value={empresaNome}
                  onChange={(e) => setEmpresaNome(e.target.value)}
                  placeholder="Nome da empresa..."
                  className="w-full bg-slate-50 border border-slate-200 rounded-xl px-3 py-2 text-xs text-slate-900 font-medium focus:outline-none focus:ring-2 focus:ring-purple-500/20 focus:border-purple-500 focus:bg-white transition-all"
                />
              ) : (
                <div className="w-full bg-slate-100 border border-slate-200 rounded-xl px-3 py-2 text-xs text-slate-700 font-medium flex items-center justify-between">
                  <span>{empresaNome || userProfile?.empresa_nome || 'Grupo Comercial Alpha'}</span>
                  <span className="text-[10px] bg-slate-200 text-slate-700 px-2 py-0.5 rounded font-semibold">
                    Sua Empresa
                  </span>
                </div>
              )}
              {isSuperUser && (
                <datalist id="lead-empresas">
                  {availableEmpresas.map((emp) => (
                    <option key={emp} value={emp} />
                  ))}
                </datalist>
              )}
            </div>
          </div>

          {/* Dados Comerciais: Estágio e Valor */}
          <div className="grid grid-cols-1 md:grid-cols-2 gap-4 pt-2 border-t border-slate-100">
            <div>
              <label className="block text-xs font-semibold text-slate-700 mb-1.5">
                Estágio do Funil Comercial
              </label>
              <select
                value={estagio}
                onChange={(e) => setEstagio(e.target.value as LeadStage)}
                className="w-full bg-slate-50 border border-slate-200 rounded-xl px-3 py-2 text-xs text-slate-900 font-medium focus:outline-none focus:ring-2 focus:ring-emerald-500/20 focus:border-emerald-500 focus:bg-white transition-all cursor-pointer"
              >
                {LEAD_STAGES.map((st) => (
                  <option key={st} value={st}>
                    {st}
                  </option>
                ))}
              </select>
            </div>

            <div>
              <label className="block text-xs font-semibold text-slate-700 mb-1.5">
                Valor da Proposta (R$)
              </label>
              <div className="relative">
                <DollarSign className="w-4 h-4 text-slate-400 absolute left-3 top-1/2 -translate-y-1/2" />
                <input
                  type="number"
                  step="0.01"
                  min="0"
                  value={valorProposta}
                  onChange={(e) => setValorProposta(e.target.value)}
                  placeholder="0,00"
                  className="w-full bg-slate-50 border border-slate-200 rounded-xl pl-9 pr-3 py-2 text-xs font-mono font-semibold text-slate-900 focus:outline-none focus:ring-2 focus:ring-emerald-500/20 focus:border-emerald-500 focus:bg-white transition-all"
                />
              </div>
            </div>
          </div>

          {/* Área de Texto para Conversa / Transcrição */}
          <div className="pt-2 border-t border-slate-100">
            <div className="flex items-center justify-between mb-1.5">
              <label className="block text-xs font-semibold text-slate-700">
                Histórico / Transcrição da Conversa (WhatsApp, Reunião, E-mails)
              </label>
              <div className="flex items-center gap-2">
                <input
                  type="file"
                  ref={txtInputRef}
                  accept=".txt"
                  onChange={handleTxtFileUpload}
                  className="hidden"
                />
                <button
                  type="button"
                  onClick={() => txtInputRef.current?.click()}
                  className="text-[11px] text-slate-500 hover:text-slate-800 flex items-center gap-1 hover:underline cursor-pointer font-medium"
                  title="Importar texto de arquivo .txt"
                >
                  <FileUp className="w-3.5 h-3.5" />
                  <span>Carregar arquivo .txt</span>
                </button>
              </div>
            </div>
            <textarea
              rows={5}
              value={historicoConversa}
              onChange={(e) => setHistoricoConversa(e.target.value)}
              placeholder="Cole aqui transcrições de mensagens do WhatsApp, notas de reuniões comerciais, alinhamentos de escopo ou orçamentos..."
              className="w-full bg-slate-50 border border-slate-200 rounded-xl p-3 text-xs font-mono text-slate-800 focus:outline-none focus:ring-2 focus:ring-emerald-500/20 focus:border-emerald-500 focus:bg-white resize-y leading-relaxed"
            />
          </div>

          {/* UPLOAD DE ANEXOS (SUPABASE STORAGE - Bucket 'comprovantes') */}
          <div className="pt-2 border-t border-slate-100 space-y-4">
            <div className="flex items-center justify-between">
              <div>
                <span className="text-xs font-bold text-slate-800">
                  Comprovantes & Anexos (Bucket 'comprovantes')
                </span>
                <p className="text-[11px] text-slate-500">
                  Armazenamento em nuvem no Supabase Storage para auditoria comercial
                </p>
              </div>
            </div>

            <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
              {/* 1. Upload Proposta PDF */}
              <div className="bg-slate-50 border border-slate-200 rounded-xl p-3.5 flex flex-col justify-between">
                <div className="flex items-center justify-between mb-2">
                  <span className="text-xs font-semibold text-slate-700 flex items-center gap-1.5">
                    <FileText className="w-3.5 h-3.5 text-amber-600" />
                    Proposta Comercial (PDF)
                  </span>
                  <button
                    type="button"
                    onClick={() => setShowManualPdfUrl(!showManualPdfUrl)}
                    className="text-[10px] text-slate-500 hover:text-slate-800 flex items-center gap-0.5 cursor-pointer"
                  >
                    <LinkIcon className="w-2.5 h-2.5" />
                    {showManualPdfUrl ? 'Ocultar URL' : 'Editar URL'}
                  </button>
                </div>

                {propostaPdfUrl ? (
                  <div className="bg-white border border-amber-200 rounded-xl p-2.5 flex items-center justify-between gap-2 text-xs shadow-2xs">
                    <div className="flex items-center gap-2 truncate text-amber-900 font-medium">
                      <CheckCircle2 className="w-4 h-4 shrink-0 text-amber-600" />
                      <span className="truncate text-xs">
                        {pdfFile ? pdfFile.name : 'PDF da Proposta Vinculado'}
                      </span>
                    </div>
                    <button
                      type="button"
                      onClick={() => {
                        setPropostaPdfUrl('');
                        setPdfFile(null);
                      }}
                      className="text-slate-400 hover:text-rose-600 p-1 cursor-pointer"
                      title="Remover anexo"
                    >
                      <Trash2 className="w-3.5 h-3.5" />
                    </button>
                  </div>
                ) : (
                  <div>
                    <input
                      type="file"
                      ref={pdfInputRef}
                      accept="application/pdf,.pdf"
                      onChange={handlePdfFileSelect}
                      className="hidden"
                    />
                    <button
                      type="button"
                      disabled={isUploadingPdf}
                      onClick={() => pdfInputRef.current?.click()}
                      className="w-full border border-dashed border-slate-300 hover:border-amber-500 rounded-xl py-4 px-3 flex flex-col items-center justify-center gap-1.5 text-slate-600 hover:text-slate-900 transition-colors bg-white cursor-pointer shadow-2xs"
                    >
                      {isUploadingPdf ? (
                        <>
                          <Loader2 className="w-5 h-5 text-amber-600 animate-spin" />
                          <span className="text-xs font-medium text-amber-700">Enviando PDF para o bucket...</span>
                        </>
                      ) : (
                        <>
                          <Upload className="w-5 h-5 text-slate-400" />
                          <span className="text-xs font-semibold">Selecionar Proposta PDF</span>
                          <span className="text-[10px] text-slate-400">
                            Upload direto para bucket 'comprovantes'
                          </span>
                        </>
                      )}
                    </button>
                  </div>
                )}

                {showManualPdfUrl && (
                  <div className="mt-2 pt-2 border-t border-slate-200">
                    <input
                      type="url"
                      value={propostaPdfUrl}
                      onChange={(e) => setPropostaPdfUrl(e.target.value)}
                      placeholder="https://.../proposta.pdf"
                      className="w-full bg-white border border-slate-200 rounded-lg px-2.5 py-1 text-[11px] text-slate-800 font-mono focus:outline-none focus:border-amber-500"
                    />
                  </div>
                )}
              </div>

              {/* 2. Upload Print / Imagem da Conversa */}
              <div className="bg-slate-50 border border-slate-200 rounded-xl p-3.5 flex flex-col justify-between">
                <div className="flex items-center justify-between mb-2">
                  <span className="text-xs font-semibold text-slate-700 flex items-center gap-1.5">
                    <ImageIcon className="w-3.5 h-3.5 text-sky-600" />
                    Print da Conversa / Comprovante
                  </span>
                  <button
                    type="button"
                    onClick={() => setShowManualImageUrl(!showManualImageUrl)}
                    className="text-[10px] text-slate-500 hover:text-slate-800 flex items-center gap-0.5 cursor-pointer"
                  >
                    <LinkIcon className="w-2.5 h-2.5" />
                    {showManualImageUrl ? 'Ocultar URL' : 'Editar URL'}
                  </button>
                </div>

                {printConversaUrl || imagePreview ? (
                  <div className="bg-white border border-sky-200 rounded-xl p-2 flex items-center justify-between gap-3 text-xs shadow-2xs">
                    <div className="flex items-center gap-2 truncate">
                      {imagePreview && (
                        <img
                          src={imagePreview}
                          alt="Preview"
                          className="w-10 h-10 object-cover rounded-lg border border-slate-200 shrink-0"
                        />
                      )}
                      <div className="truncate text-sky-900 font-medium">
                        <CheckCircle2 className="w-3.5 h-3.5 inline mr-1 text-sky-600" />
                        <span className="truncate text-xs">
                          {imageFile ? imageFile.name : 'Print vinculado'}
                        </span>
                      </div>
                    </div>
                    <button
                      type="button"
                      onClick={() => {
                        setPrintConversaUrl('');
                        setImageFile(null);
                        setImagePreview(null);
                      }}
                      className="text-slate-400 hover:text-rose-600 p-1 cursor-pointer"
                      title="Remover print"
                    >
                      <Trash2 className="w-3.5 h-3.5" />
                    </button>
                  </div>
                ) : (
                  <div>
                    <input
                      type="file"
                      ref={imgInputRef}
                      accept="image/*"
                      onChange={handleImageFileSelect}
                      className="hidden"
                    />
                    <button
                      type="button"
                      disabled={isUploadingImage}
                      onClick={() => imgInputRef.current?.click()}
                      className="w-full border border-dashed border-slate-300 hover:border-sky-500 rounded-xl py-4 px-3 flex flex-col items-center justify-center gap-1.5 text-slate-600 hover:text-slate-900 transition-colors bg-white cursor-pointer shadow-2xs"
                    >
                      {isUploadingImage ? (
                        <>
                          <Loader2 className="w-5 h-5 text-sky-600 animate-spin" />
                          <span className="text-xs font-medium text-sky-700">Enviando imagem para o bucket...</span>
                        </>
                      ) : (
                        <>
                          <Upload className="w-5 h-5 text-slate-400" />
                          <span className="text-xs font-semibold">Selecionar Imagem/Print</span>
                          <span className="text-[10px] text-slate-400">
                            Upload direto para bucket 'comprovantes'
                          </span>
                        </>
                      )}
                    </button>
                  </div>
                )}

                {showManualImageUrl && (
                  <div className="mt-2 pt-2 border-t border-slate-200">
                    <input
                      type="url"
                      value={printConversaUrl}
                      onChange={(e) => {
                        setPrintConversaUrl(e.target.value);
                        setImagePreview(e.target.value || null);
                      }}
                      placeholder="https://.../print.png"
                      className="w-full bg-white border border-slate-200 rounded-lg px-2.5 py-1 text-[11px] text-slate-800 font-mono focus:outline-none focus:border-sky-500"
                    />
                  </div>
                )}
              </div>
            </div>
          </div>

          {/* Footer Actions */}
          <div className="pt-4 border-t border-slate-100 flex items-center justify-end gap-3 shrink-0">
            <button
              type="button"
              onClick={onClose}
              disabled={isSubmitting}
              className="px-4 py-2 text-xs font-semibold text-slate-600 hover:text-slate-900 hover:bg-slate-100 rounded-xl transition-colors cursor-pointer"
            >
              Cancelar
            </button>
            <button
              type="submit"
              disabled={isSubmitting || isUploadingPdf || isUploadingImage}
              className="flex items-center gap-2 px-5 py-2 text-xs font-semibold text-white bg-emerald-600 hover:bg-emerald-500 rounded-xl transition-all shadow-xs hover:shadow-sm disabled:opacity-50 cursor-pointer"
            >
              {isSubmitting ? (
                <>
                  <Loader2 className="w-4 h-4 animate-spin" />
                  <span>Salvando no Supabase...</span>
                </>
              ) : (
                <span>{initialData ? 'Atualizar Lead' : 'Cadastrar Lead'}</span>
              )}
            </button>
          </div>
        </form>
      </div>
    </div>
  );
};
