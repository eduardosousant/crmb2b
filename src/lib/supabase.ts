import { createClient, SupabaseClient } from '@supabase/supabase-js';
import { Lead, SupabaseConfig } from '../types';

// Storage keys
const STORAGE_URL_KEY = 'crm_supabase_url';
const STORAGE_ANON_KEY = 'crm_supabase_anon_key';
const LOCAL_LEADS_BACKUP_KEY = 'crm_leads_local_cache';

export const DEFAULT_SQL_SETUP = `-- ==============================================================================
-- SCRIPT DE CONFIGURAÇÃO COMPLETA: CRM B2B NO SUPABASE COM ROLES / PERMISSÕES
-- Execute este script no SQL Editor do seu projeto Supabase (painel esquerdo > SQL Editor)
-- ==============================================================================

-- 1. CRIAÇÃO DA TABELA DE LEADS
CREATE TABLE IF NOT EXISTS public.leads (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  nome_empresa TEXT NOT NULL,
  contato_nome TEXT NOT NULL,
  telefone TEXT,
  email TEXT,
  estagio TEXT NOT NULL DEFAULT 'Prospecção',
  valor_proposta NUMERIC DEFAULT 0,
  historico_conversa TEXT,
  proposta_pdf_url TEXT,
  print_conversa_url TEXT,
  empresa_nome TEXT DEFAULT 'Grupo Comercial Alpha',
  vendedor_id TEXT,
  vendedor_nome TEXT,
  motivo_declinio TEXT,
  created_at TIMESTAMP WITH TIME ZONE DEFAULT timezone('utc'::text, now()) NOT NULL,
  updated_at TIMESTAMP WITH TIME ZONE DEFAULT timezone('utc'::text, now()) NOT NULL
);

-- Garantir adição de novas colunas em bancos de dados já criados anteriormente
ALTER TABLE public.leads ADD COLUMN IF NOT EXISTS empresa_nome TEXT DEFAULT 'Grupo Comercial Alpha';
ALTER TABLE public.leads ADD COLUMN IF NOT EXISTS vendedor_id TEXT;
ALTER TABLE public.leads ADD COLUMN IF NOT EXISTS vendedor_nome TEXT;
ALTER TABLE public.leads ADD COLUMN IF NOT EXISTS motivo_declinio TEXT;

-- 2. HABILITAR ROW LEVEL SECURITY (RLS) NA TABELA LEADS
ALTER TABLE public.leads ENABLE ROW LEVEL SECURITY;

-- 3. POLÍTICAS DE ACESSO À TABELA LEADS (Idempotente)
DROP POLICY IF EXISTS "Permitir acesso completo a usuários autenticados" ON public.leads;
CREATE POLICY "Permitir acesso completo a usuários autenticados"
ON public.leads
FOR ALL
TO authenticated
USING (true)
WITH CHECK (true);

-- Permissão para teste / anon (opcional, para visualização de demonstração)
DROP POLICY IF EXISTS "Permitir leitura pública dos leads" ON public.leads;
CREATE POLICY "Permitir leitura pública dos leads"
ON public.leads
FOR SELECT
TO anon
USING (true);

-- 4. TABELA DE PERFIS DE USUÁRIOS E ROLES (Tipos de Usuários)
-- Roles: 'super_user', 'gestor', 'vendedor', 'leitor'
CREATE TABLE IF NOT EXISTS public.user_profiles (
  id UUID PRIMARY KEY REFERENCES auth.users(id) ON DELETE CASCADE,
  email TEXT NOT NULL,
  nome TEXT,
  role TEXT NOT NULL DEFAULT 'vendedor' CHECK (role IN ('super_user', 'gestor', 'vendedor', 'leitor')),
  telefone TEXT,
  cargo TEXT,
  departamento TEXT,
  ativo BOOLEAN DEFAULT TRUE,
  observacoes TEXT,
  empresa_nome TEXT DEFAULT 'Grupo Comercial Alpha',
  created_at TIMESTAMP WITH TIME ZONE DEFAULT timezone('utc'::text, now()) NOT NULL,
  updated_at TIMESTAMP WITH TIME ZONE DEFAULT timezone('utc'::text, now()) NOT NULL
);

-- Garantir adição de colunas em bancos já criados
ALTER TABLE public.user_profiles ADD COLUMN IF NOT EXISTS telefone TEXT;
ALTER TABLE public.user_profiles ADD COLUMN IF NOT EXISTS cargo TEXT;
ALTER TABLE public.user_profiles ADD COLUMN IF NOT EXISTS departamento TEXT;
ALTER TABLE public.user_profiles ADD COLUMN IF NOT EXISTS ativo BOOLEAN DEFAULT TRUE;
ALTER TABLE public.user_profiles ADD COLUMN IF NOT EXISTS observacoes TEXT;
ALTER TABLE public.user_profiles ADD COLUMN IF NOT EXISTS empresa_nome TEXT DEFAULT 'Grupo Comercial Alpha';

-- HABILITAR RLS NA TABELA DE PERFIS
ALTER TABLE public.user_profiles ENABLE ROW LEVEL SECURITY;

-- Políticas de acesso na tabela user_profiles
DROP POLICY IF EXISTS "Usuários autenticados podem ler perfis" ON public.user_profiles;
CREATE POLICY "Usuários autenticados podem ler perfis"
ON public.user_profiles
FOR SELECT
TO authenticated
USING (true);

DROP POLICY IF EXISTS "Usuários podem atualizar ou inserir seu próprio perfil" ON public.user_profiles;
CREATE POLICY "Usuários podem atualizar ou inserir seu próprio perfil"
ON public.user_profiles
FOR ALL
TO authenticated
USING (auth.uid() = id OR EXISTS (
  SELECT 1 FROM public.user_profiles WHERE id = auth.uid() AND role = 'super_user'
))
WITH CHECK (auth.uid() = id OR EXISTS (
  SELECT 1 FROM public.user_profiles WHERE id = auth.uid() AND role = 'super_user'
));

-- O primeiro usuário cadastrado automaticamente se torna 'super_user' se não houver nenhum
CREATE OR REPLACE FUNCTION public.handle_new_user()
RETURNS TRIGGER AS $$
DECLARE
  users_count INT;
  initial_role TEXT;
BEGIN
  SELECT count(*) INTO users_count FROM public.user_profiles;
  -- Se for o primeiro usuário da base, concede automaticamente 'super_user'
  IF users_count = 0 THEN
    initial_role := 'super_user';
  ELSE
    initial_role := 'vendedor';
  END IF;

  INSERT INTO public.user_profiles (id, email, nome, role)
  VALUES (
    NEW.id,
    NEW.email,
    COALESCE(NEW.raw_user_meta_data->>'name', split_part(NEW.email, '@', 1)),
    initial_role
  )
  ON CONFLICT (id) DO UPDATE SET
    email = EXCLUDED.email;
  RETURN NEW;
END;
$$ LANGUAGE plpgsql SECURITY DEFINER;

-- Trigger para criar perfil assim que um usuário é registrado no Supabase Auth
DROP TRIGGER IF EXISTS on_auth_user_created ON auth.users;
CREATE TRIGGER on_auth_user_created
  AFTER INSERT ON auth.users
  FOR EACH ROW EXECUTE PROCEDURE public.handle_new_user();

-- Backfill para usuários que já foram criados antes desta tabela
INSERT INTO public.user_profiles (id, email, nome, role)
SELECT 
  id, 
  email, 
  COALESCE(raw_user_meta_data->>'name', split_part(email, '@', 1)),
  CASE WHEN ROW_NUMBER() OVER (ORDER BY created_at ASC) = 1 THEN 'super_user' ELSE 'vendedor' END
FROM auth.users
ON CONFLICT (id) DO NOTHING;

-- 4.5 TABELA DE EMPRESAS (Isolamento Multi-Empresa gerenciado pelo Super Usuário)
CREATE TABLE IF NOT EXISTS public.empresas (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  nome TEXT NOT NULL UNIQUE,
  razao_social TEXT,
  cnpj TEXT,
  segmento TEXT,
  cidade_uf TEXT,
  telefone TEXT,
  email_contato TEXT,
  ativo BOOLEAN DEFAULT TRUE,
  observacoes TEXT,
  created_at TIMESTAMP WITH TIME ZONE DEFAULT timezone('utc'::text, now()) NOT NULL,
  updated_at TIMESTAMP WITH TIME ZONE DEFAULT timezone('utc'::text, now()) NOT NULL
);

ALTER TABLE public.empresas ENABLE ROW LEVEL SECURITY;

DROP POLICY IF EXISTS "Super Usuários gerenciam empresas" ON public.empresas;
CREATE POLICY "Super Usuários gerenciam empresas"
ON public.empresas
FOR ALL
TO authenticated
USING (EXISTS (
  SELECT 1 FROM public.user_profiles WHERE id = auth.uid() AND role = 'super_user'
))
WITH CHECK (EXISTS (
  SELECT 1 FROM public.user_profiles WHERE id = auth.uid() AND role = 'super_user'
));

-- 4.6 TABELA DE TAREFAS COMERCIAIS / AGENDA DE FOLLOW-UPS
CREATE TABLE IF NOT EXISTS public.tarefas_comerciais (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  lead_id TEXT,
  lead_nome TEXT,
  titulo TEXT NOT NULL,
  tipo TEXT NOT NULL DEFAULT 'ligacao',
  data_vencimento TIMESTAMP WITH TIME ZONE NOT NULL,
  prioridade TEXT NOT NULL DEFAULT 'media',
  status TEXT NOT NULL DEFAULT 'pendente',
  notas TEXT,
  empresa_nome TEXT DEFAULT 'Grupo Comercial Alpha',
  responsavel_id TEXT,
  responsavel_nome TEXT,
  created_at TIMESTAMP WITH TIME ZONE DEFAULT timezone('utc'::text, now()) NOT NULL,
  completed_at TIMESTAMP WITH TIME ZONE
);

ALTER TABLE public.tarefas_comerciais ENABLE ROW LEVEL SECURITY;

DROP POLICY IF EXISTS "Acesso autenticado em tarefas comerciais" ON public.tarefas_comerciais;
CREATE POLICY "Acesso autenticado em tarefas comerciais"
ON public.tarefas_comerciais
FOR ALL
TO authenticated
USING (true)
WITH CHECK (true);

-- 4.7 TABELA DE PROPOSTAS COMERCIAIS (PDF & WHATSAPP)
CREATE TABLE IF NOT EXISTS public.propostas_comerciais (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  numero TEXT NOT NULL,
  lead_id TEXT,
  lead_nome TEXT NOT NULL,
  contato_nome TEXT,
  contato_telefone TEXT,
  contato_email TEXT,
  processo_snirh TEXT,
  municipio_uf TEXT,
  vazao_info TEXT,
  titulo TEXT NOT NULL,
  itens JSONB NOT NULL DEFAULT '[]'::jsonb,
  desconto_percentual NUMERIC DEFAULT 0,
  valor_total NUMERIC DEFAULT 0,
  validade_dias INT DEFAULT 15,
  prazo_execucao TEXT,
  condicoes_pagamento TEXT,
  observacoes_tecnicas TEXT,
  status TEXT NOT NULL DEFAULT 'rascunho',
  empresa_nome TEXT DEFAULT 'Grupo Comercial Alpha',
  vendedor_id TEXT,
  vendedor_nome TEXT,
  created_at TIMESTAMP WITH TIME ZONE DEFAULT timezone('utc'::text, now()) NOT NULL,
  updated_at TIMESTAMP WITH TIME ZONE DEFAULT timezone('utc'::text, now()) NOT NULL
);

ALTER TABLE public.propostas_comerciais ENABLE ROW LEVEL SECURITY;

DROP POLICY IF EXISTS "Acesso autenticado em propostas comerciais" ON public.propostas_comerciais;
CREATE POLICY "Acesso autenticado em propostas comerciais"
ON public.propostas_comerciais
FOR ALL
TO authenticated
USING (true)
WITH CHECK (true);

-- 5. HABILITAR SINCRONIZAÇÃO EM TEMPO REAL (REALTIME)
DO $$
BEGIN
  IF NOT EXISTS (
    SELECT 1 FROM pg_publication_tables 
    WHERE pubname = 'supabase_realtime' AND tablename = 'leads'
  ) THEN
    ALTER PUBLICATION supabase_realtime ADD TABLE public.leads;
  END IF;

  IF NOT EXISTS (
    SELECT 1 FROM pg_publication_tables 
    WHERE pubname = 'supabase_realtime' AND tablename = 'user_profiles'
  ) THEN
    ALTER PUBLICATION supabase_realtime ADD TABLE public.user_profiles;
  END IF;

  IF NOT EXISTS (
    SELECT 1 FROM pg_publication_tables 
    WHERE pubname = 'supabase_realtime' AND tablename = 'empresas'
  ) THEN
    ALTER PUBLICATION supabase_realtime ADD TABLE public.empresas;
  END IF;

  IF NOT EXISTS (
    SELECT 1 FROM pg_publication_tables 
    WHERE pubname = 'supabase_realtime' AND tablename = 'tarefas_comerciais'
  ) THEN
    ALTER PUBLICATION supabase_realtime ADD TABLE public.tarefas_comerciais;
  END IF;

  IF NOT EXISTS (
    SELECT 1 FROM pg_publication_tables 
    WHERE pubname = 'supabase_realtime' AND tablename = 'propostas_comerciais'
  ) THEN
    ALTER PUBLICATION supabase_realtime ADD TABLE public.propostas_comerciais;
  END IF;
EXCEPTION WHEN OTHERS THEN
  NULL;
END $$;

-- 6. BUCKET DE ARMAZENAMENTO PARA COMPROVANTES (PDFs e Prints)
INSERT INTO storage.buckets (id, name, public)
VALUES ('comprovantes', 'comprovantes', true)
ON CONFLICT (id) DO UPDATE SET public = true;

-- 7. POLÍTICAS DO STORAGE (Visualização pública e Upload de comprovantes)
DROP POLICY IF EXISTS "Leitura pública de comprovantes" ON storage.objects;
CREATE POLICY "Leitura pública de comprovantes"
ON storage.objects FOR SELECT
USING (bucket_id = 'comprovantes');

DROP POLICY IF EXISTS "Upload por autenticados no bucket comprovantes" ON storage.objects;
CREATE POLICY "Upload por autenticados no bucket comprovantes"
ON storage.objects FOR INSERT
TO authenticated
WITH CHECK (bucket_id = 'comprovantes');

DROP POLICY IF EXISTS "Upload livre para comprovantes" ON storage.objects;
CREATE POLICY "Upload livre para comprovantes"
ON storage.objects FOR INSERT
TO anon
WITH CHECK (bucket_id = 'comprovantes');

DROP POLICY IF EXISTS "Atualização e exclusão de comprovantes" ON storage.objects;
CREATE POLICY "Atualização e exclusão de comprovantes"
ON storage.objects FOR UPDATE
TO authenticated
USING (bucket_id = 'comprovantes');
`;

