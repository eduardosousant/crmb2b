import React, { useState, useMemo, useEffect } from 'react';
import { useAuth } from '../context/AuthContext';
import { UserRole, USER_ROLES, UserProfile, Company } from '../types';
import { formatDate, getWhatsAppLink } from '../lib/utils';
import { UserEditModal } from './UserEditModal';
import { CompanyEditModal } from './CompanyEditModal';
import {
  ShieldAlert,
  ShieldCheck,
  Users,
  X,
  CheckCircle2,
  AlertCircle,
  Loader2,
  Sparkles,
  Info,
  Search,
  Plus,
  Pencil,
  Trash2,
  Phone,
  Building,
  Building2,
  Briefcase,
  UserCheck,
  UserX,
  RefreshCw,
  MapPin,
  Mail,
  Hash,
} from 'lucide-react';

interface UserManagementModalProps {
  isOpen: boolean;
  onClose: () => void;
}

export const UserManagementModal: React.FC<UserManagementModalProps> = ({
  isOpen,
  onClose,
}) => {
  const {
    allUsers,
    isLoadingUsers,
    companies,
    isLoadingCompanies,
    companiesTableMissing,
    updateUserRole,
    deleteUserProfile,
    fetchCompanies,
    deleteCompany,
    userProfile,
    user,
    isSuperUser,
    isDemoMode,
    fetchAllUsers,
    setDemoRole,
  } = useAuth();

  const [activeTab, setActiveTab] = useState<'users' | 'companies'>('users');
  const [searchQuery, setSearchQuery] = useState('');
  const [companySearchQuery, setCompanySearchQuery] = useState('');
  const [selectedRoleFilter, setSelectedRoleFilter] = useState<string>('all');
  const [selectedStatusFilter, setSelectedStatusFilter] = useState<'all' | 'active' | 'inactive' | 'pending'>('all');

  const [savingUserId, setSavingUserId] = useState<string | null>(null);
  const [deletingUserId, setDeletingUserId] = useState<string | null>(null);
  const [deletingCompanyId, setDeletingCompanyId] = useState<string | null>(null);
  const [feedback, setFeedback] = useState<{ type: 'success' | 'error'; message: string } | null>(null);

  // Sub-modal de edição/criação de usuário
  const [isEditModalOpen, setIsEditModalOpen] = useState(false);
  const [userToEdit, setUserToEdit] = useState<UserProfile | null>(null);

  // Sub-modal de edição/criação de empresa (Exclusivo Super Usuário)
  const [isCompanyEditModalOpen, setIsCompanyEditModalOpen] = useState(false);
  const [companyToEdit, setCompanyToEdit] = useState<Company | null>(null);

  // Usuário ou empresa selecionados para confirmação de exclusão
  const [userToDeleteConfirm, setUserToDeleteConfirm] = useState<UserProfile | null>(null);
  const [companyToDeleteConfirm, setCompanyToDeleteConfirm] = useState<Company | null>(null);

  useEffect(() => {
    if (isOpen && isSuperUser) {
      fetchCompanies();
    }
    if (isOpen && !isSuperUser) {
      setActiveTab('users');
    }
  }, [isOpen, isSuperUser, fetchCompanies]);

  const pendingUsersCount = useMemo(() => {
    return allUsers.filter((u) => u.ativo === false).length;
  }, [allUsers]);

  const filteredCompanies = useMemo(() => {
    if (!companySearchQuery.trim()) return companies;
    const q = companySearchQuery.toLowerCase().trim();
    return companies.filter((c) => {
      return (
        c.nome.toLowerCase().includes(q) ||
        (c.razao_social || '').toLowerCase().includes(q) ||
        (c.cnpj || '').toLowerCase().includes(q) ||
        (c.segmento || '').toLowerCase().includes(q) ||
        (c.cidade_uf || '').toLowerCase().includes(q)
      );
    });
  }, [companies, companySearchQuery]);

  // Filtragem e busca de usuários
  const filteredUsers = useMemo(() => {
    return allUsers.filter((u) => {
      // 1. Filtro por papel
      if (selectedRoleFilter !== 'all' && u.role !== selectedRoleFilter) {
        return false;
      }

      // 2. Filtro por status ativo/inativo/pendente
      if (selectedStatusFilter === 'active' && u.ativo === false) {
        return false;
      }
      if (selectedStatusFilter === 'inactive' && u.ativo !== false) {
        return false;
      }
      if (selectedStatusFilter === 'pending' && u.ativo !== false) {
        return false;
      }

      // 3. Busca por texto
      if (!searchQuery.trim()) return true;
      const q = searchQuery.toLowerCase().trim();
      const matchName = (u.nome || '').toLowerCase().includes(q);
      const matchEmail = (u.email || '').toLowerCase().includes(q);
      const matchCargo = (u.cargo || '').toLowerCase().includes(q);
      const matchDepto = (u.departamento || '').toLowerCase().includes(q);
      const matchEmpresa = (u.empresa_nome || '').toLowerCase().includes(q);
      const matchRole = USER_ROLES[u.role]?.label.toLowerCase().includes(q);

      return matchName || matchEmail || matchCargo || matchDepto || matchEmpresa || matchRole;
    });
  }, [allUsers, selectedRoleFilter, selectedStatusFilter, searchQuery]);

  if (!isOpen) return null;

  const handleOpenCreateUser = () => {
    setUserToEdit(null);
    setIsEditModalOpen(true);
  };

  const handleOpenEditUser = (targetUser: UserProfile) => {
    setUserToEdit(targetUser);
    setIsEditModalOpen(true);
  };

  const handleRoleChange = async (targetUserId: string, newRole: UserRole) => {
    setSavingUserId(targetUserId);
    setFeedback(null);

    const result = await updateUserRole(targetUserId, newRole);

    if (result.success) {
      setFeedback({
        type: 'success',
        message: `Tipo de usuário atualizado para "${USER_ROLES[newRole].label}".`,
      });
      setTimeout(() => setFeedback(null), 3500);
    } else {
      setFeedback({
        type: 'error',
        message: result.error || 'Falha ao atualizar tipo de usuário.',
      });
    }

    setSavingUserId(null);
  };

  const handleConfirmDelete = async () => {
    if (!userToDeleteConfirm) return;
    setDeletingUserId(userToDeleteConfirm.id);
    setFeedback(null);

    const res = await deleteUserProfile(userToDeleteConfirm.id);

    if (res.success) {
      setFeedback({
        type: 'success',
        message: `Usuário ${userToDeleteConfirm.nome || userToDeleteConfirm.email} removido com sucesso.`,
      });
      setUserToDeleteConfirm(null);
      setTimeout(() => setFeedback(null), 3500);
    } else {
      setFeedback({
        type: 'error',
        message: res.error || 'Erro ao remover usuário.',
      });
    }

    setDeletingUserId(null);
  };

  const handleOpenCreateCompany = () => {
    setCompanyToEdit(null);
    setIsCompanyEditModalOpen(true);
  };

  const handleOpenEditCompany = (company: Company) => {
    setCompanyToEdit(company);
    setIsCompanyEditModalOpen(true);
  };

  const handleConfirmDeleteCompany = async () => {
    if (!companyToDeleteConfirm) return;
    setDeletingCompanyId(companyToDeleteConfirm.id);
    setFeedback(null);

    const res = await deleteCompany(companyToDeleteConfirm.id);
    if (res.success) {
      setFeedback({
        type: 'success',
        message: `Empresa "${companyToDeleteConfirm.nome}" removida com sucesso.`,
      });
      setCompanyToDeleteConfirm(null);
      setTimeout(() => setFeedback(null), 3500);
    } else {
      setFeedback({
        type: 'error',
        message: res.error || 'Não foi possível remover a empresa.',
      });
      setCompanyToDeleteConfirm(null);
    }
    setDeletingCompanyId(null);
  };

  const activeUsersCount = allUsers.filter((u) => u.ativo !== false).length;
  const superUsersCount = allUsers.filter((u) => u.role === 'super_user').length;

  return (
    <>
      <div className="fixed inset-0 z-50 flex items-center justify-center p-3 sm:p-4 bg-slate-900/50 backdrop-blur-xs overflow-y-auto">
        <div className="bg-white border border-slate-200 rounded-2xl w-full max-w-4xl my-6 overflow-hidden shadow-2xl flex flex-col max-h-[92vh]">
          {/* Header */}
          <div className="px-6 py-4 border-b border-slate-100 flex items-center justify-between bg-white shrink-0">
            <div className="flex items-center gap-2.5">
              <div className="w-10 h-10 rounded-xl bg-purple-50 border border-purple-200 flex items-center justify-center text-purple-700 shadow-2xs">
                <ShieldCheck className="w-5 h-5" />
              </div>
              <div>
                <h2 className="text-base font-bold text-slate-900 flex items-center gap-2">
                  {isSuperUser ? 'Gestão de Usuários & Empresas' : 'Equipe Comercial'}
                  {isSuperUser && (
                    <span className="text-[11px] font-semibold bg-purple-100 text-purple-800 px-2 py-0.5 rounded-full border border-purple-200">
                      Privilégio Super Usuário
                    </span>
                  )}
                </h2>
                <p className="text-xs text-slate-500">
                  {isSuperUser
                    ? 'Cadastre empresas com sigilo multi-tenant, aprove membros e gerencie permissões'
                    : 'Visualize os membros da sua equipe comercial'}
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

          {/* Abas do Super Usuário: Usuários vs Empresas */}
          {isSuperUser && (
            <div className="px-6 py-2.5 bg-slate-50 border-b border-slate-200/80 flex items-center justify-between gap-3 shrink-0">
              <div className="inline-flex items-center p-0.5 bg-slate-200/70 rounded-xl">
                <button
                  type="button"
                  onClick={() => setActiveTab('users')}
                  className={`inline-flex items-center gap-1.5 px-3.5 py-1.5 text-xs font-bold rounded-lg transition-colors cursor-pointer ${
                    activeTab === 'users'
                      ? 'bg-white text-slate-900 shadow-2xs'
                      : 'text-slate-600 hover:text-slate-900'
                  }`}
                >
                  <Users className="w-3.5 h-3.5 text-purple-600" />
                  <span>Usuários</span>
                  <span className="px-1.5 py-0.2 rounded-md text-[10px] font-mono tabular-nums bg-slate-100 text-slate-700">
                    {allUsers.length}
                  </span>
                </button>
                <button
                  type="button"
                  onClick={() => setActiveTab('companies')}
                  className={`inline-flex items-center gap-1.5 px-3.5 py-1.5 text-xs font-bold rounded-lg transition-colors cursor-pointer ${
                    activeTab === 'companies'
                      ? 'bg-white text-slate-900 shadow-2xs'
                      : 'text-slate-600 hover:text-slate-900'
                  }`}
                >
                  <Building2 className="w-3.5 h-3.5 text-emerald-600" />
                  <span>Empresas</span>
                  <span className="px-1.5 py-0.2 rounded-md text-[10px] font-mono tabular-nums bg-slate-100 text-slate-700">
                    {companies.length}
                  </span>
                </button>
              </div>

              <div className="items-center gap-3 font-semibold text-[11px] text-slate-500 shrink-0 hidden sm:flex">
                <span className="text-emerald-700">{activeUsersCount} ativos</span>
                <span>•</span>
                <span className="text-purple-700">{superUsersCount} super users</span>
              </div>
            </div>
          )}

          {/* Feedback alert */}
          {feedback && (
            <div
              className={`mx-6 mt-4 p-3 rounded-xl border flex items-center gap-2 text-xs shrink-0 ${
                feedback.type === 'success'
                  ? 'bg-emerald-50 border-emerald-200 text-emerald-800'
                  : 'bg-rose-50 border-rose-200 text-rose-800'
              }`}
            >
              {feedback.type === 'success' ? (
                <CheckCircle2 className="w-4 h-4 text-emerald-600 shrink-0" />
              ) : (
                <AlertCircle className="w-4 h-4 text-rose-600 shrink-0" />
              )}
              <span>{feedback.message}</span>
            </div>
          )}

          {/* Modal Body */}
          <div className="p-6 overflow-y-auto space-y-5">
            {isSuperUser && activeTab === 'companies' ? (
              <div className="space-y-4">
                {/* Barra de Busca e Botão Nova Empresa */}
                <div className="flex flex-col sm:flex-row items-stretch sm:items-center justify-between gap-3">
                  <div className="relative flex-1">
                    <Search className="w-4 h-4 text-slate-400 absolute left-3 top-1/2 -translate-y-1/2" />
                    <input
                      type="text"
                      value={companySearchQuery}
                      onChange={(e) => setCompanySearchQuery(e.target.value)}
                      placeholder="Buscar empresa por nome, razão social, CNPJ, segmento ou cidade..."
                      className="w-full bg-slate-50 border border-slate-200 focus:bg-white rounded-xl pl-9 pr-8 py-2 text-xs text-slate-900 placeholder-slate-400 focus:outline-none focus:ring-2 focus:ring-purple-500/20 focus:border-purple-500 transition-all"
                    />
                    {companySearchQuery && (
                      <button
                        type="button"
                        onClick={() => setCompanySearchQuery('')}
                        className="absolute right-2.5 top-1/2 -translate-y-1/2 text-slate-400 hover:text-slate-600 p-0.5 cursor-pointer"
                      >
                        <X className="w-3.5 h-3.5" />
                      </button>
                    )}
                  </div>

                  <div className="flex items-center gap-2 shrink-0">
                    <button
                      type="button"
                      onClick={() => fetchCompanies()}
                      disabled={isLoadingCompanies}
                      className="p-2 text-slate-500 hover:text-slate-800 bg-white hover:bg-slate-100 border border-slate-200 rounded-xl transition-colors cursor-pointer"
                      title="Atualizar lista de empresas"
                    >
                      <RefreshCw
                        className={`w-4 h-4 ${
                          isLoadingCompanies ? 'animate-spin text-purple-600' : ''
                        }`}
                      />
                    </button>
                    <button
                      type="button"
                      onClick={handleOpenCreateCompany}
                      className="inline-flex items-center gap-1.5 px-3.5 py-2 text-xs font-bold text-white bg-purple-600 hover:bg-purple-500 rounded-xl transition-colors shadow-xs cursor-pointer"
                    >
                      <Plus className="w-3.5 h-3.5 stroke-[2.5]" />
                      <span>Nova Empresa</span>
                    </button>
                  </div>
                </div>

                {/* Aviso discreto se a tabela public.empresas ainda não foi rodada no Supabase */}
                {companiesTableMissing && !isDemoMode && (
                  <div className="p-3 bg-amber-50 border border-amber-200 rounded-xl flex items-start gap-2 text-xs text-amber-900">
                    <Info className="w-4 h-4 text-amber-600 shrink-0 mt-0.5" />
                    <span>
                      A tabela <code className="font-mono font-semibold">public.empresas</code> ainda não existe no seu projeto Supabase. Seus cadastros estão funcionando normalmente neste navegador; para sincronizar entre dispositivos, execute o script SQL atualizado em{' '}
                      <strong>Configurações &gt; Script SQL</strong>.
                    </span>
                  </div>
                )}

                {/* Lista de Empresas */}
                {filteredCompanies.length === 0 ? (
                  <div className="py-12 text-center border border-dashed border-slate-200 rounded-2xl bg-slate-50/50">
                    <Building2 className="w-8 h-8 text-slate-300 mx-auto mb-2" />
                    <p className="text-sm font-bold text-slate-700">
                      Nenhuma empresa encontrada
                    </p>
                    <p className="text-xs text-slate-500 mt-0.5 mb-4">
                      Cadastre as empresas clientes para vincular vendedores e isolar cada carteira.
                    </p>
                    <button
                      type="button"
                      onClick={handleOpenCreateCompany}
                      className="inline-flex items-center gap-1.5 px-4 py-2 text-xs font-bold text-white bg-purple-600 hover:bg-purple-500 rounded-xl transition-colors cursor-pointer"
                    >
                      <Plus className="w-3.5 h-3.5" />
                      <span>Cadastrar Primeira Empresa</span>
                    </button>
                  </div>
                ) : (
                  <div className="grid grid-cols-1 md:grid-cols-2 gap-3">
                    {filteredCompanies.map((company) => {
                      const linkedCount = allUsers.filter(
                        (u) =>
                          (u.empresa_nome || '').trim().toLowerCase() ===
                          company.nome.trim().toLowerCase()
                      ).length;
                      const isInactive = company.ativo === false;

                      return (
                        <div
                          key={company.id}
                          className={`p-4 rounded-2xl border transition-all flex flex-col justify-between gap-3 ${
                            isInactive
                              ? 'bg-slate-50 border-slate-200 opacity-75'
                              : 'bg-white border-slate-200/90 hover:border-purple-300 shadow-2xs'
                          }`}
                        >
                          <div className="space-y-2">
                            <div className="flex items-start justify-between gap-2">
                              <div className="min-w-0">
                                <div className="flex items-center gap-1.5 flex-wrap">
                                  <h3 className="text-sm font-bold text-slate-900 truncate">
                                    {company.nome}
                                  </h3>
                                  <span
                                    className={`text-[10px] font-bold px-1.5 py-0.5 rounded-md border ${
                                      isInactive
                                        ? 'bg-slate-100 text-slate-500 border-slate-200'
                                        : 'bg-emerald-50 text-emerald-700 border-emerald-200'
                                    }`}
                                  >
                                    {isInactive ? 'Inativa' : 'Ativa'}
                                  </span>
                                </div>
                                {company.razao_social && (
                                  <p className="text-[11px] text-slate-500 truncate mt-0.5">
                                    {company.razao_social}
                                  </p>
                                )}
                              </div>

                              <button
                                type="button"
                                onClick={() => {
                                  setSearchQuery(company.nome);
                                  setActiveTab('users');
                                }}
                                className="inline-flex items-center gap-1 px-2 py-1 text-[11px] font-semibold text-purple-800 bg-purple-50 hover:bg-purple-100 border border-purple-200/80 rounded-lg transition-colors cursor-pointer shrink-0"
                                title="Ver usuários vinculados a esta empresa"
                              >
                                <Users className="w-3 h-3" />
                                <span className="font-mono tabular-nums">{linkedCount}</span>
                              </button>
                            </div>

                            <div className="flex flex-wrap items-center gap-x-3 gap-y-1 text-[11px] text-slate-600">
                              {company.cnpj && (
                                <span className="inline-flex items-center gap-1 font-mono tabular-nums">
                                  <Hash className="w-3 h-3 text-slate-400" />
                                  {company.cnpj}
                                </span>
                              )}
                              {company.segmento && (
                                <span className="inline-flex items-center gap-1">
                                  <Briefcase className="w-3 h-3 text-slate-400" />
                                  {company.segmento}
                                </span>
                              )}
                              {company.cidade_uf && (
                                <span className="inline-flex items-center gap-1">
                                  <MapPin className="w-3 h-3 text-slate-400" />
                                  {company.cidade_uf}
                                </span>
                              )}
                              {company.telefone && (
                                <span className="inline-flex items-center gap-1">
                                  <Phone className="w-3 h-3 text-slate-400" />
                                  {company.telefone}
                                </span>
                              )}
                              {company.email_contato && (
                                <span className="inline-flex items-center gap-1 font-mono">
                                  <Mail className="w-3 h-3 text-slate-400" />
                                  {company.email_contato}
                                </span>
                              )}
                            </div>
                          </div>

                          <div className="pt-2.5 border-t border-slate-100 flex items-center justify-between gap-2">
                            <button
                              type="button"
                              onClick={() => {
                                setSearchQuery(company.nome);
                                setActiveTab('users');
                              }}
                              className="text-[11px] font-semibold text-purple-700 hover:text-purple-900 hover:underline cursor-pointer"
                            >
                              Ver equipe ({linkedCount})
                            </button>

                            <div className="flex items-center gap-1.5">
                              <button
                                type="button"
                                onClick={() => handleOpenEditCompany(company)}
                                className="inline-flex items-center gap-1 px-2.5 py-1 text-[11px] font-semibold text-slate-700 hover:text-slate-900 bg-slate-100 hover:bg-slate-200/80 rounded-lg transition-colors cursor-pointer"
                              >
                                <Pencil className="w-3 h-3" />
                                <span>Editar</span>
                              </button>
                              <button
                                type="button"
                                onClick={() => setCompanyToDeleteConfirm(company)}
                                className="p-1.5 text-slate-400 hover:text-rose-600 hover:bg-rose-50 rounded-lg transition-colors cursor-pointer"
                                title="Excluir empresa"
                              >
                                <Trash2 className="w-3.5 h-3.5" />
                              </button>
                            </div>
                          </div>
                        </div>
                      );
                    })}
                  </div>
                )}
              </div>
            ) : (
              <>
            {/* Simulação em Modo Demonstração */}
            {isDemoMode && (
              <div className="p-3.5 bg-slate-50 border border-slate-200 rounded-xl">
                <div className="flex items-center justify-between mb-2">
                  <span className="text-xs font-bold text-slate-800 flex items-center gap-1.5">
                    <Sparkles className="w-3.5 h-3.5 text-amber-600" />
                    Testar Painel como Outro Papel (Modo Demonstração):
                  </span>
                </div>
                <div className="grid grid-cols-2 sm:grid-cols-4 gap-2">
                  {(Object.keys(USER_ROLES) as UserRole[]).map((r) => (
                    <button
                      key={r}
                      type="button"
                      onClick={() => setDemoRole(r)}
                      className={`px-2.5 py-1.5 text-xs font-semibold rounded-lg border text-center transition-colors cursor-pointer ${
                        userProfile?.role === r
                          ? 'bg-purple-600 text-white border-purple-600 shadow-2xs'
                          : 'bg-white text-slate-700 border-slate-200 hover:bg-slate-100'
                      }`}
                    >
                      {USER_ROLES[r].label.split(' ')[0]}
                    </button>
                  ))}
                </div>
              </div>
            )}

            {/* Barra de Busca, Filtros e Botão Adicionar Usuário */}
            <div className="flex flex-col sm:flex-row items-stretch sm:items-center justify-between gap-3">
              {/* Campo de Busca em Tempo Real */}
              <div className="relative flex-1">
                <Search className="w-4 h-4 text-slate-400 absolute left-3 top-1/2 -translate-y-1/2" />
                <input
                  type="text"
                  value={searchQuery}
                  onChange={(e) => setSearchQuery(e.target.value)}
                  placeholder="Filtrar por nome, e-mail, cargo ou setor..."
                  className="w-full bg-slate-50 border border-slate-200 focus:bg-white rounded-xl pl-9 pr-8 py-2 text-xs text-slate-900 placeholder-slate-400 focus:outline-none focus:ring-2 focus:ring-purple-500/20 focus:border-purple-500 transition-all"
                />
                {searchQuery && (
                  <button
                    type="button"
                    onClick={() => setSearchQuery('')}
                    className="absolute right-2.5 top-1/2 -translate-y-1/2 text-slate-400 hover:text-slate-600 p-0.5 cursor-pointer"
                  >
                    <X className="w-3.5 h-3.5" />
                  </button>
                )}
              </div>

              {/* Botões de Ação Direta: Atualizar & Adicionar Usuário */}
              <div className="flex items-center gap-2 shrink-0">
                <button
                  type="button"
                  onClick={() => fetchAllUsers()}
                  disabled={isLoadingUsers}
                  className="p-2 text-slate-500 hover:text-slate-800 bg-white hover:bg-slate-100 border border-slate-200 rounded-xl transition-colors cursor-pointer"
                  title="Atualizar lista de usuários"
                >
                  <RefreshCw className={`w-4 h-4 ${isLoadingUsers ? 'animate-spin text-purple-600' : ''}`} />
                </button>

                {isSuperUser && (
                  <button
                    type="button"
                    onClick={handleOpenCreateUser}
                    className="flex items-center gap-1.5 px-3.5 py-2 text-xs font-bold text-white bg-purple-600 hover:bg-purple-500 rounded-xl transition-all shadow-xs cursor-pointer hover:shadow-sm"
                  >
                    <Plus className="w-3.5 h-3.5 stroke-[2.5]" />
                    <span>Novo Usuário</span>
                  </button>
                )}
              </div>
            </div>

            {/* Filtros por Papel e Status */}
            <div className="flex flex-wrap items-center justify-between gap-2 pt-1 border-t border-slate-100">
              <div className="flex flex-wrap items-center gap-1.5 text-xs">
                <span className="text-[11px] font-semibold text-slate-400 mr-1">Papel:</span>
                <button
                  type="button"
                  onClick={() => setSelectedRoleFilter('all')}
                  className={`px-2 py-1 rounded-lg text-xs font-semibold transition-colors cursor-pointer ${
                    selectedRoleFilter === 'all'
                      ? 'bg-slate-800 text-white shadow-2xs'
                      : 'bg-slate-100 text-slate-600 hover:bg-slate-200/80'
                  }`}
                >
                  Todos ({allUsers.length})
                </button>
                {(Object.keys(USER_ROLES) as UserRole[]).map((r) => {
                  const count = allUsers.filter((u) => u.role === r).length;
                  return (
                    <button
                      key={r}
                      type="button"
                      onClick={() => setSelectedRoleFilter(r)}
                      className={`px-2 py-1 rounded-lg text-xs font-semibold transition-colors cursor-pointer ${
                        selectedRoleFilter === r
                          ? 'bg-purple-600 text-white shadow-2xs'
                          : 'bg-slate-100 text-slate-600 hover:bg-slate-200/80'
                      }`}
                    >
                      {USER_ROLES[r].label.split(' ')[0]} ({count})
                    </button>
                  );
                })}
              </div>

              {/* Filtro Status */}
              <div className="flex items-center gap-1 text-xs">
                <button
                  type="button"
                  onClick={() => setSelectedStatusFilter('all')}
                  className={`px-2 py-0.5 rounded text-[11px] font-medium cursor-pointer ${
                    selectedStatusFilter === 'all' ? 'bg-slate-200 text-slate-800' : 'text-slate-500 hover:text-slate-800'
                  }`}
                >
                  Todos
                </button>
                <button
                  type="button"
                  onClick={() => setSelectedStatusFilter('active')}
                  className={`px-2 py-0.5 rounded text-[11px] font-medium cursor-pointer ${
                    selectedStatusFilter === 'active' ? 'bg-emerald-100 text-emerald-800' : 'text-slate-500 hover:text-slate-800'
                  }`}
                >
                  Ativos ({activeUsersCount})
                </button>
                {pendingUsersCount > 0 && (
                  <button
                    type="button"
                    onClick={() => setSelectedStatusFilter('pending')}
                    className={`px-2 py-0.5 rounded text-[11px] font-bold cursor-pointer flex items-center gap-1 ${
                      selectedStatusFilter === 'pending'
                        ? 'bg-amber-500 text-white shadow-2xs'
                        : 'bg-amber-100 text-amber-900 hover:bg-amber-200'
                    }`}
                  >
                    <span>Pendentes</span>
                    <span className="bg-amber-600 text-white px-1 py-0.2 rounded-full text-[9px]">
                      {pendingUsersCount}
                    </span>
                  </button>
                )}
                <button
                  type="button"
                  onClick={() => setSelectedStatusFilter('inactive')}
                  className={`px-2 py-0.5 rounded text-[11px] font-medium cursor-pointer ${
                    selectedStatusFilter === 'inactive' ? 'bg-rose-100 text-rose-800' : 'text-slate-500 hover:text-slate-800'
                  }`}
                >
                  Inativos
                </button>
              </div>
            </div>

            {/* Lista de Usuários */}
            <div>
              <div className="flex items-center justify-between mb-2.5">
                <h3 className="text-xs font-bold uppercase tracking-wider text-slate-500 flex items-center gap-1.5">
                  <Users className="w-3.5 h-3.5" />
                  Membros Cadastrados ({filteredUsers.length} de {allUsers.length})
                </h3>
              </div>

              {isLoadingUsers ? (
                <div className="p-12 flex flex-col items-center justify-center text-slate-400 gap-2 border border-slate-200 rounded-xl">
                  <Loader2 className="w-6 h-6 animate-spin text-purple-600" />
                  <span className="text-xs">Carregando lista de usuários...</span>
                </div>
              ) : filteredUsers.length === 0 ? (
                <div className="p-8 text-center text-xs text-slate-500 bg-slate-50 rounded-xl border border-slate-200">
                  Nenhum usuário encontrado com os filtros selecionados.
                  {searchQuery && (
                    <button
                      type="button"
                      onClick={() => setSearchQuery('')}
                      className="block mx-auto mt-2 text-purple-700 font-semibold underline cursor-pointer"
                    >
                      Limpar filtro de busca
                    </button>
                  )}
                </div>
              ) : (
                <div className="border border-slate-200 rounded-xl overflow-hidden shadow-2xs divide-y divide-slate-100">
                  {filteredUsers.map((u) => {
                    const isCurrentLoggedUser = u.id === user?.id;
                    const currentRoleConfig = USER_ROLES[u.role] || USER_ROLES.vendedor;
                    const isSavingThis = savingUserId === u.id;
                    const isDeletingThis = deletingUserId === u.id;
                    const initials = (u.nome || u.email || 'U')
                      .split(' ')
                      .slice(0, 2)
                      .map((w) => w[0])
                      .join('')
                      .toUpperCase();

                    const isInactive = u.ativo === false;

                    return (
                      <div
                        key={u.id}
                        className={`p-4 transition-colors flex flex-col md:flex-row md:items-center justify-between gap-4 ${
                          isInactive ? 'bg-slate-50/80 opacity-75' : 'bg-white hover:bg-slate-50/70'
                        }`}
                      >
                        {/* Detalhes do Usuário */}
                        <div className="flex items-start gap-3 min-w-0 flex-1">
                          {/* Avatar com status dot */}
                          <div className="relative shrink-0">
                            <div className="w-10 h-10 rounded-xl bg-purple-100 text-purple-800 border border-purple-200 flex items-center justify-center font-bold text-xs shadow-2xs">
                              {initials}
                            </div>
                            <span
                              className={`absolute -bottom-0.5 -right-0.5 w-3 h-3 rounded-full border-2 border-white ${
                                isInactive ? 'bg-rose-500' : 'bg-emerald-500'
                              }`}
                              title={isInactive ? 'Usuário Inativo' : 'Usuário Ativo'}
                            />
                          </div>

                          {/* Info Text */}
                          <div className="flex-1 min-w-0 space-y-1">
                            <div className="flex flex-wrap items-center gap-2">
                              <span className="text-xs font-bold text-slate-900 truncate">
                                {u.nome || u.email.split('@')[0]}
                              </span>
                              {isCurrentLoggedUser && (
                                <span className="text-[10px] bg-purple-100 text-purple-800 px-1.5 py-0.2 rounded-full font-bold border border-purple-200">
                                  Você
                                </span>
                              )}
                              <span className={`text-[10px] px-2 py-0.5 rounded font-semibold border ${currentRoleConfig.badgeClass}`}>
                                {currentRoleConfig.label}
                              </span>
                              {isInactive && (
                                <span className="text-[10px] bg-amber-100 text-amber-900 px-2 py-0.5 rounded font-bold border border-amber-300 animate-pulse">
                                  Pendente de Liberação
                                </span>
                              )}
                            </div>

                            <div className="flex flex-wrap items-center gap-2 text-xs text-slate-500 font-mono truncate">
                              <span>{u.email}</span>
                              <span className="text-slate-300">•</span>
                              {u.empresa_nome ? (
                                <span className="inline-flex items-center gap-1 text-[11px] font-semibold text-purple-900 bg-purple-50 border border-purple-200 px-2 py-0.2 rounded">
                                  <Building className="w-3 h-3 text-purple-600" />
                                  {u.empresa_nome}
                                </span>
                              ) : (
                                <span className="text-[10.5px] font-semibold text-amber-800 bg-amber-50 border border-amber-200 px-1.5 py-0.2 rounded">
                                  Sem empresa vinculada
                                </span>
                              )}
                            </div>

                            {/* Tags: Cargo, Departamento, Telefone */}
                            <div className="flex flex-wrap items-center gap-x-3 gap-y-1 text-[11px] text-slate-500 pt-0.5">
                              {u.cargo && (
                                <span className="inline-flex items-center gap-1">
                                  <Briefcase className="w-3 h-3 text-slate-400" />
                                  {u.cargo}
                                </span>
                              )}
                              {u.departamento && (
                                <span className="inline-flex items-center gap-1">
                                  <Building className="w-3 h-3 text-slate-400" />
                                  {u.departamento}
                                </span>
                              )}
                              {u.telefone && (
                                <a
                                  href={getWhatsAppLink(u.telefone)}
                                  target="_blank"
                                  rel="noopener noreferrer"
                                  className="inline-flex items-center gap-1 text-emerald-700 hover:text-emerald-800 hover:underline"
                                  title="Conversar no WhatsApp"
                                >
                                  <Phone className="w-3 h-3 text-emerald-600" />
                                  {u.telefone}
                                </a>
                              )}
                              {u.created_at && (
                                <span className="text-slate-400">
                                  Registrado: {formatDate(u.created_at)}
                                </span>
                              )}
                            </div>

                            {/* Observações Internas */}
                            {u.observacoes && (
                              <p className="text-[11px] text-slate-500 italic bg-slate-50 p-1.5 rounded-lg border border-slate-100 mt-1 max-w-xl">
                                "{u.observacoes}"
                              </p>
                            )}
                          </div>
                        </div>

                        {/* Ações do Super Usuário: Editar dados, Alterar Papel, Excluir */}
                        <div className="flex items-center gap-2 self-end md:self-center shrink-0">
                          {isSuperUser ? (
                            <>
                              {/* Seletor Rápido de Papel */}
                              <div className="relative">
                                <select
                                  value={u.role}
                                  disabled={isSavingThis}
                                  onChange={(e) =>
                                    handleRoleChange(u.id, e.target.value as UserRole)
                                  }
                                  className="text-xs font-semibold rounded-lg py-1.5 pl-2.5 pr-7 border border-slate-200 bg-white hover:bg-slate-50 text-slate-800 transition-all cursor-pointer focus:outline-none focus:ring-2 focus:ring-purple-400"
                                  title="Alterar Tipo de Usuário"
                                >
                                  {(Object.keys(USER_ROLES) as UserRole[]).map((rKey) => (
                                    <option key={rKey} value={rKey}>
                                      {USER_ROLES[rKey].label}
                                    </option>
                                  ))}
                                </select>
                                {isSavingThis && (
                                  <div className="absolute right-2 top-1/2 -translate-y-1/2">
                                    <Loader2 className="w-3.5 h-3.5 animate-spin text-purple-600" />
                                  </div>
                                )}
                              </div>

                              {/* Botão de Liberação de Acesso ou Edição Completa */}
                              {isInactive ? (
                                <button
                                  type="button"
                                  onClick={() => handleOpenEditUser(u)}
                                  className="flex items-center gap-1.5 px-3 py-1.5 text-xs font-bold text-white bg-emerald-600 hover:bg-emerald-500 rounded-lg transition-colors cursor-pointer shadow-xs whitespace-nowrap"
                                  title="Liberar acesso ao CRM e definir empresa do usuário"
                                >
                                  <UserCheck className="w-3.5 h-3.5" />
                                  <span>Liberar Acesso</span>
                                </button>
                              ) : (
                                <button
                                  type="button"
                                  onClick={() => handleOpenEditUser(u)}
                                  className="flex items-center gap-1 px-2.5 py-1.5 text-xs font-semibold text-slate-700 hover:text-purple-700 bg-slate-50 hover:bg-purple-50 border border-slate-200 hover:border-purple-200 rounded-lg transition-colors cursor-pointer"
                                  title="Editar dados cadastrais, cargo, empresa e status"
                                >
                                  <Pencil className="w-3.5 h-3.5" />
                                  <span>Editar</span>
                                </button>
                              )}

                              {/* Botão de Exclusão (Desabilitado para o próprio usuário ativo) */}
                              {!isCurrentLoggedUser && (
                                <button
                                  type="button"
                                  onClick={() => setUserToDeleteConfirm(u)}
                                  disabled={isDeletingThis}
                                  className="p-1.5 text-slate-400 hover:text-rose-600 hover:bg-rose-50 rounded-lg transition-colors cursor-pointer"
                                  title="Remover usuário da equipe"
                                >
                                  <Trash2 className="w-3.5 h-3.5" />
                                </button>
                              )}
                            </>
                          ) : (
                            <div className={`px-3 py-1 text-xs font-semibold rounded-lg border ${currentRoleConfig.badgeClass}`}>
                              {currentRoleConfig.label}
                            </div>
                          )}
                        </div>
                      </div>
                    );
                  })}
                </div>
              )}
            </div>

            {/* Matriz de Permissões Resumida */}
            <div className="bg-slate-50 border border-slate-200 rounded-xl p-4 space-y-2.5">
              <h4 className="text-xs font-bold text-slate-900 flex items-center gap-1.5">
                <ShieldAlert className="w-3.5 h-3.5 text-purple-600" />
                Matriz de Permissões por Papel:
              </h4>
              <div className="grid grid-cols-1 sm:grid-cols-2 gap-2 text-xs">
                {(Object.keys(USER_ROLES) as UserRole[]).map((roleKey) => {
                  const config = USER_ROLES[roleKey];
                  return (
                    <div
                      key={roleKey}
                      className="p-2.5 bg-white border border-slate-200 rounded-lg space-y-0.5"
                    >
                      <div className="flex items-center justify-between">
                        <span className="font-bold text-slate-900">{config.label}</span>
                        <span className={`text-[10px] px-1.5 py-0.2 rounded font-semibold border ${config.badgeClass}`}>
                          {roleKey}
                        </span>
                      </div>
                      <p className="text-[11px] text-slate-600">
                        {config.description}
                      </p>
                    </div>
                  );
                })}
              </div>
            </div>
              </>
            )}
          </div>

          {/* Footer */}
          <div className="px-6 py-3.5 border-t border-slate-100 flex items-center justify-between bg-slate-50 shrink-0">
            <span className="text-[11.5px] text-slate-500">
              {isSuperUser ? (
                <span className="text-purple-700 font-semibold flex items-center gap-1">
                  <CheckCircle2 className="w-3.5 h-3.5" />
                  Você está operando com privilégios de Super Usuário (Acesso Total de Edição)
                </span>
              ) : (
                <span className="text-slate-500">
                  Somente Super Usuários podem editar dados e papéis dos colaboradores
                </span>
              )}
            </span>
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

      {/* Submodal de Edição / Cadastro de Usuário */}
      <UserEditModal
        isOpen={isEditModalOpen}
        onClose={() => {
          setIsEditModalOpen(false);
          setUserToEdit(null);
        }}
        userToEdit={userToEdit}
      />

      {/* Submodal de Edição / Cadastro de Empresa */}
      <CompanyEditModal
        isOpen={isCompanyEditModalOpen}
        onClose={() => {
          setIsCompanyEditModalOpen(false);
          setCompanyToEdit(null);
        }}
        companyToEdit={companyToEdit}
        onSaved={() => {
          setFeedback({
            type: 'success',
            message: companyToEdit
              ? 'Empresa atualizada com sucesso.'
              : 'Nova empresa cadastrada com sucesso.',
          });
          setTimeout(() => setFeedback(null), 3500);
        }}
      />

      {/* Modal de Confirmação de Exclusão de Usuário */}
      {userToDeleteConfirm && (
        <div className="fixed inset-0 z-70 flex items-center justify-center p-4 bg-slate-900/60 backdrop-blur-xs">
          <div className="bg-white border border-slate-200 rounded-2xl w-full max-w-md p-6 shadow-2xl space-y-4">
            <div className="w-10 h-10 rounded-xl bg-rose-100 text-rose-700 flex items-center justify-center">
              <Trash2 className="w-5 h-5" />
            </div>
            <div>
              <h3 className="text-base font-bold text-slate-900">
                Remover Usuário da Equipe?
              </h3>
              <p className="text-xs text-slate-600 mt-1">
                Tem certeza que deseja remover{' '}
                <strong className="text-slate-900">
                  {userToDeleteConfirm.nome || userToDeleteConfirm.email}
                </strong>? Ele perderá o acesso e as permissões de operador no CRM.
              </p>
            </div>
            <div className="flex items-center justify-end gap-2.5 pt-2">
              <button
                type="button"
                onClick={() => setUserToDeleteConfirm(null)}
                className="px-3.5 py-2 text-xs font-semibold text-slate-700 hover:text-slate-900 bg-slate-100 hover:bg-slate-200 rounded-xl transition-colors cursor-pointer"
              >
                Cancelar
              </button>
              <button
                type="button"
                onClick={handleConfirmDelete}
                disabled={!!deletingUserId}
                className="px-4 py-2 text-xs font-bold text-white bg-rose-600 hover:bg-rose-500 rounded-xl transition-all cursor-pointer flex items-center gap-1.5"
              >
                {deletingUserId ? (
                  <>
                    <Loader2 className="w-3.5 h-3.5 animate-spin" />
                    <span>Removendo...</span>
                  </>
                ) : (
                  <span>Sim, Remover Usuário</span>
                )}
              </button>
            </div>
          </div>
        </div>
      )}

      {/* Modal de Confirmação de Exclusão de Empresa */}
      {companyToDeleteConfirm && (
        <div className="fixed inset-0 z-70 flex items-center justify-center p-4 bg-slate-900/60 backdrop-blur-xs">
          <div className="bg-white border border-slate-200 rounded-2xl w-full max-w-md p-6 shadow-2xl space-y-4">
            <div className="w-10 h-10 rounded-xl bg-rose-100 text-rose-700 flex items-center justify-center">
              <Trash2 className="w-5 h-5" />
            </div>
            <div>
              <h3 className="text-base font-bold text-slate-900">
                Excluir Empresa?
              </h3>
              <p className="text-xs text-slate-600 mt-1">
                Tem certeza que deseja remover{' '}
                <strong className="text-slate-900">{companyToDeleteConfirm.nome}</strong> do cadastro de empresas?
                (Empresas com usuários vinculados não podem ser excluídas até que os usuários sejam movidos.)
              </p>
            </div>
            <div className="flex items-center justify-end gap-2.5 pt-2">
              <button
                type="button"
                onClick={() => setCompanyToDeleteConfirm(null)}
                className="px-3.5 py-2 text-xs font-semibold text-slate-700 hover:text-slate-900 bg-slate-100 hover:bg-slate-200 rounded-xl transition-colors cursor-pointer"
              >
                Cancelar
              </button>
              <button
                type="button"
                onClick={handleConfirmDeleteCompany}
                disabled={!!deletingCompanyId}
                className="px-4 py-2 text-xs font-bold text-white bg-rose-600 hover:bg-rose-500 rounded-xl transition-all cursor-pointer flex items-center gap-1.5"
              >
                {deletingCompanyId ? (
                  <>
                    <Loader2 className="w-3.5 h-3.5 animate-spin" />
                    <span>Excluindo...</span>
                  </>
                ) : (
                  <span>Sim, Excluir Empresa</span>
                )}
              </button>
            </div>
          </div>
        </div>
      )}
    </>
  );
};
