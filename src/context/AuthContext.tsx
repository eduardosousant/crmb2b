import React, { createContext, useContext, useEffect, useState, useTransition, useCallback } from 'react';
import { User, Session } from '@supabase/supabase-js';
import { getSupabase, getResolvedSupabaseConfig, formatSupabaseErrorMessage } from '../lib/supabase';
import { UserRole, UserProfile, UserFormData, Company, CompanyFormData } from '../types';

interface AuthContextType {
  user: User | null;
  session: Session | null;
  userProfile: UserProfile | null;
  currentRole: UserRole;
  isSuperUser: boolean;
  canEditLeads: boolean;
  canDeleteLeads: boolean;
  canDeclineLeads: boolean;
  canViewAllSalesReps: boolean;
  canCreateLeads: boolean;
  isLoading: boolean;
  isConfigured: boolean;
  error: string | null;
  allUsers: UserProfile[];
  isLoadingUsers: boolean;
  companies: Company[];
  isLoadingCompanies: boolean;
  companiesTableMissing: boolean;
  signIn: (email: string, password: string) => Promise<{ error: { message: string } | null }>;
  signUp: (email: string, password: string) => Promise<{ error: { message: string } | null; requiresEmailConfirmation?: boolean }>;
  signOut: () => Promise<void>;
  resetPasswordForEmail: (email: string) => Promise<{ error: { message: string } | null }>;
  updateUserPassword: (newPassword: string) => Promise<{ error: { message: string } | null }>;
  isPasswordRecovery: boolean;
  setIsPasswordRecovery: (value: boolean) => void;
  reloadConfig: () => void;
  updateUserRole: (userId: string, newRole: UserRole) => Promise<{ success: boolean; error?: string }>;
  updateUserProfile: (userId: string, data: Partial<UserProfile>) => Promise<{ success: boolean; error?: string }>;
  createUserProfile: (data: UserFormData) => Promise<{ success: boolean; error?: string; user?: UserProfile }>;
  deleteUserProfile: (userId: string) => Promise<{ success: boolean; error?: string }>;
  fetchCompanies: () => Promise<void>;
  createCompany: (data: CompanyFormData) => Promise<{ success: boolean; error?: string; company?: Company }>;
  updateCompany: (companyId: string, data: Partial<CompanyFormData>) => Promise<{ success: boolean; error?: string }>;
  deleteCompany: (companyId: string) => Promise<{ success: boolean; error?: string }>;
  refreshUserProfile: () => Promise<void>;
  fetchAllUsers: () => Promise<void>;
  // Demo mode
  isDemoMode: boolean;
  enterDemoMode: (asRole?: UserRole) => void;
  exitDemoMode: () => void;
  setDemoRole: (role: UserRole) => void;
}

const LOCAL_DEMO_USERS_KEY = 'crm_demo_users_list';
const LOCAL_COMPANIES_KEY = 'crm_empresas_local_list';

const INITIAL_DEMO_COMPANIES: Company[] = [
  {
    id: 'demo-company-alpha',
    nome: 'Grupo Comercial Alpha',
    razao_social: 'Grupo Comercial Alpha Serviços Ltda',
    cnpj: '12.345.678/0001-90',
    segmento: 'Perfuração & Consultoria Hídrica',
    cidade_uf: 'Cuiabá / MT',
    telefone: '(65) 3025-1000',
    email_contato: 'contato@grupoalpha.com.br',
    ativo: true,
    created_at: new Date(Date.now() - 3600000 * 24 * 30).toISOString(),
  },
  {
    id: 'demo-company-beta',
    nome: 'Beta Soluções de TI',
    razao_social: 'Beta Soluções Tecnológicas S.A.',
    cnpj: '98.765.432/0001-10',
    segmento: 'Tecnologia & Cloud B2B',
    cidade_uf: 'Florianópolis / SC',
    telefone: '(48) 3200-4400',
    email_contato: 'comercial@betati.com.br',
    ativo: true,
    created_at: new Date(Date.now() - 3600000 * 24 * 15).toISOString(),
  },
];

function isMissingTableError(err: { code?: string; message?: string } | null | undefined): boolean {
  if (!err) return false;
  const msg = (err.message || '').toLowerCase();
  return (
    err.code === '42P01' ||
    err.code === 'PGRST205' ||
    msg.includes('does not exist') ||
    msg.includes('could not find the table') ||
    msg.includes('schema cache')
  );
}