export function getResolvedSupabaseConfig(): SupabaseConfig {
  if (typeof window === 'undefined') {
    return { url: '', anonKey: '' };
  }

  // 1. Check localStorage first (user customized via settings modal)
  const localUrl = localStorage.getItem(STORAGE_URL_KEY);
  const localKey = localStorage.getItem(STORAGE_ANON_KEY);
  
  // Sanitize: Se o usuário salvou anteriormente 'https://supabase.co' (sem o subdomínio do projeto), limpar
  if (localUrl) {
    const trimmed = localUrl.trim().toLowerCase();
    if (trimmed === 'https://supabase.co' || trimmed === 'https://supabase.com' || trimmed === 'http://supabase.co') {
      localStorage.removeItem(STORAGE_URL_KEY);
      localStorage.removeItem(STORAGE_ANON_KEY);
    } else if (localKey) {
      return { url: localUrl.trim(), anonKey: localKey.trim() };
    }
  }

  // 2. Check process.env / Vite import.meta.env
  const metaEnv = (import.meta as unknown as { env?: Record<string, string> }).env || {};
  const procEnv = (typeof process !== 'undefined' && process.env) ? process.env : {};

  const envUrl =
    metaEnv.NEXT_PUBLIC_SUPABASE_URL ||
    procEnv.NEXT_PUBLIC_SUPABASE_URL ||
    metaEnv.VITE_SUPABASE_URL ||
    procEnv.VITE_SUPABASE_URL ||
    '';

  const envKey =
    metaEnv.NEXT_PUBLIC_SUPABASE_ANON_KEY ||
    procEnv.NEXT_PUBLIC_SUPABASE_ANON_KEY ||
    metaEnv.VITE_SUPABASE_ANON_KEY ||
    procEnv.VITE_SUPABASE_ANON_KEY ||
    '';

  return {
    url: (envUrl as string).trim(),
    anonKey: (envKey as string).trim(),
  };
}

