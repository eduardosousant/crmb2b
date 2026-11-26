import React, { useState, useEffect } from 'react';
import { UserProfile, UserRole, USER_ROLES, UserFormData } from '../types';
import { useAuth } from '../context/AuthContext';
import {
  X,
  User,
  Mail,
  Phone,
  Briefcase,
  Building,
  Shield,
  FileText,
  CheckCircle2,
  AlertCircle,
  Loader2,
  Sparkles,
} from 'lucide-react';

interface UserEditModalProps {
  isOpen: boolean;
  onClose: () => void;
  userToEdit: UserProfile | null; // null if creating a new user
  onSaved?: () => void;
}

export const UserEditModal: React.FC<UserEditModalProps> = ({
  isOpen,
  onClose,
  userToEdit,
  onSaved,
}) => {
  const {
    updateUserProfile,
    createUserProfile,
    user: currentLoggedUser,
    isSuperUser,
    companies,
  } = useAuth();

  const isEditing = !!userToEdit;
  const isEditingSelf = isEditing && currentLoggedUser?.id === userToEdit.id;

  const activeCompanyNames = Array.from(
    new Set(
      [
        ...companies.filter((c) => c.ativo !== false).map((c) => c.nome),
        userToEdit?.empresa_nome || '',
      ].filter(Boolean)
    )
  ).sort((a, b) => a.localeCompare(b, 'pt-BR'));

  const defaultCompanyName = activeCompanyNames[0] || 'Grupo Comercial Alpha';

  const [formData, setFormData] = useState<UserFormData>({
    nome: '',
    email: '',
    role: 'vendedor',
    telefone: '',
    cargo: '',
    departamento: '',
    empresa_nome: defaultCompanyName,
    ativo: true,
    observacoes: '',
  });

  const [isSubmitting, setIsSubmitting] = useState(false);
  const [errorMessage, setErrorMessage] = useState<string | null>(null);
  const [successMessage, setSuccessMessage] = useState<string | null>(null);

  useEffect(() => {
    if (userToEdit) {
      setFormData({
        nome: userToEdit.nome || '',
        email: userToEdit.email || '',
        role: userToEdit.role || 'vendedor',
        telefone: userToEdit.telefone || '',
        cargo: userToEdit.cargo || '',
        departamento: userToEdit.departamento || '',
        empresa_nome: userToEdit.empresa_nome || defaultCompanyName,
        ativo: userToEdit.ativo !== false,
        observacoes: userToEdit.observacoes || '',
      });
    } else {
      setFormData({
        nome: '',
        email: '',
        role: 'vendedor',
        telefone: '',
        cargo: '',
        departamento: '',
        empresa_nome: defaultCompanyName,
        ativo: true,
        observacoes: '',
      });
    }
    setErrorMessage(null);
    setSuccessMessage(null);
  }, [userToEdit, isOpen, defaultCompanyName]);

  if (!isOpen) return null;

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setErrorMessage(null);
    setSuccessMessage(null);

    if (!formData.nome.trim()) {
      setErrorMessage('Por favor, informe o nome do usuário.');
      return;
    }

    if (!formData.email.trim() || !formData.email.includes('@')) {
      setErrorMessage('Por favor, insira um e-mail corporativo válido.');
      return;
    }

    setIsSubmitting(true);

    try {
      if (isEditing && userToEdit) {
        const res = await updateUserProfile(userToEdit.id, {
          nome: formData.nome.trim(),
          email: formData.email.trim().toLowerCase(),
          role: formData.role,
          telefone: formData.telefone?.trim() || undefined,
          cargo: formData.cargo?.trim() || undefined,
          departamento: formData.departamento?.trim() || undefined,
          empresa_nome: formData.empresa_nome?.trim() || 'Grupo Comercial Alpha',
          ativo: formData.ativo,
          observacoes: formData.observacoes?.trim() || undefined,
        });

        if (res.success) {
          setSuccessMessage('Dados do usuário atualizados com sucesso!');
          if (onSaved) onSaved();
          setTimeout(() => {
            onClose();
          }, 1000);
        } else {
          setErrorMessage(res.error || 'Erro ao atualizar dados do usuário.');
        }
      } else {
        const res = await createUserProfile(formData);
        if (res.success) {
          setSuccessMessage('Novo membro cadastrado com sucesso!');
          if (onSaved) onSaved();
          setTimeout(() => {
            onClose();
          }, 1000);
        } else {
          setErrorMessage(res.error || 'Erro ao cadastrar novo usuário.');
        }
      }
    } catch (err: unknown) {
      const msg = err instanceof Error ? err.message : 'Ocorreu um erro ao salvar.';
      setErrorMessage(msg);
    } finally {
      setIsSubmitting(false);
    }
  };

  return (
    <div className="fixed inset-0 z-60 flex items-center justify-center p-4 bg-slate-900/60 backdrop-blur-xs overflow-y-auto">
      <div className="bg-white border border-slate-200 rounded-2xl w-full max-w-2xl my-6 overflow-hidden shadow-2xl flex flex-col max-h-[92vh]">
        {/* Header */}
        <div className="px-6 py-4 border-b border-slate-100 flex items-center justify-between bg-slate-50/70 shrink-0">
          <div className="flex items-center gap-2.5">
            <div className="w-9 h-9 rounded-xl bg-purple-100 border border-purple-200 flex items-center justify-center text-purple-700">
              <User className="w-5 h-5" />
            </div>
            <div>
              <h3 className="text-base font-bold text-slate-900">
                {isEditing ? 'Editar Dados do Usuário' : 'Cadastrar Novo Membro da Equipe'}
              </h3>
              <p className="text-xs text-slate-500">
                {isEditing
                  ? `Atualize informações, permissões e papel de ${userToEdit?.nome || userToEdit?.email}`
                  : 'Preencha os dados para registrar um novo colaborador com papel personalizado'}
              </p>
            </div>
          </div>
          <button
            type="button"
            onClick={onClose}
            className="p-1.5 text-slate-400 hover:text-slate-700 hover:bg-slate-200/60 rounded-xl transition-colors cursor-pointer"
          >
            <X className="w-5 h-5" />
          </button>
        </div>

        {/* Feedback Messages */}
        {errorMessage && (
          <div className="mx-6 mt-4 p-3 bg-rose-50 border border-rose-200 text-rose-800 rounded-xl flex items-center gap-2 text-xs">
            <AlertCircle className="w-4 h-4 shrink-0 text-rose-600" />
            <span>{errorMessage}</span>
          </div>
        )}
        {successMessage && (
          <div className="mx-6 mt-4 p-3 bg-emerald-50 border border-emerald-200 text-emerald-800 rounded-xl flex items-center gap-2 text-xs">
            <CheckCircle2 className="w-4 h-4 shrink-0 text-emerald-600" />
            <span>{successMessage}</span>
          </div>
        )}

        {/* Form Body */}
        <form onSubmit={handleSubmit} className="p-6 overflow-y-auto space-y-5">
          {/* Dados Principais: Nome e E-mail */}
          <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
            <div>
              <label className="block text-xs font-bold text-slate-700 mb-1.5">
                Nome Completo <span className="text-rose-500">*</span>
              </label>
              <div className="relative">
                <User className="w-4 h-4 text-slate-400 absolute left-3 top-1/2 -translate-y-1/2" />
                <input
                  type="text"
                  required
                  value={formData.nome}
                  onChange={(e) => setFormData({ ...formData, nome: e.target.value })}
                  placeholder="Ex: Carlos Mendes"
                  className="w-full bg-slate-50 border border-slate-200 focus:bg-white rounded-xl pl-9 pr-3 py-2 text-xs text-slate-900 focus:outline-none focus:ring-2 focus:ring-purple-500/20 focus:border-purple-500 transition-all"
                />
              </div>
            </div>

            <div>
              <label className="block text-xs font-bold text-slate-700 mb-1.5">
                E-mail Corporativo <span className="text-rose-500">*</span>
              </label>
              <div className="relative">
                <Mail className="w-4 h-4 text-slate-400 absolute left-3 top-1/2 -translate-y-1/2" />
                <input
                  type="email"
                  required
                  value={formData.email}
                  onChange={(e) => setFormData({ ...formData, email: e.target.value })}
                  placeholder="exemplo@empresa.com.br"
                  className="w-full bg-slate-50 border border-slate-200 focus:bg-white rounded-xl pl-9 pr-3 py-2 text-xs text-slate-900 focus:outline-none focus:ring-2 focus:ring-purple-500/20 focus:border-purple-500 transition-all font-mono"
                />
              </div>
            </div>
          </div>

          {/* Seleção do Tipo de Usuário (Papel / Role) */}
          <div>
            <div className="flex items-center justify-between mb-2">
              <label className="block text-xs font-bold text-slate-700 flex items-center gap-1.5">
                <Shield className="w-3.5 h-3.5 text-purple-600" />
                Tipo de Usuário / Nível de Acesso (Definido pelo Super Usuário):
              </label>
              {isEditingSelf && (
                <span className="text-[10px] text-amber-700 bg-amber-50 border border-amber-200 px-2 py-0.5 rounded-md font-medium">
                  Atenção: este é o seu próprio perfil
                </span>
              )}
            </div>

            <div className="grid grid-cols-1 sm:grid-cols-2 gap-2.5">
              {(Object.keys(USER_ROLES) as UserRole[]).map((roleKey) => {
                const config = USER_ROLES[roleKey];
                const isSelected = formData.role === roleKey;

                return (
                  <button
                    key={roleKey}
                    type="button"
                    onClick={() => setFormData({ ...formData, role: roleKey })}
                    className={`p-3 rounded-xl border text-left transition-all cursor-pointer ${
                      isSelected
                        ? 'border-purple-500 bg-purple-50/70 ring-2 ring-purple-500/20 shadow-xs'
                        : 'border-slate-200 bg-white hover:bg-slate-50'
                    }`}
                  >
                    <div className="flex items-center justify-between mb-1">
                      <span className="text-xs font-bold text-slate-900">{config.label}</span>
                      <span className={`text-[10px] px-1.5 py-0.5 rounded font-semibold border ${config.badgeClass}`}>
                        {roleKey}
                      </span>
                    </div>
                    <p className="text-[11px] text-slate-500 leading-relaxed">
                      {config.description}
                    </p>
                  </button>
                );
              })}
            </div>
          </div>

          {/* Empresa Vinculada (Multi-Empresa & Sigilo Comercial) */}
          <div className="p-3.5 bg-slate-50 border border-slate-200 rounded-xl space-y-1.5">
            <div className="flex items-center justify-between">
              <label className="text-xs font-bold text-slate-800 flex items-center gap-1.5">
                <Building className="w-3.5 h-3.5 text-purple-600" />
                Empresa do Usuário (Isolamento Multi-Empresa) <span className="text-rose-500">*</span>
              </label>
              <span className="text-[10.5px] font-semibold text-purple-800 bg-purple-100 px-2 py-0.5 rounded-md">
                Sigilo Absoluto
              </span>
            </div>
            <p className="text-[11px] text-slate-500 leading-relaxed">
              O usuário só visualizará os dados, relatórios e leads da empresa informada aqui. Usuários de empresas distintas não têm conhecimento da existência uns dos outros.
            </p>
            <div className="relative pt-1 space-y-2">
              {activeCompanyNames.length > 0 && (
                <select
                  value={
                    activeCompanyNames.includes(formData.empresa_nome || '')
                      ? formData.empresa_nome || ''
                      : '__custom__'
                  }
                  onChange={(e) => {
                    if (e.target.value !== '__custom__') {
                      setFormData({ ...formData, empresa_nome: e.target.value });
                    }
                  }}
                  className="w-full bg-white border border-slate-200 focus:border-purple-500 rounded-xl px-3 py-2 text-xs text-slate-900 focus:outline-none focus:ring-2 focus:ring-purple-500/20 transition-all font-semibold cursor-pointer"
                >
                  {activeCompanyNames.map((emp) => (
                    <option key={emp} value={emp}>
                      {emp}
                    </option>
                  ))}
                  <option value="__custom__">Outra empresa (digitar manualmente abaixo)...</option>
                </select>
              )}

              <input
                type="text"
                required
                value={formData.empresa_nome || ''}
                onChange={(e) => setFormData({ ...formData, empresa_nome: e.target.value })}
                placeholder="Ex: Grupo Comercial Alpha, Água Forte Poços Ltda..."
                className="w-full bg-white border border-slate-200 focus:border-purple-500 rounded-xl px-3 py-2 text-xs text-slate-900 focus:outline-none focus:ring-2 focus:ring-purple-500/20 transition-all font-medium"
              />
            </div>
          </div>

          {/* Dados Complementares: Cargo, Setor, Telefone */}
          <div className="grid grid-cols-1 sm:grid-cols-3 gap-3 pt-1">
            <div>
              <label className="block text-xs font-bold text-slate-700 mb-1.5">
                Cargo / Função
              </label>
              <div className="relative">
                <Briefcase className="w-4 h-4 text-slate-400 absolute left-3 top-1/2 -translate-y-1/2" />
                <input
                  type="text"
                  value={formData.cargo || ''}
                  onChange={(e) => setFormData({ ...formData, cargo: e.target.value })}
                  placeholder="Ex: Closer B2B, SDR"
                  className="w-full bg-slate-50 border border-slate-200 focus:bg-white rounded-xl pl-9 pr-3 py-2 text-xs text-slate-900 focus:outline-none focus:ring-2 focus:ring-purple-500/20 focus:border-purple-500 transition-all"
                />
              </div>
            </div>

            <div>
              <label className="block text-xs font-bold text-slate-700 mb-1.5">
                Departamento / Setor
              </label>
              <div className="relative">
                <Building className="w-4 h-4 text-slate-400 absolute left-3 top-1/2 -translate-y-1/2" />
                <input
                  type="text"
                  value={formData.departamento || ''}
                  onChange={(e) => setFormData({ ...formData, departamento: e.target.value })}
                  placeholder="Ex: Comercial, Vendas"
                  className="w-full bg-slate-50 border border-slate-200 focus:bg-white rounded-xl pl-9 pr-3 py-2 text-xs text-slate-900 focus:outline-none focus:ring-2 focus:ring-purple-500/20 focus:border-purple-500 transition-all"
                />
              </div>
            </div>

            <div>
              <label className="block text-xs font-bold text-slate-700 mb-1.5">
                Telefone / WhatsApp
              </label>
              <div className="relative">
                <Phone className="w-4 h-4 text-slate-400 absolute left-3 top-1/2 -translate-y-1/2" />
                <input
                  type="text"
                  value={formData.telefone || ''}
                  onChange={(e) => setFormData({ ...formData, telefone: e.target.value })}
                  placeholder="(11) 99999-9999"
                  className="w-full bg-slate-50 border border-slate-200 focus:bg-white rounded-xl pl-9 pr-3 py-2 text-xs text-slate-900 focus:outline-none focus:ring-2 focus:ring-purple-500/20 focus:border-purple-500 transition-all"
                />
              </div>
            </div>
          </div>

          {/* Status Ativo / Inativo */}
          <div className="flex items-center justify-between p-3.5 bg-slate-50 border border-slate-200 rounded-xl">
            <div>
              <span className="text-xs font-bold text-slate-800 block">
                Status do Colaborador no Sistema
              </span>
              <span className="text-[11px] text-slate-500">
                {formData.ativo
                  ? 'Usuário ativo: pode realizar login e operar no CRM de acordo com seu papel.'
                  : 'Usuário desativado: bloqueado para novos acessos.'}
              </span>
            </div>
            <label className="relative inline-flex items-center cursor-pointer">
              <input
                type="checkbox"
                checked={formData.ativo}
                onChange={(e) => setFormData({ ...formData, ativo: e.target.checked })}
                className="sr-only peer"
              />
              <div className="w-11 h-6 bg-slate-200 peer-focus:outline-none rounded-full peer peer-checked:after:translate-x-full peer-checked:after:border-white after:content-[''] after:absolute after:top-[2px] after:left-[2px] after:bg-white after:border-slate-300 after:border after:rounded-full after:h-5 after:w-5 after:transition-all peer-checked:bg-emerald-600"></div>
            </label>
          </div>

          {/* Observações Internas */}
          <div>
            <label className="block text-xs font-bold text-slate-700 mb-1.5 flex items-center gap-1.5">
              <FileText className="w-3.5 h-3.5 text-slate-400" />
              Observações Administrativas / Notas Internas
            </label>
            <textarea
              rows={2}
              value={formData.observacoes || ''}
              onChange={(e) => setFormData({ ...formData, observacoes: e.target.value })}
              placeholder="Ex: Responsável pelas contas enterprise de São Paulo..."
              className="w-full bg-slate-50 border border-slate-200 focus:bg-white rounded-xl p-3 text-xs text-slate-900 focus:outline-none focus:ring-2 focus:ring-purple-500/20 focus:border-purple-500 transition-all resize-none"
            />
          </div>

          {/* Rodapé do Formulário */}
          <div className="pt-2 flex items-center justify-end gap-2.5">
            <button
              type="button"
              onClick={onClose}
              disabled={isSubmitting}
              className="px-4 py-2 text-xs font-semibold text-slate-700 hover:text-slate-900 bg-white hover:bg-slate-100 border border-slate-200 rounded-xl transition-colors cursor-pointer"
            >
              Cancelar
            </button>
            <button
              type="submit"
              disabled={isSubmitting || !isSuperUser}
              className="flex items-center gap-1.5 px-5 py-2 text-xs font-bold text-white bg-purple-600 hover:bg-purple-500 rounded-xl transition-all shadow-xs cursor-pointer hover:shadow-sm disabled:opacity-50"
            >
              {isSubmitting ? (
                <>
                  <Loader2 className="w-3.5 h-3.5 animate-spin" />
                  <span>Salvando...</span>
                </>
              ) : (
                <>
                  <Sparkles className="w-3.5 h-3.5" />
                  <span>{isEditing ? 'Salvar Alterações' : 'Cadastrar Membro'}</span>
                </>
              )}
            </button>
          </div>
        </form>
      </div>
    </div>
  );
};
