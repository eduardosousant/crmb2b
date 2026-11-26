import React, { useState, useEffect } from 'react';
import {
  getResolvedSupabaseConfig,
  saveSupabaseConfig,
  clearSupabaseConfig,
  DEFAULT_SQL_SETUP,
  getSupabase,
  SAMPLE_INITIAL_LEADS,
} from '../lib/supabase';
import { useAuth } from '../context/AuthContext';
import { useLeads } from '../context/LeadContext';
import {
  X,
  Database,
  CheckCircle2,
  AlertTriangle,
  Copy,
  Check,
  Key,
  Globe,
  Loader2,
  Code2,
  Layers,
  Sparkles,
  BookOpen,
} from 'lucide-react';

interface SettingsModalProps {
  isOpen: boolean;
  onClose: () => void;
}

export const SettingsModal: React.FC<SettingsModalProps> = ({
  isOpen,
  onClose,
}) => {
  const { reloadConfig, isDemoMode, exitDemoMode, enterDemoMode } = useAuth();
  const { refreshLeads, createLead } = useLeads();

  const [url, setUrl] = useState('');
  const [anonKey, setAnonKey] = useState('');
  const [copiedSql, setCopiedSql] = useState(false);
  const [saveSuccess, setSaveSuccess] = useState(false);

  // Connection testing states
  const [isTesting, setIsTesting] = useState(false);
  const [testResult, setTestResult] = useState<{
    authOk: boolean;
    tableOk: boolean;
    bucketOk: boolean;
    message: string;
  } | null>(null);

  const [activeTab, setActiveTab] = useState<'creds' | 'sql' | 'guia' | 'demo'>('creds');
  const [isSeeding, setIsSeeding] = useState(false);
  const [seedSuccess, setSeedSuccess] = useState(false);

  useEffect(() => {
    if (isOpen) {
      const current = getResolvedSupabaseConfig();
      setUrl(current.url);
      setAnonKey(current.anonKey);
      setSaveSuccess(false);
      setTestResult(null);
      setSeedSuccess(false);
    }
  }, [isOpen]);

  if (!isOpen) return null;

  const handleSave = (e: React.FormEvent) => {
    e.preventDefault();
    if (!url.trim() || !anonKey.trim()) {
      alert('Por favor, informe a URL e a Anon Key do Supabase.');
      return;
    }

    saveSupabaseConfig(url.trim(), anonKey.trim());
    setSaveSuccess(true);
    reloadConfig();
    setTimeout(() => {
      refreshLeads();
      setSaveSuccess(false);
    }, 800);
  };

  const handleClear = () => {
    if (confirm('Deseja limpar as credenciais salvas do Supabase neste navegador?')) {
      clearSupabaseConfig();
      setUrl('');
      setAnonKey('');
      reloadConfig();
      refreshLeads();
    }
  };

  const handleTestConnection = async () => {
    setIsTesting(true);
    setTestResult(null);

    // Save temporary if user typed something new
    if (url.trim() && anonKey.trim()) {
      saveSupabaseConfig(url.trim(), anonKey.trim());
      reloadConfig();
    }

    const sb = getSupabase();
    if (!sb) {
      setIsTesting(false);
      setTestResult({
        authOk: false,
        tableOk: false,
        bucketOk: false,
        message: 'Cliente Supabase não inicializado. Verifique a URL e a chave.',
      });
      return;
    }

    let authOk = false;
    let tableOk = false;
    let bucketOk = false;
    const notes: string[] = [];

    try {
      // 1. Auth check
      const { error: authErr } = await sb.auth.getSession();
      if (!authErr) {
        authOk = true;
        notes.push('Autenticação Supabase ativa');
      } else {
        notes.push(`Auth: ${authErr.message}`);
      }

      // 2. Table check: leads and user_profiles
      const { error: tableErr } = await sb.from('leads').select('id').limit(1);
      if (!tableErr) {
        tableOk = true;
        notes.push('Tabela "leads" acessível');
      } else {
        notes.push(`Tabela leads: ${tableErr.message}`);
      }

      const { error: profilesErr } = await sb.from('user_profiles').select('id').limit(1);
      if (!profilesErr) {
        notes.push('Tabela "user_profiles" acessível');
      } else {
        notes.push(`Perfis de usuários: execute o Script SQL para criar tabela user_profiles`);
      }

      // 3. Storage bucket check
      const { data: bucketData, error: bucketErr } = await sb.storage
        .from('comprovantes')
        .list('', { limit: 1 });

      if (!bucketErr && bucketData !== null) {
        bucketOk = true;
        notes.push('Bucket "comprovantes" verificado');
      } else {
        notes.push(
          bucketErr
            ? `Bucket comprovantes: ${bucketErr.message}`
            : 'Bucket comprovantes não respondeu'
        );
      }

      setTestResult({
        authOk,
        tableOk,
        bucketOk,
        message: notes.join(' · '),
      });
    } catch (err: unknown) {
      const msg = err instanceof Error ? err.message : 'Falha desconhecida';
      setTestResult({
        authOk,
        tableOk,
        bucketOk,
        message: `Erro na verificação: ${msg}`,
      });
    } finally {
      setIsTesting(false);
    }
  };

  const handleCopySql = () => {
    navigator.clipboard.writeText(DEFAULT_SQL_SETUP);
    setCopiedSql(true);
    setTimeout(() => setCopiedSql(false), 2500);
  };

  const handleSeedLeads = async () => {
    setIsSeeding(true);
    setSeedSuccess(false);
    try {
      for (const sample of SAMPLE_INITIAL_LEADS) {
        await createLead({
          nome_empresa: sample.nome_empresa,
          contato_nome: sample.contato_nome,
          telefone: sample.telefone,
          email: sample.email,
          estagio: sample.estagio,
          valor_proposta: sample.valor_proposta,
          historico_conversa: sample.historico_conversa,
          proposta_pdf_url: sample.proposta_pdf_url,
          print_conversa_url: sample.print_conversa_url,
        });
      }
      setSeedSuccess(true);
      await refreshLeads();
    } catch (err) {
      console.error('Erro ao popular dados de exemplo:', err);
    } finally {
      setIsSeeding(false);
    }
  };

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-slate-900/40 backdrop-blur-xs overflow-y-auto">
      <div className="bg-white border border-slate-200 rounded-2xl w-full max-w-2xl my-8 overflow-hidden shadow-2xl flex flex-col max-h-[90vh]">
        {/* Header */}
        <div className="px-6 py-4 border-b border-slate-100 flex items-center justify-between bg-white shrink-0">
          <div className="flex items-center gap-2.5">
            <div className="w-9 h-9 rounded-xl bg-emerald-50 border border-emerald-200 flex items-center justify-center text-emerald-600 shadow-2xs">
              <Database className="w-5 h-5" />
            </div>
            <div>
              <h2 className="text-base font-bold text-slate-900">
                Integração & Configurações Supabase
              </h2>
              <p className="text-xs text-slate-500">
                Gerencie credenciais, schemas de tabelas e buckets de armazenamento
              </p>
            </div>
          </div>
          <button
            type="button"
            onClick={onClose}
            className="p-1.5 text-slate-400 hover:text-slate-700 hover:bg-slate-100 rounded-xl transition-colors cursor-pointer"
          >
            <X className="w-5 h-5" />
          </button>
        </div>

        {/* Tab Buttons */}
        <div className="px-6 pt-2 border-b border-slate-200 flex items-center gap-2 bg-slate-50 shrink-0 overflow-x-auto">
          <button
            type="button"
            onClick={() => setActiveTab('creds')}
            className={`px-3 py-2 text-xs font-semibold border-b-2 transition-colors flex items-center gap-1.5 whitespace-nowrap cursor-pointer ${
              activeTab === 'creds'
                ? 'border-emerald-600 text-emerald-700'
                : 'border-transparent text-slate-500 hover:text-slate-800'
            }`}
          >
            <Key className="w-3.5 h-3.5" />
            <span>Credenciais do Projeto</span>
          </button>

          <button
            type="button"
            onClick={() => setActiveTab('sql')}
            className={`px-3 py-2 text-xs font-semibold border-b-2 transition-colors flex items-center gap-1.5 whitespace-nowrap cursor-pointer ${
              activeTab === 'sql'
                ? 'border-emerald-600 text-emerald-700'
                : 'border-transparent text-slate-500 hover:text-slate-800'
            }`}
          >
            <Code2 className="w-3.5 h-3.5" />
            <span>Script SQL (Tabelas & Bucket)</span>
          </button>

          <button
            type="button"
            onClick={() => setActiveTab('guia')}
            className={`px-3 py-2 text-xs font-semibold border-b-2 transition-colors flex items-center gap-1.5 whitespace-nowrap cursor-pointer ${
              activeTab === 'guia'
                ? 'border-emerald-600 text-emerald-700'
                : 'border-transparent text-slate-500 hover:text-slate-800'
            }`}
          >
            <BookOpen className="w-3.5 h-3.5" />
            <span>Guia Passo a Passo</span>
          </button>

          <button
            type="button"
            onClick={() => setActiveTab('demo')}
            className={`px-3 py-2 text-xs font-semibold border-b-2 transition-colors flex items-center gap-1.5 whitespace-nowrap cursor-pointer ${
              activeTab === 'demo'
                ? 'border-emerald-600 text-emerald-700'
                : 'border-transparent text-slate-500 hover:text-slate-800'
            }`}
          >
            <Layers className="w-3.5 h-3.5" />
            <span>Dados de Demonstração</span>
          </button>
        </div>

        {/* Tab Body */}
        <div className="overflow-y-auto p-6 space-y-5 bg-white">
          {activeTab === 'creds' && (
            <form onSubmit={handleSave} className="space-y-4">
              <div>
                <label className="block text-xs font-semibold text-slate-700 mb-1.5">
                  Project URL (NEXT_PUBLIC_SUPABASE_URL)
                </label>
                <div className="relative">
                  <Globe className="w-4 h-4 text-slate-400 absolute left-3 top-1/2 -translate-y-1/2" />
                  <input
                    type="url"
                    required
                    value={url}
                    onChange={(e) => setUrl(e.target.value)}
                    placeholder="https://xyzcompany.supabase.co"
                    className="w-full bg-slate-50 border border-slate-200 rounded-xl pl-9 pr-3 py-2.5 text-xs text-slate-900 font-mono focus:outline-none focus:ring-2 focus:ring-emerald-500/20 focus:border-emerald-500 focus:bg-white transition-all"
                  />
                </div>
                <span className="text-[11px] text-slate-500 mt-1 block">
                  Encontrado no painel do Supabase em Project Settings &gt; API
                </span>
              </div>

              <div>
                <label className="block text-xs font-semibold text-slate-700 mb-1.5">
                  Anon / Public Key (NEXT_PUBLIC_SUPABASE_ANON_KEY)
                </label>
                <div className="relative">
                  <Key className="w-4 h-4 text-slate-400 absolute left-3 top-1/2 -translate-y-1/2" />
                  <input
                    type="password"
                    required
                    value={anonKey}
                    onChange={(e) => setAnonKey(e.target.value)}
                    placeholder="eyJhbGciOiJIUzI1NiIsInR5cCI6IkpXVCJ9..."
                    className="w-full bg-slate-50 border border-slate-200 rounded-xl pl-9 pr-3 py-2.5 text-xs text-slate-900 font-mono focus:outline-none focus:ring-2 focus:ring-emerald-500/20 focus:border-emerald-500 focus:bg-white transition-all"
                  />
                </div>
                <span className="text-[11px] text-slate-500 mt-1 block">
                  Chave pública anon do seu projeto Supabase
                </span>
              </div>

              {/* Action buttons */}
              <div className="flex flex-wrap items-center justify-between gap-2 pt-2">
                <div className="flex items-center gap-2">
                  <button
                    type="submit"
                    className="px-4 py-2 text-xs font-semibold text-white bg-emerald-600 hover:bg-emerald-500 rounded-xl transition-colors cursor-pointer shadow-xs"
                  >
                    Salvar Credenciais
                  </button>

                  <button
                    type="button"
                    onClick={handleTestConnection}
                    disabled={isTesting}
                    className="flex items-center gap-1.5 px-3.5 py-2 text-xs font-semibold text-slate-700 bg-slate-100 hover:bg-slate-200 border border-slate-200 rounded-xl transition-colors cursor-pointer disabled:opacity-50"
                  >
                    {isTesting ? (
                      <>
                        <Loader2 className="w-3.5 h-3.5 animate-spin text-emerald-600" />
                        <span>Testando...</span>
                      </>
                    ) : (
                      <>
                        <Database className="w-3.5 h-3.5" />
                        <span>Testar Conexão</span>
                      </>
                    )}
                  </button>
                </div>

                <button
                  type="button"
                  onClick={handleClear}
                  className="text-xs text-slate-400 hover:text-rose-600 transition-colors"
                >
                  Limpar credenciais
                </button>
              </div>

              {saveSuccess && (
                <div className="p-3 bg-emerald-50 border border-emerald-200 rounded-xl flex items-center gap-2 text-xs text-emerald-800">
                  <CheckCircle2 className="w-4 h-4 text-emerald-600 shrink-0" />
                  <span>Credenciais salvas com sucesso no navegador!</span>
                </div>
              )}

              {/* Test diagnostic feedback */}
              {testResult && (
                <div className="mt-3 p-4 bg-slate-50 border border-slate-200 rounded-xl text-xs space-y-2.5">
                  <div className="font-bold text-slate-900">
                    Resultado do Teste de Conexão:
                  </div>

                  <div className="grid grid-cols-1 sm:grid-cols-3 gap-2 pt-1">
                    <div
                      className={`p-2.5 rounded-xl border flex items-center gap-2 ${
                        testResult.authOk
                          ? 'bg-emerald-50 border-emerald-200 text-emerald-800'
                          : 'bg-rose-50 border-rose-200 text-rose-800'
                      }`}
                    >
                      {testResult.authOk ? (
                        <CheckCircle2 className="w-4 h-4 text-emerald-600 shrink-0" />
                      ) : (
                        <AlertTriangle className="w-4 h-4 text-rose-600 shrink-0" />
                      )}
                      <span className="font-medium">Auth API: {testResult.authOk ? 'Online' : 'Falha'}</span>
                    </div>

                    <div
                      className={`p-2.5 rounded-xl border flex items-center gap-2 ${
                        testResult.tableOk
                          ? 'bg-emerald-50 border-emerald-200 text-emerald-800'
                          : 'bg-amber-50 border-amber-200 text-amber-800'
                      }`}
                    >
                      {testResult.tableOk ? (
                        <CheckCircle2 className="w-4 h-4 text-emerald-600 shrink-0" />
                      ) : (
                        <AlertTriangle className="w-4 h-4 text-amber-600 shrink-0" />
                      )}
                      <span className="font-medium">Tabela 'leads': {testResult.tableOk ? 'Existe' : 'Ausente'}</span>
                    </div>

                    <div
                      className={`p-2.5 rounded-xl border flex items-center gap-2 ${
                        testResult.bucketOk
                          ? 'bg-emerald-50 border-emerald-200 text-emerald-800'
                          : 'bg-amber-50 border-amber-200 text-amber-800'
                      }`}
                    >
                      {testResult.bucketOk ? (
                        <CheckCircle2 className="w-4 h-4 text-emerald-600 shrink-0" />
                      ) : (
                        <AlertTriangle className="w-4 h-4 text-amber-600 shrink-0" />
                      )}
                      <span className="font-medium">Bucket: {testResult.bucketOk ? 'OK' : 'Ausente'}</span>
                    </div>
                  </div>

                  <p className="text-slate-600 text-[11.5px] pt-1">
                    {testResult.message}
                  </p>
                  {(!testResult.tableOk || !testResult.bucketOk) && (
                    <p className="text-amber-800 bg-amber-50 p-2.5 rounded-lg border border-amber-200 text-[11.5px]">
                      Dica: Acesse a aba "Script SQL" acima e execute o script no SQL Editor do Supabase para criar a tabela e o bucket automaticamente.
                    </p>
                  )}
                </div>
              )}
            </form>
          )}

          {activeTab === 'sql' && (
            <div className="space-y-3">
              <div className="flex items-center justify-between">
                <div>
                  <h3 className="text-xs font-bold text-slate-900">
                    Script SQL para o Supabase SQL Editor
                  </h3>
                  <p className="text-[11px] text-slate-500">
                    Cria a tabela 'leads', configura permissões RLS e inicializa o bucket 'comprovantes'.
                  </p>
                </div>
                <button
                  type="button"
                  onClick={handleCopySql}
                  className="flex items-center gap-1.5 px-3 py-1.5 text-xs font-semibold text-emerald-800 bg-emerald-50 hover:bg-emerald-100 border border-emerald-200 rounded-xl transition-colors cursor-pointer"
                >
                  {copiedSql ? (
                    <>
                      <Check className="w-3.5 h-3.5 text-emerald-600" />
                      <span>Copiado!</span>
                    </>
                  ) : (
                    <>
                      <Copy className="w-3.5 h-3.5" />
                      <span>Copiar SQL</span>
                    </>
                  )}
                </button>
              </div>

              <div className="relative">
                <pre className="p-4 bg-slate-900 border border-slate-800 rounded-xl font-mono text-[11px] text-emerald-300 overflow-x-auto max-h-[300px] leading-relaxed shadow-inner">
                  {DEFAULT_SQL_SETUP}
                </pre>
              </div>

              <div className="p-3.5 bg-slate-50 border border-slate-200 rounded-xl text-xs text-slate-600 space-y-1.5">
                <div className="font-bold text-slate-900">Como executar no Supabase:</div>
                <ol className="list-decimal list-inside space-y-1 text-[11.5px]">
                  <li>Acesse o painel do seu projeto no Supabase.</li>
                  <li>No menu lateral esquerdo, clique em <strong>SQL Editor</strong>.</li>
                  <li>Clique em <strong>New Query</strong>, cole o código acima e clique em <strong>Run</strong>.</li>
                </ol>
              </div>
            </div>
          )}

          {activeTab === 'guia' && (
            <div className="space-y-4">
              <div className="p-4 bg-slate-50 border border-slate-200 rounded-xl space-y-3">
                <h3 className="text-xs font-bold text-slate-900 flex items-center gap-2">
                  <BookOpen className="w-4 h-4 text-emerald-600" />
                  Passo a Passo Completo para Configuração no Supabase
                </h3>
                <p className="text-xs text-slate-600 leading-relaxed">
                  Siga estas 4 etapas simples para deixar seu banco de dados, autenticação e armazenamento de comprovantes 100% integrados:
                </p>

                <div className="space-y-3 pt-1 text-xs">
                  {/* Passo 1 */}
                  <div className="p-3.5 bg-white border border-slate-200 rounded-xl shadow-2xs">
                    <div className="font-bold text-emerald-700 mb-1 flex items-center gap-1.5">
                      <span className="w-4 h-4 rounded-full bg-emerald-100 border border-emerald-300 text-emerald-800 flex items-center justify-center text-[10px]">1</span>
                      Copiar as Chaves do Projeto
                    </div>
                    <p className="text-slate-600 text-[11.5px] leading-relaxed">
                      No painel do Supabase (<a href="https://supabase.com/dashboard" target="_blank" rel="noreferrer" className="text-emerald-600 underline font-semibold">supabase.com</a>), acesse seu projeto e vá em:
                      <br />
                      <strong>Project Settings (ícone de engrenagem) &gt; API</strong>.
                      <br />
                      Copie o <strong>Project URL</strong> e a chave <strong>anon / public key</strong> e cole na aba <em>Credenciais do Projeto</em> acima.
                    </p>
                  </div>

                  {/* Passo 2 */}
                  <div className="p-3.5 bg-white border border-slate-200 rounded-xl shadow-2xs">
                    <div className="font-bold text-emerald-700 mb-1 flex items-center gap-1.5">
                      <span className="w-4 h-4 rounded-full bg-emerald-100 border border-emerald-300 text-emerald-800 flex items-center justify-center text-[10px]">2</span>
                      Executar o Script SQL no Supabase
                    </div>
                    <p className="text-slate-600 text-[11.5px] leading-relaxed">
                      Acesse o menu lateral esquerdo do Supabase e clique em <strong>SQL Editor</strong>.
                      <br />
                      Clique em <strong>New Query</strong>, cole todo o código da aba <em>Script SQL</em> deste painel e clique em <strong>Run</strong>.
                      <br />
                      <span className="text-slate-500 text-[11px]">
                        Isso cria a tabela <code className="text-emerald-700 font-semibold bg-emerald-50 px-1 py-0.5 rounded">leads</code>, ativa o Realtime, configura as políticas de segurança (RLS) e cria o bucket de armazenamento <code className="text-emerald-700 font-semibold bg-emerald-50 px-1 py-0.5 rounded">comprovantes</code>.
                      </span>
                    </p>
                  </div>

                  {/* Passo 3 */}
                  <div className="p-3.5 bg-white border border-slate-200 rounded-xl shadow-2xs">
                    <div className="font-bold text-emerald-700 mb-1 flex items-center gap-1.5">
                      <span className="w-4 h-4 rounded-full bg-emerald-100 border border-emerald-300 text-emerald-800 flex items-center justify-center text-[10px]">3</span>
                      Configurar Supabase Auth (E-mail e Senha)
                    </div>
                    <p className="text-slate-600 text-[11.5px] leading-relaxed">
                      No menu lateral do Supabase, acesse <strong>Authentication &gt; Providers &gt; Email</strong>:
                      <br />
                      • Garanta que o provedor <strong>Email</strong> está habilitado (Enabled).
                      <br />
                      • <strong>Recomendado para testes imediatos:</strong> Desmarque a opção <em>"Confirm email"</em> para que os usuários possam criar conta e logar imediatamente sem precisar clicar em links de confirmação de e-mail.
                      <br />
                      • Você também pode criar um usuário manualmente em <strong>Authentication &gt; Users &gt; Add User</strong>.
                    </p>
                  </div>

                  {/* Passo 4 */}
                  <div className="p-3.5 bg-white border border-slate-200 rounded-xl shadow-2xs">
                    <div className="font-bold text-emerald-700 mb-1 flex items-center gap-1.5">
                      <span className="w-4 h-4 rounded-full bg-emerald-100 border border-emerald-300 text-emerald-800 flex items-center justify-center text-[10px]">4</span>
                      Testar Conexão e Cadastrar Leads
                    </div>
                    <p className="text-slate-600 text-[11.5px] leading-relaxed">
                      Volte na aba <em>Credenciais do Projeto</em> e clique em <strong>Testar Conexão</strong>.
                      <br />
                      Se a Auth API, Tabela leads e Bucket comprovantes estiverem verdes, está tudo pronto!
                      Faça login com seu e-mail e senha e comece a cadastrar leads e anexar propostas.
                    </p>
                  </div>
                </div>
              </div>
            </div>
          )}

          {activeTab === 'demo' && (
            <div className="space-y-4">
              <div className="p-4 bg-slate-50 border border-slate-200 rounded-xl space-y-2">
                <h3 className="text-xs font-bold text-slate-900 flex items-center gap-2">
                  <Sparkles className="w-4 h-4 text-emerald-600" />
                  Popular com Leads de Demonstração
                </h3>
                <p className="text-xs text-slate-600">
                  Insere 6 leads comerciais realistas com históricos de conversas no WhatsApp, propostas em PDF, prints e valores em diferentes estágios do funil (Prospecção até Ganha/Perdida).
                </p>

                <div className="pt-2 flex items-center gap-3">
                  <button
                    type="button"
                    disabled={isSeeding}
                    onClick={handleSeedLeads}
                    className="flex items-center gap-2 px-4 py-2 text-xs font-semibold text-white bg-emerald-600 hover:bg-emerald-500 rounded-xl transition-colors cursor-pointer disabled:opacity-50 shadow-xs"
                  >
                    {isSeeding ? (
                      <>
                        <Loader2 className="w-3.5 h-3.5 animate-spin" />
                        <span>Carregando leads...</span>
                      </>
                    ) : (
                      <>
                        <Sparkles className="w-3.5 h-3.5" />
                        <span>Carregar Dados de Exemplo</span>
                      </>
                    )}
                  </button>

                  {seedSuccess && (
                    <span className="text-xs text-emerald-700 font-semibold flex items-center gap-1">
                      <CheckCircle2 className="w-3.5 h-3.5 text-emerald-600" />
                      Leads inseridos com sucesso!
                    </span>
                  )}
                </div>
              </div>

              <div className="p-4 bg-slate-50 border border-slate-200 rounded-xl space-y-2">
                <h3 className="text-xs font-bold text-slate-900">
                  Modo de Demonstração Rápida
                </h3>
                <p className="text-xs text-slate-600">
                  Permite explorar e apresentar todas as telas do sistema sem requisições ao Supabase.
                </p>
                <div className="pt-1">
                  {isDemoMode ? (
                    <button
                      type="button"
                      onClick={exitDemoMode}
                      className="px-3.5 py-1.5 text-xs font-semibold text-amber-800 bg-amber-100 hover:bg-amber-200 border border-amber-300 rounded-xl"
                    >
                      Desativar Modo Demonstração
                    </button>
                  ) : (
                    <button
                      type="button"
                      onClick={() => enterDemoMode('super_user')}
                      className="px-3.5 py-1.5 text-xs font-semibold text-slate-700 bg-white hover:bg-slate-100 border border-slate-200 rounded-xl shadow-2xs"
                    >
                      Ativar Modo Demonstração
                    </button>
                  )}
                </div>
              </div>
            </div>
          )}
        </div>

        {/* Footer */}
        <div className="px-6 py-3.5 border-t border-slate-100 flex items-center justify-end bg-slate-50 shrink-0">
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