/**
 * Traduz e formata erros comuns do Supabase para mensagens claras e amigáveis em português
 */
export function formatSupabaseErrorMessage(err: unknown): string {
  if (!err) return 'Erro desconhecido';
  const rawMsg =
    typeof err === 'string'
      ? err
      : err instanceof Error
      ? err.message
      : (err as { message?: string })?.message || String(err);

  const lower = rawMsg.toLowerCase();

  if (lower.includes('failed to fetch')) {
    return 'Falha de conexão com o Supabase (Failed to fetch). Verifique se a URL do projeto está no formato https://[id-do-projeto].supabase.co e se a chave de API é válida.';
  }

  if (lower.includes('invalid api key')) {
    return 'Chave de API inválida (Invalid API key). No Supabase, copie a chave "anon / public" em Project Settings > API. Ela geralmente é um token JWT longo começando com "eyJhbGciOi...".';
  }

  if (lower.includes('invalid login credentials')) {
    return 'E-mail ou senha incorretos. Se ainda não possui usuário cadastrado neste projeto Supabase, clique na aba "Criar" acima para criar sua conta.';
  }

  if (lower.includes('email not confirmed')) {
    return 'E-mail ainda não confirmado. No Supabase, vá em Authentication > Providers > Email e desmarque a opção "Confirm email", ou acerte o link enviado por e-mail.';
  }

  if (lower.includes('user already registered')) {
    return 'Este e-mail já está cadastrado. Clique na aba "Entrar" e digite sua senha.';
  }

  return rawMsg;
}