const INITIAL_DEMO_USERS: UserProfile[] = [
  {
    id: 'demo-super-user-uuid',
    email: 'admin.comercial@empresa.com.br',
    nome: 'Carlos Mendes',
    role: 'super_user',
    cargo: 'Diretor Comercial & Admin',
    departamento: 'Diretoria Comercial',
    empresa_nome: 'Grupo Comercial Alpha',
    telefone: '(11) 98765-4321',
    ativo: true,
    observacoes: 'Super Usuário com privilégio exclusivo para editar dados, empresas e permissões da equipe.',
    created_at: new Date(Date.now() - 3600000 * 24 * 30).toISOString(),
  },
  {
    id: 'demo-gestor-uuid',
    email: 'marina.gestao@empresa.com.br',
    nome: 'Marina Rios',
    role: 'gestor',
    cargo: 'Gestora Comercial',
    departamento: 'Comercial',
    empresa_nome: 'Grupo Comercial Alpha',
    telefone: '(11) 97654-3210',
    ativo: true,
    observacoes: 'Supervisão direta das propostas em negociação. Pode verificar o funil geral da empresa ou de cada vendedor.',
    created_at: new Date(Date.now() - 3600000 * 24 * 20).toISOString(),
  },
  {
    id: 'demo-vendedor-uuid',
    email: 'lucas.silva@empresa.com.br',
    nome: 'Lucas Silva',
    role: 'vendedor',
    cargo: 'Closer Comercial / SDR',
    departamento: 'Prospecção',
    empresa_nome: 'Grupo Comercial Alpha',
    telefone: '(11) 96543-2109',
    ativo: true,
    observacoes: 'Responsável pela sua carteira individual de clientes.',
    created_at: new Date(Date.now() - 3600000 * 24 * 10).toISOString(),
  },
  {
    id: 'demo-vendedor2-uuid',
    email: 'beatriz.santos@empresa.com.br',
    nome: 'Beatriz Santos',
    role: 'vendedor',
    cargo: 'Executiva de Contas B2B',
    departamento: 'Vendas Corporativas',
    empresa_nome: 'Grupo Comercial Alpha',
    telefone: '(11) 95544-3322',
    ativo: true,
    observacoes: 'Responsável pela carteira industrial e de infraestrutura.',
    created_at: new Date(Date.now() - 3600000 * 24 * 8).toISOString(),
  },
  {
    id: 'demo-vendedor-empresa2-uuid',
    email: 'marcos.oliveira@betati.com.br',
    nome: 'Marcos Oliveira',
    role: 'vendedor',
    cargo: 'Consultor de Negócios Cloud',
    departamento: 'Vendas',
    empresa_nome: 'Beta Soluções de TI',
    telefone: '(48) 99881-2233',
    ativo: true,
    observacoes: 'Vendedor da empresa Beta Soluções de TI (multi-empresa).',
    created_at: new Date(Date.now() - 3600000 * 24 * 6).toISOString(),
  },
  {
    id: 'demo-leitor-uuid',
    email: 'diretoria.auditoria@empresa.com.br',
    nome: 'Juliana Castro',
    role: 'leitor',
    cargo: 'Auditoria & Compliance',
    departamento: 'Controladoria',
    empresa_nome: 'Grupo Comercial Alpha',
    telefone: '(11) 95432-1098',
    ativo: true,
    observacoes: 'Acesso apenas para auditoria e prestação de contas (somente leitura).',
    created_at: new Date(Date.now() - 3600000 * 24 * 5).toISOString(),
  },
];

const AuthContext = createContext<AuthContextType | undefined>(undefined);

