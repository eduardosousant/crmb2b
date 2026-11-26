import React, { useState, useEffect } from 'react';
import { useAuth } from '../context/AuthContext';
import {
  Building2,
  Lock,
  Mail,
  Loader2,
  AlertCircle,
  ArrowRight,
  ArrowLeft,
  CheckCircle2,
  Eye,
  EyeOff,
  KeyRound,
  Copy,
  Check,
  Terminal,
  ChevronDown,
  ChevronUp,
} from 'lucide-react';

interface LoginScreenProps {
  onOpenSettingsModal?: () => void;
}

type AuthMode = 'signin' | 'signup' | 'forgot' | 'reset_password';

export const LoginScreen: React.FC<LoginScreenProps> = () => {
  const {
    signIn,
    signUp,
    resetPasswordForEmail,
    updateUserPassword,
    isPasswordRecovery,
    setIsPasswordRecovery,
    isConfigured,
  } = useAuth();

  const [mode, setMode] = useState<AuthMode>('signin');
  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const [confirmPassword, setConfirmPassword] = useState('');
  const [showPassword, setShowPassword] = useState(false);
  const [isLoading, setIsLoading] = useState(false);
  const [errorMessage, setErrorMessage] = useState<string | null>(null);
  const [successMessage, setSuccessMessage] = useState<string | null>(null);
  const [copiedSql, setCopiedSql] = useState(false);
  const [showSqlHelper, setShowSqlHelper] = useState(false);

  // If Supabase triggered password recovery flow via URL
  useEffect(() => {
    if (isPasswordRecovery) {
      setMode('reset_password');
      setErrorMessage(null);
      setSuccessMessage('Sessão de recuperação iniciada. Defina sua nova senha abaixo.');
    }
  }, [isPasswordRecovery]);

  const targetEmailForSql = email.trim() || 'seu_email@empresa.com.br';

  const sqlResetCode = `-- 1. Redefinir senha imediatamente no Supabase SQL Editor:
UPDATE auth.users
SET encrypted_password = crypt('SuaNovaSenha123', gen_salt('bf'))
WHERE email = '${targetEmailForSql}';

-- 2. Garantir que sua conta seja Super Usuário e ativa:
UPDATE public.user_profiles
SET role = 'super_user', ativo = true
WHERE email = '${targetEmailForSql}';`;

  const handleCopySql = () => {
    navigator.clipboard.writeText(sqlResetCode);
    setCopiedSql(true);
    setTimeout(() => setCopiedSql(false), 2500);
  };

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setErrorMessage(null);
    setSuccessMessage(null);

    if (!isConfigured) {
      setErrorMessage(
        'Serviço de autenticação temporariamente indisponível. Verifique as credenciais do sistema.'
      );
      return;
    }

    // 1. Modo: Esqueci minha senha (envio de email de recuperação)
    if (mode === 'forgot') {
      if (!email.trim()) {
        setErrorMessage('Por favor, informe seu e-mail cadastrado.');
        return;
      }
      setIsLoading(true);
      try {
        const result = await resetPasswordForEmail(email.trim());
        if (result.error) {
          setErrorMessage(result.error.message);
        } else {
          setSuccessMessage(
            `Enviamos um link de recuperação para ${email.trim()}. Verifique sua caixa de entrada e pasta de spam.`
          );
        }
      } catch (err: unknown) {
        const msg = err instanceof Error ? err.message : 'Falha ao solicitar recuperação de senha.';
        setErrorMessage(msg);
      } finally {
        setIsLoading(false);
      }
      return;
    }

    // 2. Modo: Definir nova senha após recovery link
    if (mode === 'reset_password') {
      if (!password || password.length < 6) {
        setErrorMessage('A nova senha deve ter no mínimo 6 caracteres.');
        return;
      }
      if (password !== confirmPassword) {
        setErrorMessage('As senhas não coincidem. Digite a mesma senha nos dois campos.');
        return;
      }
      setIsLoading(true);
      try {
        const result = await updateUserPassword(password);
        if (result.error) {
          setErrorMessage(result.error.message);
        } else {
          setSuccessMessage('Senha atualizada com sucesso! Você já está autenticado no painel.');
          setIsPasswordRecovery(false);
        }
      } catch (err: unknown) {
        const msg = err instanceof Error ? err.message : 'Falha ao redefinir senha.';
        setErrorMessage(msg);
      } finally {
        setIsLoading(false);
      }
      return;
    }

    // 3. Modos: Login ou Cadastro
    if (!email.trim() || !password.trim()) {
      setErrorMessage('Por favor, informe seu e-mail e senha.');
      return;
    }

    setIsLoading(true);

    try {
      if (mode === 'signin') {
        const result = await signIn(email.trim(), password);
        if (result.error) {
          setErrorMessage(result.error.message);
        }
      } else {
        const result = await signUp(email.trim(), password);
        if (result.error) {
          setErrorMessage(result.error.message);
        } else if (result.requiresEmailConfirmation) {
          setSuccessMessage(
            'Cadastro realizado! Verifique seu e-mail para confirmar a conta antes de entrar.'
          );
        } else {
          setSuccessMessage('Conta criada com sucesso! Você já está autenticado.');
        }
      }
    } catch (err: unknown) {
      const msg = err instanceof Error ? err.message : 'Falha na autenticação';
      setErrorMessage(msg);
    } finally {
      setIsLoading(false);
    }
  };

  return (
    <div className="min-h-screen bg-slate-50 flex flex-col justify-center items-center px-4 py-12 relative overflow-hidden">
      {/* Background subtle clean gradient */}
      <div className="absolute top-1/4 -left-40 w-96 h-96 bg-emerald-500/10 rounded-full blur-3xl pointer-events-none" />
      <div className="absolute bottom-1/4 -right-40 w-96 h-96 bg-indigo-500/10 rounded-full blur-3xl pointer-events-none" />

      <div className="w-full max-w-md relative z-10">
        {/* Brand Lockup */}
        <div className="text-center mb-8">
          <div className="inline-flex items-center justify-center w-12 h-12 rounded-2xl bg-emerald-600 text-white mb-4 shadow-md">
            <Building2 className="w-6 h-6 text-white" />
          </div>
          <h1 className="text-2xl font-extrabold tracking-tight text-slate-900">
            Nexus CRM B2B
          </h1>
          <p className="text-xs text-slate-500 mt-1 font-medium">
            Painel de Prestação de Contas & Prospecção Comercial
          </p>
        </div>

        {/* Login Card */}
        <div className="bg-white border border-slate-200/90 rounded-2xl p-6 sm:p-8 shadow-xl backdrop-blur-sm">
          {/* Header Switcher */}
          {mode === 'signin' || mode === 'signup' ? (
            <div className="flex items-center justify-between border-b border-slate-100 pb-4 mb-6">
              <div>
                <h2 className="text-base font-bold text-slate-900">
                  {mode === 'signin' ? 'Acesso ao Painel' : 'Criar Nova Conta'}
                </h2>
                <span className="text-xs text-slate-500">
                  {mode === 'signin'
                    ? 'Entre com suas credenciais'
                    : 'Cadastre suas credenciais de acesso'}
                </span>
              </div>
              <div className="flex items-center p-0.5 bg-slate-100 rounded-xl border border-slate-200/60 text-xs">
                <button
                  type="button"
                  onClick={() => {
                    setMode('signin');
                    setErrorMessage(null);
                    setSuccessMessage(null);
                  }}
                  className={`px-3 py-1 rounded-lg transition-colors cursor-pointer font-medium ${
                    mode === 'signin'
                      ? 'bg-white text-slate-900 shadow-2xs font-semibold'
                      : 'text-slate-600 hover:text-slate-900'
                  }`}
                >
                  Entrar
                </button>
                <button
                  type="button"
                  onClick={() => {
                    setMode('signup');
                    setErrorMessage(null);
                    setSuccessMessage(null);
                  }}
                  className={`px-3 py-1 rounded-lg transition-colors cursor-pointer font-medium ${
                    mode === 'signup'
                      ? 'bg-white text-slate-900 shadow-2xs font-semibold'
                      : 'text-slate-600 hover:text-slate-900'
                  }`}
                >
                  Criar
                </button>
              </div>
            </div>
          ) : (
            <div className="border-b border-slate-100 pb-4 mb-6 flex items-center justify-between">
              <div className="flex items-center gap-2">
                <div className="w-8 h-8 rounded-lg bg-emerald-50 text-emerald-700 flex items-center justify-center">
                  <KeyRound className="w-4 h-4" />
                </div>
                <div>
                  <h2 className="text-base font-bold text-slate-900">
                    {mode === 'forgot' ? 'Recuperação de Senha' : 'Nova Senha'}
                  </h2>
                  <span className="text-xs text-slate-500">
                    {mode === 'forgot'
                      ? 'Redefinir acesso de Super Usuário'
                      : 'Digite sua nova senha de acesso'}
                  </span>
                </div>
              </div>
              <button
                type="button"
                onClick={() => {
                  setMode('signin');
                  setErrorMessage(null);
                  setSuccessMessage(null);
                  setIsPasswordRecovery(false);
                }}
                className="flex items-center gap-1 text-xs font-semibold text-slate-500 hover:text-slate-800 p-1.5 rounded-lg hover:bg-slate-100 transition-colors cursor-pointer"
                title="Voltar para a tela de login"
              >
                <ArrowLeft className="w-3.5 h-3.5" />
                <span>Voltar</span>
              </button>
            </div>
          )}

          {/* Feedback Alerts */}
          {errorMessage && (
            <div className="mb-4 p-3.5 bg-rose-50 border border-rose-200 rounded-xl flex items-start gap-2.5 text-xs text-rose-800 leading-relaxed shadow-2xs">
              <AlertCircle className="w-4 h-4 shrink-0 mt-0.5 text-rose-600" />
              <div className="flex-1">{errorMessage}</div>
            </div>
          )}

          {successMessage && (
            <div className="mb-4 p-3.5 bg-emerald-50 border border-emerald-200 rounded-xl flex items-start gap-2.5 text-xs text-emerald-800 leading-relaxed shadow-2xs">
              <CheckCircle2 className="w-4 h-4 shrink-0 mt-0.5 text-emerald-600" />
              <div className="flex-1">{successMessage}</div>
            </div>
          )}

          {/* Form */}
          <form onSubmit={handleSubmit} className="space-y-4">
            {/* Campo E-mail (exibido em signin, signup e forgot) */}
            {mode !== 'reset_password' && (
              <div>
                <label className="block text-xs font-semibold text-slate-700 mb-1.5">
                  E-mail
                </label>
                <div className="relative">
                  <Mail className="w-4 h-4 text-slate-400 absolute left-3 top-1/2 -translate-y-1/2" />
                  <input
                    type="email"
                    required
                    value={email}
                    onChange={(e) => setEmail(e.target.value)}
                    placeholder="seu.email@empresa.com.br"
                    className="w-full bg-slate-50 border border-slate-200 rounded-xl pl-9 pr-3 py-2.5 text-xs text-slate-900 placeholder-slate-400 focus:outline-none focus:ring-2 focus:ring-emerald-500/20 focus:border-emerald-500 focus:bg-white transition-all"
                  />
                </div>
              </div>
            )}

            {/* Campo Senha (exibido em signin, signup e reset_password) */}
            {mode !== 'forgot' && (
              <div>
                <div className="flex items-center justify-between mb-1.5">
                  <label className="block text-xs font-semibold text-slate-700">
                    {mode === 'reset_password' ? 'Nova Senha' : 'Senha'}
                  </label>
                  <span className="text-[11px] text-slate-400">
                    Mínimo 6 caracteres
                  </span>
                </div>
                <div className="relative">
                  <Lock className="w-4 h-4 text-slate-400 absolute left-3 top-1/2 -translate-y-1/2" />
                  <input
                    type={showPassword ? 'text' : 'password'}
                    required
                    minLength={6}
                    value={password}
                    onChange={(e) => setPassword(e.target.value)}
                    placeholder="••••••••"
                    className="w-full bg-slate-50 border border-slate-200 rounded-xl pl-9 pr-10 py-2.5 text-xs text-slate-900 placeholder-slate-400 focus:outline-none focus:ring-2 focus:ring-emerald-500/20 focus:border-emerald-500 focus:bg-white transition-all"
                  />
                  <button
                    type="button"
                    onClick={() => setShowPassword(!showPassword)}
                    className="absolute right-3 top-1/2 -translate-y-1/2 text-slate-400 hover:text-slate-600 p-0.5"
                    tabIndex={-1}
                  >
                    {showPassword ? (
                      <EyeOff className="w-3.5 h-3.5" />
                    ) : (
                      <Eye className="w-3.5 h-3.5" />
                    )}
                  </button>
                </div>
              </div>
            )}

            {/* Confirmação de Senha (apenas em reset_password) */}
            {mode === 'reset_password' && (
              <div>
                <label className="block text-xs font-semibold text-slate-700 mb-1.5">
                  Confirmar Nova Senha
                </label>
                <div className="relative">
                  <Lock className="w-4 h-4 text-slate-400 absolute left-3 top-1/2 -translate-y-1/2" />
                  <input
                    type={showPassword ? 'text' : 'password'}
                    required
                    minLength={6}
                    value={confirmPassword}
                    onChange={(e) => setConfirmPassword(e.target.value)}
                    placeholder="••••••••"
                    className="w-full bg-slate-50 border border-slate-200 rounded-xl pl-9 pr-3 py-2.5 text-xs text-slate-900 placeholder-slate-400 focus:outline-none focus:ring-2 focus:ring-emerald-500/20 focus:border-emerald-500 focus:bg-white transition-all"
                  />
                </div>
              </div>
            )}

            {/* Link Esqueci Minha Senha */}
            {mode === 'signin' && (
              <div className="flex items-center justify-end">
                <button
                  type="button"
                  onClick={() => {
                    setMode('forgot');
                    setErrorMessage(null);
                    setSuccessMessage(null);
                  }}
                  className="text-[11.5px] font-semibold text-emerald-700 hover:text-emerald-800 hover:underline cursor-pointer"
                >
                  Esqueceu a senha?
                </button>
              </div>
            )}

            {/* Submit Button */}
            <button
              type="submit"
              disabled={isLoading}
              className="w-full mt-2 flex items-center justify-center gap-2 py-2.5 px-4 text-xs font-semibold text-white bg-emerald-600 hover:bg-emerald-500 rounded-xl transition-all shadow-xs hover:shadow-sm disabled:opacity-50 cursor-pointer"
            >
              {isLoading ? (
                <>
                  <Loader2 className="w-4 h-4 animate-spin" />
                  <span>Processando...</span>
                </>
              ) : (
                <>
                  <span>
                    {mode === 'signin'
                      ? 'Entrar no Sistema'
                      : mode === 'signup'
                      ? 'Cadastrar Conta'
                      : mode === 'forgot'
                      ? 'Enviar Link de Recuperação'
                      : 'Salvar Nova Senha e Entrar'}
                  </span>
                  <ArrowRight className="w-3.5 h-3.5" />
                </>
              )}
            </button>
          </form>

          {/* Opção Rápida para o Administrador / Super Usuário (SQL Imediato) */}
          {mode === 'forgot' && (
            <div className="mt-5 pt-4 border-t border-slate-100">
              <button
                type="button"
                onClick={() => setShowSqlHelper(!showSqlHelper)}
                className="w-full flex items-center justify-between text-left text-xs font-semibold text-purple-900 bg-purple-50 hover:bg-purple-100 border border-purple-200 rounded-xl p-3 transition-colors cursor-pointer"
              >
                <div className="flex items-center gap-2">
                  <Terminal className="w-4 h-4 text-purple-700 shrink-0" />
                  <span>É o Admin do Supabase? Redefina em 1 clique via SQL</span>
                </div>
                {showSqlHelper ? (
                  <ChevronUp className="w-4 h-4 text-purple-700 shrink-0" />
                ) : (
                  <ChevronDown className="w-4 h-4 text-purple-700 shrink-0" />
                )}
              </button>

              {showSqlHelper && (
                <div className="mt-2.5 p-3.5 bg-slate-900 text-slate-100 rounded-xl text-xs space-y-2 border border-slate-800">
                  <p className="text-[11px] text-slate-400 leading-relaxed">
                    Caso o serviço de e-mail do Supabase não esteja configurado ou você queira redefinir imediatamente sem aguardar o e-mail, execute este comando no <strong>SQL Editor</strong> do seu painel Supabase:
                  </p>
                  <div className="relative bg-slate-950 p-2.5 rounded-lg font-mono text-[11px] text-emerald-400 overflow-x-auto border border-slate-800">
                    <pre className="whitespace-pre">{sqlResetCode}</pre>
                    <button
                      type="button"
                      onClick={handleCopySql}
                      className="absolute top-2 right-2 flex items-center gap-1 bg-slate-800 hover:bg-slate-700 text-white text-[10px] font-bold px-2 py-1 rounded transition-colors cursor-pointer"
                      title="Copiar comando SQL"
                    >
                      {copiedSql ? (
                        <>
                          <Check className="w-3 h-3 text-emerald-400" />
                          <span className="text-emerald-400">Copiado</span>
                        </>
                      ) : (
                        <>
                          <Copy className="w-3 h-3" />
                          <span>Copiar SQL</span>
                        </>
                      )}
                    </button>
                  </div>
                  <p className="text-[10px] text-slate-400">
                    * Você pode trocar <code>'SuaNovaSenha123'</code> pela senha que desejar. Em seguida, basta voltar aqui e fazer o login!
                  </p>
                </div>
              )}
            </div>
          )}
        </div>

        {/* Footnote */}
        <div className="text-center mt-6 text-xs text-slate-400 font-medium">
          Nexus CRM B2B · Plataforma de Gestão Comercial
        </div>
      </div>
    </div>
  );
};