let cachedClient: SupabaseClient | null = null;
let lastUsedUrl = '';
let lastUsedKey = '';

export function getSupabase(): SupabaseClient | null {
  const config = getResolvedSupabaseConfig();

  if (!config.url || !config.anonKey) {
    return null;
  }

  if (cachedClient && lastUsedUrl === config.url && lastUsedKey === config.anonKey) {
    return cachedClient;
  }

  try {
    cachedClient = createClient(config.url, config.anonKey, {
      auth: {
        persistSession: true,
        autoRefreshToken: true,
        detectSessionInUrl: true,
      },
    });
    lastUsedUrl = config.url;
    lastUsedKey = config.anonKey;
    return cachedClient;
  } catch (err) {
    console.error('Falha ao inicializar o cliente Supabase:', err);
    return null;
  }
}

export function saveSupabaseConfig(url: string, anonKey: string): boolean {
  try {
    localStorage.setItem(STORAGE_URL_KEY, url.trim());
    localStorage.setItem(STORAGE_ANON_KEY, anonKey.trim());
    cachedClient = null;
    return true;
  } catch (err) {
    console.error('Erro ao salvar credenciais do Supabase:', err);
    return false;
  }
}

export function clearSupabaseConfig(): void {
  localStorage.removeItem(STORAGE_URL_KEY);
  localStorage.removeItem(STORAGE_ANON_KEY);
  cachedClient = null;
}