export const AuthProvider: React.FC<{ children: React.ReactNode }> = ({ children }) => {
  const [user, setUser] = useState<User | null>(null);
  const [session, setSession] = useState<Session | null>(null);
  const [userProfile, setUserProfile] = useState<UserProfile | null>(null);
  const [allUsers, setAllUsers] = useState<UserProfile[]>([]);
  const [isLoadingUsers, setIsLoadingUsers] = useState<boolean>(false);
  const [companies, setCompanies] = useState<Company[]>([]);
  const [isLoadingCompanies, setIsLoadingCompanies] = useState<boolean>(false);
  const [companiesTableMissing, setCompaniesTableMissing] = useState<boolean>(false);
  const [isLoading, setIsLoading] = useState<boolean>(true);
  const [error, setError] = useState<string | null>(null);
  const [isConfigured, setIsConfigured] = useState<boolean>(false);
  const [isDemoMode, setIsDemoMode] = useState<boolean>(() => {
    return localStorage.getItem('crm_demo_mode_active') === 'true';
  });
  const [isPasswordRecovery, setIsPasswordRecovery] = useState<boolean>(() => {
    if (typeof window !== 'undefined') {
      return (
        window.location.hash.includes('type=recovery') ||
        window.location.search.includes('type=recovery')
      );
    }
    return false;
  });
  const [, startTransition] = useTransition();

  // Load demo users from cache or default
  const getDemoUsers = useCallback((): UserProfile[] => {
    try {
      const saved = localStorage.getItem(LOCAL_DEMO_USERS_KEY);
      if (saved) return JSON.parse(saved);
    } catch {
      // fallback
    }
    localStorage.setItem(LOCAL_DEMO_USERS_KEY, JSON.stringify(INITIAL_DEMO_USERS));
    return INITIAL_DEMO_USERS;
  }, []);

  const saveDemoUsers = (users: UserProfile[]) => {
    try {
      localStorage.setItem(LOCAL_DEMO_USERS_KEY, JSON.stringify(users));
      setAllUsers(users);
    } catch (err) {
      console.warn('Erro ao salvar demo users:', err);
    }
  };

  // Load local companies fallback (merged with any company names already assigned on user profiles)
  const getLocalCompanies = useCallback((seedUsers?: UserProfile[]): Company[] => {
    let stored: Company[] = [];
    try {
      const raw = localStorage.getItem(LOCAL_COMPANIES_KEY);
      if (raw) stored = JSON.parse(raw);
    } catch {
      stored = [];
    }

    if (stored.length === 0 && isDemoMode) {
      stored = [...INITIAL_DEMO_COMPANIES];
    }

    const existingNames = new Set(stored.map((c) => c.nome.trim().toLowerCase()));
    const sourceUsers = seedUsers || allUsers;
    let mutated = false;

    for (const u of sourceUsers) {
      const name = u.empresa_nome?.trim();
      if (name && !existingNames.has(name.toLowerCase())) {
        existingNames.add(name.toLowerCase());
        stored.push({
          id: `local-emp-${Date.now()}-${Math.random().toString(36).slice(2, 6)}`,
          nome: name,
          ativo: true,
          created_at: u.created_at || new Date().toISOString(),
        });
        mutated = true;
      }
    }

    if (stored.length === 0) {
      stored.push({
        id: 'local-emp-default',
        nome: 'Grupo Comercial Alpha',
        ativo: true,
        created_at: new Date().toISOString(),
      });
      mutated = true;
    }

    if (mutated) {
      try {
        localStorage.setItem(LOCAL_COMPANIES_KEY, JSON.stringify(stored));
      } catch {
        // ignore storage quota errors
      }
    }

    return stored.sort((a, b) => a.nome.localeCompare(b.nome, 'pt-BR'));
  }, [isDemoMode, allUsers]);

  const saveLocalCompanies = (nextList: Company[]) => {
    const sorted = [...nextList].sort((a, b) => a.nome.localeCompare(b.nome, 'pt-BR'));
    try {
      localStorage.setItem(LOCAL_COMPANIES_KEY, JSON.stringify(sorted));
    } catch (err) {
      console.warn('Erro ao salvar empresas locais:', err);
    }
    setCompanies(sorted);
  };

  // Fetch registered companies (Supabase public.empresas with seamless local fallback)
  const fetchCompanies = useCallback(async (seedUsers?: UserProfile[]) => {
    if (isDemoMode) {
      setCompaniesTableMissing(false);
      setCompanies(getLocalCompanies(seedUsers));
      return;
    }

    const supabase = getSupabase();
    if (!supabase) {
      setCompanies(getLocalCompanies(seedUsers));
      return;
    }

    setIsLoadingCompanies(true);
    try {
      const { data, error: fetchErr } = await supabase
        .from('empresas')
        .select('*')
        .order('nome', { ascending: true });

      if (fetchErr) {
        if (isMissingTableError(fetchErr)) {
          setCompaniesTableMissing(true);
        }
        setCompanies(getLocalCompanies(seedUsers));
      } else if (data) {
        setCompaniesTableMissing(false);
        setCompanies(data as Company[]);
      }
    } catch {
      setCompanies(getLocalCompanies(seedUsers));
    } finally {
      setIsLoadingCompanies(false);
    }
  }, [isDemoMode, getLocalCompanies]);

  // Fetch all users list (for Super User view)
  const fetchAllUsers = useCallback(async () => {
    if (isDemoMode) {
      const demo = getDemoUsers();
      setAllUsers(demo);
      fetchCompanies(demo);
      return;
    }

    const supabase = getSupabase();
    if (!supabase) return;

    setIsLoadingUsers(true);
    try {
      const { data, error: fetchErr } = await supabase
        .from('user_profiles')
        .select('*')
        .order('created_at', { ascending: true });

      if (fetchErr) {
        console.warn('Erro ao buscar lista de usuários:', fetchErr.message);
      } else if (data) {
        const list = data as UserProfile[];
        setAllUsers(list);
        fetchCompanies(list);
      }
    } catch (err) {
      console.error('Falha ao buscar usuários do Supabase:', err);
    } finally {
      setIsLoadingUsers(false);
    }
  }, [isDemoMode, getDemoUsers, fetchCompanies]);

  // Fetch single user profile
  const fetchProfileForUser = useCallback(async (activeUser: User): Promise<UserProfile | null> => {
    if (isDemoMode) {
      const demoUsers = getDemoUsers();
      const found = demoUsers.find((u) => u.id === activeUser.id) || demoUsers[0];
      return found;
    }

    const supabase = getSupabase();
    if (!supabase) return null;

    try {
      const { data, error: profileErr } = await supabase
        .from('user_profiles')
        .select('*')
        .eq('id', activeUser.id)
        .maybeSingle();

      if (profileErr) {
        console.warn('Erro ao consultar user_profiles:', profileErr.message);
      }

      if (data) {
        return data as UserProfile;
      }

      // If profile record does not exist yet (e.g. table just created), try to auto-provision
      const defaultRole: UserRole = 'super_user'; // fallback to super_user for early setups
      const newProfile: UserProfile = {
        id: activeUser.id,
        email: activeUser.email || '',
        nome: (activeUser.user_metadata?.name as string) || activeUser.email?.split('@')[0] || 'Usuário',
        role: defaultRole,
      };

      const { data: inserted, error: insertErr } = await supabase
        .from('user_profiles')
        .upsert(newProfile)
        .select()
        .single();

      if (insertErr) {
        console.warn('Erro ao inicializar perfil:', insertErr.message);
        return newProfile;
      }

      return inserted as UserProfile;
    } catch (err) {
      console.warn('Exceção ao obter perfil:', err);
      return {
        id: activeUser.id,
        email: activeUser.email || '',
        role: 'super_user',
      };
    }
  }, [isDemoMode, getDemoUsers]);

  const refreshUserProfile = useCallback(async () => {
    if (!user) return;
    const profile = await fetchProfileForUser(user);
    if (profile) {
      setUserProfile(profile);
    }
    await fetchAllUsers();
  }, [user, fetchProfileForUser, fetchAllUsers]);

  const checkAndInitAuth = async () => {
    setIsLoading(true);
    setError(null);

    const config = getResolvedSupabaseConfig();
    const hasConfig = Boolean(config.url && config.anonKey);
    setIsConfigured(hasConfig);

    if (!hasConfig) {
      if (isDemoMode) {
        const demoUsers = getDemoUsers();
        const activeDemo = demoUsers[0];
        const fakeUser = {
          id: activeDemo.id,
          email: activeDemo.email,
          user_metadata: { name: activeDemo.nome },
          app_metadata: {},
          aud: 'authenticated',
          created_at: activeDemo.created_at || new Date().toISOString(),
        } as unknown as User;

        setUser(fakeUser);
        setUserProfile(activeDemo);
        setAllUsers(demoUsers);
      } else {
        setUser(null);
        setSession(null);
        setUserProfile(null);
      }
      setIsLoading(false);
      return;
    }

    const supabase = getSupabase();
    if (!supabase) {
      setIsLoading(false);
      return;
    }

    try {
      const { data, error: sessionErr } = await supabase.auth.getSession();
      if (sessionErr) {
        console.warn('Erro ao obter sessão Supabase:', sessionErr.message);
      }
      setSession(data.session);
      const currentUser = data.session?.user ?? null;
      setUser(currentUser);

      if (currentUser) {
        const profile = await fetchProfileForUser(currentUser);
        setUserProfile(profile);
        fetchAllUsers();
      }

      // Listen to auth changes
      const { data: authListener } = supabase.auth.onAuthStateChange(async (event, newSession) => {
        if (event === 'PASSWORD_RECOVERY') {
          setIsPasswordRecovery(true);
        }
        startTransition(() => {
          setSession(newSession);
          setUser(newSession?.user ?? null);
          if (newSession?.user) {
            setIsDemoMode(false);
            localStorage.removeItem('crm_demo_mode_active');
          }
        });

        if (newSession?.user) {
          const profile = await fetchProfileForUser(newSession.user);
          setUserProfile(profile);
          fetchAllUsers();
        } else {
          setUserProfile(null);
        }
      });

      setIsLoading(false);

      return () => {
        authListener.subscription.unsubscribe();
      };
    } catch (err: unknown) {
      console.error('Falha ao conectar autenticação Supabase:', err);
      setIsLoading(false);
    }
  };

  useEffect(() => {
    checkAndInitAuth();
  }, []);

  const signIn = async (email: string, password: string) => {
    setError(null);
    const supabase = getSupabase();
    if (!supabase) {
      const err = { message: 'Configuração do Supabase ausente. Insira sua URL e Anon Key nas configurações.' };
      setError(err.message);
      return { error: err };
    }

    try {
      const { data, error: signInError } = await supabase.auth.signInWithPassword({
        email,
        password,
      });

      if (signInError) {
        const formatted = formatSupabaseErrorMessage(signInError);
        setError(formatted);
        return { error: { message: formatted } };
      }

      setSession(data.session);
      setUser(data.user);
      setIsDemoMode(false);
      localStorage.removeItem('crm_demo_mode_active');

      if (data.user) {
        const profile = await fetchProfileForUser(data.user);
        setUserProfile(profile);
        fetchAllUsers();
      }

      return { error: null };
    } catch (err: unknown) {
      const msg = formatSupabaseErrorMessage(err);
      setError(msg);
      return { error: { message: msg } };
    }
  };

  const signUp = async (email: string, password: string) => {
    setError(null);
    const supabase = getSupabase();
    if (!supabase) {
      const err = { message: 'Configuração do Supabase ausente.' };
      return { error: err };
    }

    try {
      const { data, error: signUpError } = await supabase.auth.signUp({
        email,
        password,
      });

      if (signUpError) {
        const formatted = formatSupabaseErrorMessage(signUpError);
        setError(formatted);
        return { error: { message: formatted } };
      }

      if (data.session) {
        setSession(data.session);
        setUser(data.user);
        if (data.user) {
          const profile = await fetchProfileForUser(data.user);
          setUserProfile(profile);
          fetchAllUsers();
        }
      }

      return {
        error: null,
        requiresEmailConfirmation: !data.session && !!data.user,
      };
    } catch (err: unknown) {
      const msg = formatSupabaseErrorMessage(err);
      return { error: { message: msg } };
    }
  };

  const signOut = async () => {
    setError(null);
    const supabase = getSupabase();
    if (supabase) {
      try {
        await supabase.auth.signOut();
      } catch (err) {
        console.warn('Erro ao encerrar sessão Supabase:', err);
      }
    }
    setSession(null);
    setUser(null);
    setUserProfile(null);
    setIsDemoMode(false);
    localStorage.removeItem('crm_demo_mode_active');
  };

  const resetPasswordForEmail = async (email: string) => {
    setError(null);
    const supabase = getSupabase();
    if (!supabase) {
      const err = { message: 'Configuração do Supabase ausente.' };
      return { error: err };
    }

    try {
      const redirectUrl = typeof window !== 'undefined' ? window.location.origin : undefined;
      const { error: resetErr } = await supabase.auth.resetPasswordForEmail(email.trim(), {
        redirectTo: redirectUrl,
      });

      if (resetErr) {
        const formatted = formatSupabaseErrorMessage(resetErr);
        setError(formatted);
        return { error: { message: formatted } };
      }

      return { error: null };
    } catch (err: unknown) {
      const msg = formatSupabaseErrorMessage(err);
      setError(msg);
      return { error: { message: msg } };
    }
  };

  const updateUserPassword = async (newPassword: string) => {
    setError(null);
    const supabase = getSupabase();
    if (!supabase) {
      const err = { message: 'Configuração do Supabase ausente.' };
      return { error: err };
    }

    try {
      const { error: updateErr } = await supabase.auth.updateUser({
        password: newPassword,
      });

      if (updateErr) {
        const formatted = formatSupabaseErrorMessage(updateErr);
        setError(formatted);
        return { error: { message: formatted } };
      }

      setIsPasswordRecovery(false);
      if (typeof window !== 'undefined' && window.location.hash) {
        window.history.replaceState(null, '', window.location.pathname);
      }

      return { error: null };
    } catch (err: unknown) {
      const msg = formatSupabaseErrorMessage(err);
      setError(msg);
      return { error: { message: msg } };
    }
  };

  const reloadConfig = () => {
    checkAndInitAuth();
  };

  // Alteração de Role por um Super Usuário
  const updateUserRole = async (
    targetUserId: string,
    newRole: UserRole
  ): Promise<{ success: boolean; error?: string }> => {
    // 1. Verificação se quem está alterando é Super Usuário
    const isSuper = userProfile?.role === 'super_user' || isDemoMode;
    if (!isSuper) {
      return {
        success: false,
        error: 'Apenas Super Usuários podem alterar o tipo de outros usuários.',
      };
    }

    // Modo demonstração
    if (isDemoMode) {
      const currentList = getDemoUsers();
      const updated = currentList.map((u) =>
        u.id === targetUserId ? { ...u, role: newRole, updated_at: new Date().toISOString() } : u
      );
      saveDemoUsers(updated);

      if (user?.id === targetUserId) {
        setUserProfile((prev) => (prev ? { ...prev, role: newRole } : null));
      }
      return { success: true };
    }

    const supabase = getSupabase();
    if (!supabase) {
      return { success: false, error: 'Supabase não inicializado.' };
    }

    try {
      const { error: updateErr } = await supabase
        .from('user_profiles')
        .update({ role: newRole, updated_at: new Date().toISOString() })
        .eq('id', targetUserId);

      if (updateErr) {
        return { success: false, error: updateErr.message };
      }

      // Atualiza lista local
      setAllUsers((prev) =>
        prev.map((u) => (u.id === targetUserId ? { ...u, role: newRole } : u))
      );

      // Se alterou a si mesmo, atualiza perfil ativo
      if (user?.id === targetUserId) {
        setUserProfile((prev) => (prev ? { ...prev, role: newRole } : null));
      }

      return { success: true };
    } catch (err: unknown) {
      const msg = err instanceof Error ? err.message : 'Falha ao atualizar papel do usuário.';
      return { success: false, error: msg };
    }
  };

  // Atualização Completa de Perfil por um Super Usuário
  const updateUserProfile = async (
    targetUserId: string,
    data: Partial<UserProfile>
  ): Promise<{ success: boolean; error?: string }> => {
    const isSuper = userProfile?.role === 'super_user' || isDemoMode;
    if (!isSuper) {
      return {
        success: false,
        error: 'Apenas Super Usuários possuem permissão para editar os dados da equipe.',
      };
    }

    if (isDemoMode) {
      const currentList = getDemoUsers();
      const updated = currentList.map((u) => {
        if (u.id === targetUserId) {
          return {
            ...u,
            ...data,
            updated_at: new Date().toISOString(),
          };
        }
        return u;
      });
      saveDemoUsers(updated);

      if (user?.id === targetUserId) {
        setUserProfile((prev) => (prev ? { ...prev, ...data } : null));
      }
      return { success: true };
    }

    const supabase = getSupabase();
    if (!supabase) {
      return { success: false, error: 'Supabase não inicializado.' };
    }

    try {
      const payload: Record<string, unknown> = {
        updated_at: new Date().toISOString(),
      };
      if (data.role !== undefined) payload.role = data.role;
      if (data.nome !== undefined) payload.nome = data.nome;
      if (data.email !== undefined) payload.email = data.email;
      if (data.telefone !== undefined) payload.telefone = data.telefone;
      if (data.cargo !== undefined) payload.cargo = data.cargo;
      if (data.departamento !== undefined) payload.departamento = data.departamento;
      if (data.empresa_nome !== undefined) payload.empresa_nome = data.empresa_nome;
      if (data.ativo !== undefined) payload.ativo = data.ativo;
      if (data.observacoes !== undefined) payload.observacoes = data.observacoes;

      const { error: updateErr } = await supabase
        .from('user_profiles')
        .update(payload)
        .eq('id', targetUserId);

      if (updateErr) {
        return { success: false, error: updateErr.message };
      }

      setAllUsers((prev) =>
        prev.map((u) => (u.id === targetUserId ? { ...u, ...data } : u))
      );

      if (user?.id === targetUserId) {
        setUserProfile((prev) => (prev ? { ...prev, ...data } : null));
      }

      return { success: true };
    } catch (err: unknown) {
      const msg = err instanceof Error ? err.message : 'Falha ao atualizar perfil do usuário.';
      return { success: false, error: msg };
    }
  };

  // Criação / Cadastro de Novo Usuário pela Administração
  const createUserProfile = async (
    formData: UserFormData
  ): Promise<{ success: boolean; error?: string; user?: UserProfile }> => {
    const isSuper = userProfile?.role === 'super_user' || isDemoMode;
    if (!isSuper) {
      return {
        success: false,
        error: 'Apenas Super Usuários podem cadastrar novos membros na equipe.',
      };
    }

    const newId = `user-${Date.now()}-${Math.random().toString(36).substring(2, 7)}`;
    const newProfile: UserProfile = {
      id: newId,
      email: formData.email.trim().toLowerCase(),
      nome: formData.nome.trim(),
      role: formData.role,
      telefone: formData.telefone?.trim() || undefined,
      cargo: formData.cargo?.trim() || undefined,
      departamento: formData.departamento?.trim() || undefined,
      empresa_nome: formData.empresa_nome?.trim() || userProfile?.empresa_nome || 'Grupo Comercial Alpha',
      ativo: formData.ativo,
      observacoes: formData.observacoes?.trim() || undefined,
      created_at: new Date().toISOString(),
      updated_at: new Date().toISOString(),
    };

    if (isDemoMode) {
      const currentList = getDemoUsers();
      // Checar e-mail duplicado
      if (currentList.some((u) => u.email.toLowerCase() === newProfile.email.toLowerCase())) {
        return { success: false, error: 'Já existe um usuário cadastrado com este e-mail.' };
      }
      const updated = [newProfile, ...currentList];
      saveDemoUsers(updated);
      return { success: true, user: newProfile };
    }

    const supabase = getSupabase();
    if (!supabase) {
      return { success: false, error: 'Supabase não inicializado.' };
    }

    try {
      const { data, error: insertErr } = await supabase
        .from('user_profiles')
        .insert([
          {
            id: newId,
            email: newProfile.email,
            nome: newProfile.nome,
            role: newProfile.role,
            telefone: newProfile.telefone || null,
            cargo: newProfile.cargo || null,
            departamento: newProfile.departamento || null,
            empresa_nome: newProfile.empresa_nome || 'Grupo Comercial Alpha',
            ativo: newProfile.ativo,
            observacoes: newProfile.observacoes || null,
          },
        ])
        .select()
        .single();

      if (insertErr) {
        return { success: false, error: insertErr.message };
      }

      const createdUser = (data as UserProfile) || newProfile;
      setAllUsers((prev) => [createdUser, ...prev]);
      return { success: true, user: createdUser };
    } catch (err: unknown) {
      const msg = err instanceof Error ? err.message : 'Falha ao cadastrar usuário no banco.';
      return { success: false, error: msg };
    }
  };

  // Exclusão / Remoção de Usuário
  const deleteUserProfile = async (
    targetUserId: string
  ): Promise<{ success: boolean; error?: string }> => {
    const isSuper = userProfile?.role === 'super_user' || isDemoMode;
    if (!isSuper) {
      return {
        success: false,
        error: 'Apenas Super Usuários podem remover usuários da equipe.',
      };
    }

    if (user?.id === targetUserId) {
      return {
        success: false,
        error: 'Você não pode excluir o seu próprio perfil de usuário ativo.',
      };
    }

    if (isDemoMode) {
      const currentList = getDemoUsers();
      const updated = currentList.filter((u) => u.id !== targetUserId);
      saveDemoUsers(updated);
      return { success: true };
    }

    const supabase = getSupabase();
    if (!supabase) {
      return { success: false, error: 'Supabase não inicializado.' };
    }

    try {
      const { error: delErr } = await supabase
        .from('user_profiles')
        .delete()
        .eq('id', targetUserId);

      if (delErr) {
        return { success: false, error: delErr.message };
      }

      setAllUsers((prev) => prev.filter((u) => u.id !== targetUserId));
      return { success: true };
    } catch (err: unknown) {
      const msg = err instanceof Error ? err.message : 'Falha ao remover usuário.';
      return { success: false, error: msg };
    }
  };

  // Cadastro de Nova Empresa (Exclusivo Super Usuário)
  const createCompany = async (
    formData: CompanyFormData
  ): Promise<{ success: boolean; error?: string; company?: Company }> => {
    const isSuper = userProfile?.role === 'super_user' || isDemoMode;
    if (!isSuper) {
      return {
        success: false,
        error: 'Apenas Super Usuários podem cadastrar novas empresas.',
      };
    }

    const cleanName = formData.nome.trim();
    if (!cleanName) {
      return { success: false, error: 'Informe o nome da empresa.' };
    }

    if (companies.some((c) => c.nome.trim().toLowerCase() === cleanName.toLowerCase())) {
      return { success: false, error: 'Já existe uma empresa cadastrada com este nome.' };
    }

    const now = new Date().toISOString();
    const localObj: Company = {
      id: typeof crypto !== 'undefined' && crypto.randomUUID ? crypto.randomUUID() : `emp-${Date.now()}`,
      nome: cleanName,
      razao_social: formData.razao_social?.trim() || undefined,
      cnpj: formData.cnpj?.trim() || undefined,
      segmento: formData.segmento?.trim() || undefined,
      cidade_uf: formData.cidade_uf?.trim() || undefined,
      telefone: formData.telefone?.trim() || undefined,
      email_contato: formData.email_contato?.trim().toLowerCase() || undefined,
      ativo: formData.ativo !== false,
      observacoes: formData.observacoes?.trim() || undefined,
      created_at: now,
      updated_at: now,
    };

    if (isDemoMode || companiesTableMissing) {
      saveLocalCompanies([...companies, localObj]);
      return { success: true, company: localObj };
    }

    const supabase = getSupabase();
    if (!supabase) {
      saveLocalCompanies([...companies, localObj]);
      return { success: true, company: localObj };
    }

    try {
      const { data, error: insertErr } = await supabase
        .from('empresas')
        .insert([
          {
            nome: localObj.nome,
            razao_social: localObj.razao_social || null,
            cnpj: localObj.cnpj || null,
            segmento: localObj.segmento || null,
            cidade_uf: localObj.cidade_uf || null,
            telefone: localObj.telefone || null,
            email_contato: localObj.email_contato || null,
            ativo: localObj.ativo,
            observacoes: localObj.observacoes || null,
          },
        ])
        .select()
        .single();

      if (insertErr) {
        if (isMissingTableError(insertErr)) {
          setCompaniesTableMissing(true);
          saveLocalCompanies([...companies, localObj]);
          return { success: true, company: localObj };
        }
        return { success: false, error: insertErr.message };
      }

      const created = (data as Company) || localObj;
      setCompanies((prev) =>
        [...prev, created].sort((a, b) => a.nome.localeCompare(b.nome, 'pt-BR'))
      );
      return { success: true, company: created };
    } catch (err: unknown) {
      const msg = err instanceof Error ? err.message : 'Falha ao cadastrar empresa.';
      return { success: false, error: msg };
    }
  };

  // Edição de Empresa (propaga renomeação para user_profiles se o nome mudar)
  const updateCompany = async (
    companyId: string,
    data: Partial<CompanyFormData>
  ): Promise<{ success: boolean; error?: string }> => {
    const isSuper = userProfile?.role === 'super_user' || isDemoMode;
    if (!isSuper) {
      return { success: false, error: 'Apenas Super Usuários podem editar empresas.' };
    }

    const existing = companies.find((c) => c.id === companyId);
    if (!existing) {
      return { success: false, error: 'Empresa não encontrada.' };
    }

    const nextName = (data.nome ?? existing.nome).trim();
    if (!nextName) {
      return { success: false, error: 'O nome da empresa não pode ficar vazio.' };
    }

    if (
      companies.some(
        (c) => c.id !== companyId && c.nome.trim().toLowerCase() === nextName.toLowerCase()
      )
    ) {
      return { success: false, error: 'Já existe outra empresa com este nome.' };
    }

    const renamed = existing.nome.trim() !== nextName;
    const now = new Date().toISOString();

    const applyLocalUpdate = () => {
      const nextList = companies.map((c) =>
        c.id === companyId ? { ...c, ...data, nome: nextName, updated_at: now } : c
      );
      saveLocalCompanies(nextList);

      if (renamed) {
        if (isDemoMode) {
          const updatedUsers = getDemoUsers().map((u) =>
            u.empresa_nome === existing.nome ? { ...u, empresa_nome: nextName } : u
          );
          saveDemoUsers(updatedUsers);
        } else {
          setAllUsers((prev) =>
            prev.map((u) =>
              u.empresa_nome === existing.nome ? { ...u, empresa_nome: nextName } : u
            )
          );
        }
        if (userProfile?.empresa_nome === existing.nome) {
          setUserProfile((prev) => (prev ? { ...prev, empresa_nome: nextName } : null));
        }
      }
    };

    if (isDemoMode || companiesTableMissing) {
      applyLocalUpdate();
      return { success: true };
    }

    const supabase = getSupabase();
    if (!supabase) {
      applyLocalUpdate();
      return { success: true };
    }

    try {
      const { error: updateErr } = await supabase
        .from('empresas')
        .update({
          nome: nextName,
          razao_social: data.razao_social ?? null,
          cnpj: data.cnpj ?? null,
          segmento: data.segmento ?? null,
          cidade_uf: data.cidade_uf ?? null,
          telefone: data.telefone ?? null,
          email_contato: data.email_contato ?? null,
          ativo: data.ativo ?? existing.ativo ?? true,
          observacoes: data.observacoes ?? null,
          updated_at: now,
        })
        .eq('id', companyId);

      if (updateErr) {
        if (isMissingTableError(updateErr)) {
          setCompaniesTableMissing(true);
          applyLocalUpdate();
          return { success: true };
        }
        return { success: false, error: updateErr.message };
      }

      if (renamed) {
        await supabase
          .from('user_profiles')
          .update({ empresa_nome: nextName, updated_at: now })
          .eq('empresa_nome', existing.nome);
        await supabase
          .from('leads')
          .update({ empresa_nome: nextName, updated_at: now })
          .eq('empresa_nome', existing.nome);
      }

      applyLocalUpdate();
      return { success: true };
    } catch (err: unknown) {
      const msg = err instanceof Error ? err.message : 'Falha ao atualizar empresa.';
      return { success: false, error: msg };
    }
  };

  // Exclusão de Empresa
  const deleteCompany = async (
    companyId: string
  ): Promise<{ success: boolean; error?: string }> => {
    const isSuper = userProfile?.role === 'super_user' || isDemoMode;
    if (!isSuper) {
      return { success: false, error: 'Apenas Super Usuários podem remover empresas.' };
    }

    const existing = companies.find((c) => c.id === companyId);
    if (!existing) {
      return { success: false, error: 'Empresa não encontrada.' };
    }

    const linkedUsers = allUsers.filter(
      (u) => (u.empresa_nome || '').trim().toLowerCase() === existing.nome.trim().toLowerCase()
    );
    if (linkedUsers.length > 0) {
      return {
        success: false,
        error: `Não é possível excluir "${existing.nome}" enquanto houver ${linkedUsers.length} usuário(s) vinculado(s). Reatribua-os primeiro ou desative a empresa.`,
      };
    }

    if (isDemoMode || companiesTableMissing) {
      saveLocalCompanies(companies.filter((c) => c.id !== companyId));
      return { success: true };
    }

    const supabase = getSupabase();
    if (!supabase) {
      saveLocalCompanies(companies.filter((c) => c.id !== companyId));
      return { success: true };
    }

    try {
      const { error: delErr } = await supabase.from('empresas').delete().eq('id', companyId);
      if (delErr) {
        if (isMissingTableError(delErr)) {
          setCompaniesTableMissing(true);
          saveLocalCompanies(companies.filter((c) => c.id !== companyId));
          return { success: true };
        }
        return { success: false, error: delErr.message };
      }

      setCompanies((prev) => prev.filter((c) => c.id !== companyId));
      return { success: true };
    } catch (err: unknown) {
      const msg = err instanceof Error ? err.message : 'Falha ao remover empresa.';
      return { success: false, error: msg };
    }
  };

  // Funções de Modo Demonstração
  const enterDemoMode = (asRole: UserRole = 'super_user') => {
    setIsDemoMode(true);
    localStorage.setItem('crm_demo_mode_active', 'true');
    const demoUsers = getDemoUsers();
    const target = demoUsers.find((u) => u.role === asRole) || demoUsers[0];

    setUser({
      id: target.id,
      email: target.email,
      user_metadata: { name: target.nome },
      app_metadata: {},
      aud: 'authenticated',
      created_at: target.created_at || new Date().toISOString(),
    } as unknown as User);

    setUserProfile(target);
    setAllUsers(demoUsers);
  };

  const exitDemoMode = () => {
    setIsDemoMode(false);
    localStorage.removeItem('crm_demo_mode_active');
    setUser(null);
    setSession(null);
    setUserProfile(null);
  };

  const setDemoRole = (role: UserRole) => {
    if (!isDemoMode) return;
    const demoUsers = getDemoUsers();
    let target = demoUsers.find((u) => u.role === role);
    if (!target) {
      target = {
        id: `demo-${role}-uuid`,
        email: `${role}@empresa.com.br`,
        nome: `Usuário ${role.toUpperCase()}`,
        role,
      };
    }

    setUser({
      id: target.id,
      email: target.email,
      user_metadata: { name: target.nome },
      app_metadata: {},
      aud: 'authenticated',
      created_at: target.created_at || new Date().toISOString(),
    } as unknown as User);

    setUserProfile(target);
  };

  // Permissões calculadas com isolamento por perfil e papéis
  const currentRole: UserRole = userProfile?.role || 'vendedor';
  const isSuperUser = currentRole === 'super_user';
  // Exclusão definitiva permitida EXCLUSIVAMENTE para Super Usuário (Gestor e Vendedor NÃO podem excluir)
  const canDeleteLeads = isSuperUser;
  // Gestor, Super Usuário e Vendedor podem declinar leads com justificativa
  const canDeclineLeads = currentRole !== 'leitor';
  // Gestor e Super Usuário podem inspecionar toda a equipe e filtrar pelo funil de qualquer vendedor
  const canViewAllSalesReps = isSuperUser || currentRole === 'gestor';
  // Edição permitida para Super Usuário, Gestor e Vendedor
  const canEditLeads = currentRole !== 'leitor';
  // Criação permitida para Super Usuário, Gestor e Vendedor
  const canCreateLeads = currentRole !== 'leitor';

  return (
    <AuthContext.Provider
      value={{
        user,
        session,
        userProfile,
        currentRole,
        isSuperUser,
        canEditLeads,
        canDeleteLeads,
        canDeclineLeads,
        canViewAllSalesReps,
        canCreateLeads,
        isLoading,
        isConfigured,
        error,
        allUsers,
        isLoadingUsers,
        companies,
        isLoadingCompanies,
        companiesTableMissing,
        signIn,
        signUp,
        signOut,
        resetPasswordForEmail,
        updateUserPassword,
        isPasswordRecovery,
        setIsPasswordRecovery,
        reloadConfig,
        updateUserRole,
        updateUserProfile,
        createUserProfile,
        deleteUserProfile,
        fetchCompanies,
        createCompany,
        updateCompany,
        deleteCompany,
        refreshUserProfile,
        fetchAllUsers,
        isDemoMode,
        enterDemoMode,
        exitDemoMode,
        setDemoRole,
      }}
    >
      {children}
    </AuthContext.Provider>
  );
};

export function useAuth() {
  const context = useContext(AuthContext);
  if (!context) {
    throw new Error('useAuth deve ser utilizado dentro de AuthProvider');
  }
  return context;
}
