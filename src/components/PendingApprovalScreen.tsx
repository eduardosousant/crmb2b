import React, { useState } from 'react';
import { useAuth } from '../context/AuthContext';
import {
  ShieldAlert,
  Clock,
  RefreshCw,
  LogOut,
  Building2,
  Lock,
  CheckCircle2,
  AlertTriangle,
} from 'lucide-react';

export const PendingApprovalScreen: React.FC = () => {
  const { user, userProfile, signOut, refreshUserProfile } = useAuth();
  const [isChecking, setIsChecking] = useState(false);
  const [checkMessage, setCheckMessage] = useState<string | null>(null);

  const handleRefresh = async () => {
    setIsChecking(true);
    setCheckMessage(null);
    try {
      await refreshUserProfile();
      setCheckMessage('Status atualizado. Se sua conta já foi liberada, a página será carregada.');
    } catch {
      setCheckMessage('Não foi possível verificar no momento. Tente novamente em instantes.');
    } finally {
      setIsChecking(false);
      setTimeout(() => setCheckMessage(null), 5000);
    }
  };

  return (
    <div className="min-h-screen bg-slate-900 text-slate-100 flex flex-col justify-center items-center p-4 relative overflow-hidden">
      {/* Background glow effects */}
      <div className="absolute top-1/4 left-1/2 -translate-x-1/2 w-96 h-96 bg-amber-500/10 rounded-full blur-3xl pointer-events-none" />
      <div className="absolute bottom-1/4 left-1/3 w-80 h-80 bg-purple-500/10 rounded-full blur-3xl pointer-events-none" />

      <div className="w-full max-w-md bg-slate-800/90 border border-slate-700/80 rounded-3xl p-7 shadow-2xl backdrop-blur-xl relative z-10 flex flex-col items-center text-center">
        {/* Icon */}
        <div className="w-16 h-16 rounded-2xl bg-amber-500/15 border border-amber-500/30 text-amber-400 flex items-center justify-center mb-5 shadow-inner">
          <Clock className="w-8 h-8 animate-pulse" />
        </div>

        {/* Title */}
        <h1 className="text-xl font-bold text-white tracking-tight mb-2">
          Acesso Pendente de Liberação
        </h1>

        <p className="text-xs text-slate-300 leading-relaxed mb-6">
          Sua conta foi criada com sucesso, mas o acesso ao CRM ainda precisa ser{' '}
          <strong className="text-amber-300 font-semibold">liberado pelo Super Usuário (Administrador)</strong>.
        </p>

        {/* Info Box */}
        <div className="w-full bg-slate-900/80 border border-slate-700/60 rounded-2xl p-4 text-left mb-6 text-xs space-y-2.5">
          <div className="flex items-center justify-between text-slate-400 pb-2 border-b border-slate-800">
            <span>Usuário Cadastrado:</span>
            <span className="font-mono text-slate-200 truncate max-w-[180px]">
              {user?.email}
            </span>
          </div>

          <div className="flex items-center justify-between text-slate-400 pb-2 border-b border-slate-800">
            <span>Status da Conta:</span>
            <span className="inline-flex items-center gap-1.5 px-2.5 py-0.5 rounded-full text-[11px] font-bold bg-amber-500/20 text-amber-300 border border-amber-500/30">
              <span className="w-1.5 h-1.5 rounded-full bg-amber-400 animate-ping" />
              Aguardando Aprovação
            </span>
          </div>

          <div className="flex items-start gap-2 pt-1 text-[11.5px] text-slate-400">
            <Lock className="w-4 h-4 text-slate-500 shrink-0 mt-0.5" />
            <span>
              Por motivos de sigilo comercial e governança, o administrador irá vincular sua conta à sua empresa e definir seu papel antes da liberação.
            </span>
          </div>
        </div>

        {checkMessage && (
          <div className="w-full mb-4 p-2.5 bg-slate-700/50 border border-slate-600 rounded-xl text-xs text-slate-300">
            {checkMessage}
          </div>
        )}

        {/* Actions */}
        <div className="w-full flex flex-col gap-2.5">
          <button
            type="button"
            onClick={handleRefresh}
            disabled={isChecking}
            className="w-full py-2.5 px-4 bg-emerald-600 hover:bg-emerald-500 disabled:opacity-50 text-white font-semibold text-xs rounded-xl transition-all shadow-md flex items-center justify-center gap-2 cursor-pointer"
          >
            <RefreshCw className={`w-3.5 h-3.5 ${isChecking ? 'animate-spin' : ''}`} />
            <span>{isChecking ? 'Verificando...' : 'Verificar Liberação Agora'}</span>
          </button>

          <button
            type="button"
            onClick={signOut}
            className="w-full py-2.5 px-4 bg-slate-700/60 hover:bg-slate-700 text-slate-300 hover:text-white font-medium text-xs rounded-xl transition-all flex items-center justify-center gap-2 cursor-pointer border border-slate-600/60"
          >
            <LogOut className="w-3.5 h-3.5 text-slate-400" />
            <span>Sair da Conta</span>
          </button>
        </div>
      </div>

      <p className="mt-6 text-[11px] text-slate-500">
        CRM B2B · Prestação de Contas & Prospecção Comercial Segura
      </p>
    </div>
  );
};