/**
 * Upload de arquivo diretamente para o bucket 'comprovantes' no Supabase Storage.
 * Retorna a URL pública do arquivo.
 */
export async function uploadToComprovantesBucket(
  file: File,
  folder: 'propostas' | 'prints' = 'propostas'
): Promise<string> {
  const supabase = getSupabase();
  if (!supabase) {
    throw new Error('Supabase não configurado. Insira a URL e a Anon Key nas configurações.');
  }

  // Gera nome único com timestamp e extensão limpa
  const fileExt = file.name.split('.').pop()?.toLowerCase() || 'dat';
  const cleanBaseName = file.name
    .replace(/\.[^/.]+$/, '')
    .normalize('NFD')
    .replace(/[\u0300-\u036f]/g, '')
    .replace(/[^a-zA-Z0-9_-]/g, '_')
    .toLowerCase();
  
  const fileName = `${folder}/${Date.now()}_${cleanBaseName}.${fileExt}`;

  // Tenta upload
  const { error: uploadError } = await supabase.storage
    .from('comprovantes')
    .upload(fileName, file, {
      cacheControl: '3600',
      upsert: true,
    });

  if (uploadError) {
    // Se o bucket não existir, gera mensagem detalhada
    if (uploadError.message?.toLowerCase().includes('not found') || (uploadError as { statusCode?: string }).statusCode === '404') {
      throw new Error(
        `Bucket 'comprovantes' não encontrado no Supabase. Crie o bucket 'comprovantes' com acesso público nas configurações do Storage.`
      );
    }
    throw new Error(`Erro ao enviar arquivo para o Storage: ${uploadError.message}`);
  }

  // Obter URL pública
  const { data: publicUrlData } = supabase.storage
    .from('comprovantes')
    .getPublicUrl(fileName);

  if (!publicUrlData?.publicUrl) {
    throw new Error('Não foi possível obter a URL pública do comprovante enviado.');
  }

  return publicUrlData.publicUrl;
}

// Exemplos iniciais realistas para demonstração e visualização imediata
export const SAMPLE_INITIAL_LEADS: Lead[] = [
  {
    id: '11111111-2222-3333-4444-555555555551',
    nome_empresa: 'Logística TransBrasil S.A.',
    contato_nome: 'Roberto Silveira (Diretor de Operações)',
    telefone: '+55 11 98452-1100',
    email: 'roberto.silveira@transbrasil.com.br',
    estagio: 'Negociação',
    valor_proposta: 48500,
    historico_conversa: `[18/10/2026 10:15] Lucas Silva: Bom dia Roberto! Conforme conversamos na reunião técnica, preparei a proposta de integração de telemetria e roteirização inteligente para a frota de 45 caminhões.
[18/10/2026 11:32] Roberto Silveira: Bom dia! Dei uma olhada rápida na lâmina técnica. O escopo cobre os 3 centros de distribuição de Campinas e Curitiba?
[18/10/2026 11:40] Lucas Silva: Sim! Inclui o SLA 24/7 com suporte dedicado e o módulo de previsão de paradas.
[18/10/2026 14:05] Roberto Silveira: Perfeito. Apresentei para o CFO hoje às 14h. Ficou aprovado tecnicamente, aguardando retorno do financeiro para assinatura.`,
    proposta_pdf_url: 'https://www.w3.org/WAI/ER/tests/xhtml/testfiles/resources/pdf/dummy.pdf',
    print_conversa_url: '',
    empresa_nome: 'Grupo Comercial Alpha',
    vendedor_id: 'demo-vendedor-uuid',
    vendedor_nome: 'Lucas Silva',
    created_at: new Date(Date.now() - 3600000 * 24 * 10).toISOString(),
    updated_at: new Date(Date.now() - 3600000 * 24 * 9).toISOString(), // 9 dias sem ação (Crítico)
  },
  {
    id: '11111111-2222-3333-4444-555555555552',
    nome_empresa: 'Nexus Saúde & Diagnósticos',
    contato_nome: 'Dra. Mariana Vasconcelos',
    telefone: '+55 21 97120-4499',
    email: 'mariana.vasconcelos@nexussaude.med.br',
    estagio: 'Proposta Enviada',
    valor_proposta: 72000,
    historico_conversa: `[22/10/2026 09:00] Lucas Silva: Olá Dra. Mariana, como foi o congresso? Segue a proposta detalhada do sistema em nuvem com conformidade HIPAA/LGPD para as 6 unidades.
[22/10/2026 16:45] Dra. Mariana: Recebido! Estou revisando com a equipe de TI e o departamento jurídico. Retorno em breve com eventuais apontamentos.`,
    proposta_pdf_url: 'https://www.w3.org/WAI/ER/tests/xhtml/testfiles/resources/pdf/dummy.pdf',
    print_conversa_url: '',
    empresa_nome: 'Grupo Comercial Alpha',
    vendedor_id: 'demo-vendedor-uuid',
    vendedor_nome: 'Lucas Silva',
    created_at: new Date(Date.now() - 3600000 * 24 * 6).toISOString(),
    updated_at: new Date(Date.now() - 3600000 * 24 * 5).toISOString(), // 5 dias sem ação (Atenção)
  },
  {
    id: '11111111-2222-3333-4444-555555555553',
    nome_empresa: 'Indústria Metalúrgica Alvorada',
    contato_nome: 'Carlos Eduardo Ramos (Gerente de Compras)',
    telefone: '+55 41 99876-5544',
    email: 'carlos.ramos@metalurgicaalvorada.ind.br',
    estagio: 'Ganha',
    valor_proposta: 125000,
    historico_conversa: `[05/10/2026 15:20] Carlos Ramos: Prezado, minuta contratual conferida e aprovada pela diretoria.
[05/10/2026 16:00] Beatriz Santos: Excelente notícia Carlos! Enviando o link do DocuSign para assinaturas das testemunhas e início do cronograma de implantação.
[06/10/2026 10:12] Carlos Ramos: Assinado! Primeiro lote faturado para 30 dias. Obrigado pelo suporte e agilidade na customização.`,
    proposta_pdf_url: 'https://www.w3.org/WAI/ER/tests/xhtml/testfiles/resources/pdf/dummy.pdf',
    print_conversa_url: '',
    empresa_nome: 'Grupo Comercial Alpha',
    vendedor_id: 'demo-vendedor2-uuid',
    vendedor_nome: 'Beatriz Santos',
    created_at: new Date(Date.now() - 3600000 * 24 * 12).toISOString(),
    updated_at: new Date(Date.now() - 3600000 * 24 * 10).toISOString(),
  },
  {
    id: '11111111-2222-3333-4444-555555555554',
    nome_empresa: 'Vanguard Engenharia e Infraestrutura',
    contato_nome: 'Eng. Fernando Diniz',
    telefone: '+55 31 98833-2211',
    email: 'fernando.diniz@vanguardengenharia.com',
    estagio: 'Primeiro Contato',
    valor_proposta: 38000,
    historico_conversa: `[23/10/2026 14:10] Beatriz Santos: Boa tarde Fernando! Conectamos via LinkedIn após o painel da Feira de Construção Civil.
[23/10/2026 14:35] Fernando Diniz: Opa, tudo bem? Sim, lembro da apresentação de vocês sobre controle de insumos em tempo real nos canteiros de obra.
[23/10/2026 14:50] Beatriz Santos: Temos casos de clientes que reduziram perda de materiais em 18%. Gostaria de marcar uma demonstração de 20 minutos?`,
    proposta_pdf_url: '',
    print_conversa_url: '',
    empresa_nome: 'Grupo Comercial Alpha',
    vendedor_id: 'demo-vendedor2-uuid',
    vendedor_nome: 'Beatriz Santos',
    created_at: new Date(Date.now() - 3600000 * 24 * 4).toISOString(),
    updated_at: new Date(Date.now() - 3600000 * 24 * 4).toISOString(), // 4 dias sem ação (Atenção)
  },
  {
    id: '11111111-2222-3333-4444-555555555555',
    nome_empresa: 'Solaris Energia Renovável',
    contato_nome: 'Patrícia Prado (Head Comercial)',
    telefone: '+55 19 99761-0022',
    email: 'patricia@solarisrenovavel.com.br',
    estagio: 'Prospecção',
    valor_proposta: 54000,
    historico_conversa: `[27/10/2026 09:20] Lead captado via formulário do site e enriquecido via prospecção ativa.
Empresa em expansão com 15 novas usinas fotovoltaicas no interior de SP.
Necessidade identificada: CRM e automação de pré-qualificação de integradores solares. Primeiro e-mail de sondagem enviado.`,
    proposta_pdf_url: '',
    print_conversa_url: '',
    empresa_nome: 'Grupo Comercial Alpha',
    vendedor_id: 'demo-vendedor-uuid',
    vendedor_nome: 'Lucas Silva',
    created_at: new Date(Date.now() - 3600000 * 12).toISOString(),
    updated_at: new Date(Date.now() - 3600000 * 6).toISOString(), // Atualizado hoje (Normal)
  },
  {
    id: '11111111-2222-3333-4444-555555555556',
    nome_empresa: 'BioAlimentos Brasil',
    contato_nome: 'Marcos Vinicius',
    telefone: '+55 81 99123-9988',
    email: 'marcos.vinicius@bioalimentos.com.br',
    estagio: 'Perdida',
    valor_proposta: 29000,
    motivo_declinio: 'Orçamento congelado para o exercício fiscal atual; retorno previsto para 2027.',
    historico_conversa: `[02/10/2026 11:00] Proposta enviada para licenciamento anual.
[08/10/2026 17:30] Marcos Vinicius: Olá, decidimos postergar a contratação para o Q1 de 2027 devido ao congelamento de capex do grupo matriz. Mantemos contato no próximo ano.
[09/10/2026 09:15] Marina Rios (Gestor Comercial): Lead declinado por restrição orçamentária do cliente. Agendado follow-up institucional para Janeiro/2027.`,
    proposta_pdf_url: '',
    print_conversa_url: '',
    empresa_nome: 'Grupo Comercial Alpha',
    vendedor_id: 'demo-vendedor-uuid',
    vendedor_nome: 'Lucas Silva',
    created_at: new Date(Date.now() - 3600000 * 24 * 14).toISOString(),
    updated_at: new Date(Date.now() - 3600000 * 24 * 14).toISOString(),
  },
  {
    id: '11111111-2222-3333-4444-555555555557',
    nome_empresa: 'Quantum Cloud Telecom',
    contato_nome: 'Renata Lins (CTO)',
    telefone: '+55 48 99182-3344',
    email: 'renata.lins@quantumtelecom.com',
    estagio: 'Negociação',
    valor_proposta: 89000,
    historico_conversa: `[19/10/2026 14:00] Marcos Oliveira: Reunião de alinhamento com a diretoria técnica da Quantum Cloud realizada.
Apresentação da solução de infraestrutura de conectividade redundante para data centers. Proposta em análise final pelo comitê.`,
    proposta_pdf_url: 'https://www.w3.org/WAI/ER/tests/xhtml/testfiles/resources/pdf/dummy.pdf',
    print_conversa_url: '',
    empresa_nome: 'Beta Soluções de TI',
    vendedor_id: 'demo-vendedor-empresa2-uuid',
    vendedor_nome: 'Marcos Oliveira',
    created_at: new Date(Date.now() - 3600000 * 24 * 9).toISOString(),
    updated_at: new Date(Date.now() - 3600000 * 24 * 8).toISOString(), // 8 dias sem ação (Crítico)
  },
  {
    id: '11111111-2222-3333-4444-555555555558',
    nome_empresa: 'Apex Log Inteligência Aduaneira',
    contato_nome: 'Bruno Fagundes',
    telefone: '+55 47 98822-4411',
    email: 'bruno@apexlog.com.br',
    estagio: 'Proposta Enviada',
    valor_proposta: 42000,
    historico_conversa: `[21/10/2026 11:20] Proposta de software de despacho alfandegário e rastreamento de contêineres enviada. Aguardando validação de requisitos fiscais.`,
    proposta_pdf_url: '',
    print_conversa_url: '',
    empresa_nome: 'Beta Soluções de TI',
    vendedor_id: 'demo-vendedor-empresa2-uuid',
    vendedor_nome: 'Marcos Oliveira',
    created_at: new Date(Date.now() - 3600000 * 24 * 6).toISOString(),
    updated_at: new Date(Date.now() - 3600000 * 24 * 6).toISOString(), // 6 dias sem ação (Atenção)
  },
];

export function getLocalLeadsCache(): Lead[] {
  try {
    const raw = localStorage.getItem(LOCAL_LEADS_BACKUP_KEY);
    if (!raw) {
      localStorage.setItem(LOCAL_LEADS_BACKUP_KEY, JSON.stringify(SAMPLE_INITIAL_LEADS));
      return SAMPLE_INITIAL_LEADS;
    }
    return JSON.parse(raw);
  } catch {
    return SAMPLE_INITIAL_LEADS;
  }
}

export function saveLocalLeadsCache(leads: Lead[]): void {
  try {
    localStorage.setItem(LOCAL_LEADS_BACKUP_KEY, JSON.stringify(leads));
  } catch (err) {
    console.error('Falha ao gravar cache local:', err);
  }
}
