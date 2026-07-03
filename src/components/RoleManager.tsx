import React, { useState } from 'react';
import { 
  Plus, 
  Search, 
  Trash2, 
  ShieldCheck, 
  ChevronRight,
  Settings,
  DollarSign,
  LayoutDashboard,
  Package,
  ShoppingCart,
  FileText,
  Camera,
  Upload,
  BarChart3,
  Globe,
  Table,
  Users,
  UserCircle,
  Truck,
  Car,
  Building,
  Check,
  X,
  Edit2
} from 'lucide-react';
import { AppRole, AppPermissions } from '../types';
import { motion, AnimatePresence } from 'motion/react';

interface RoleManagerProps {
  roles: AppRole[];
  onCreateRole: (role: Omit<AppRole, 'id'>) => Promise<void>;
  onUpdateRole: (id: string, role: Partial<AppRole>) => Promise<void>;
  onDeleteRole: (id: string) => Promise<void>;
  priceTables: { id: string; name: string; color: string }[];
  loading?: boolean;
}

const PERMISSION_LABELS: Record<keyof AppPermissions, { label: string, icon: any }> = {
  dashboard: { label: 'Dashboard', icon: LayoutDashboard },
  estoque: { label: 'Estoque', icon: Package },
  vendas: { label: 'Vendas', icon: ShoppingCart },
  nfe: { label: 'NF-e', icon: FileText },
  fotos: { label: 'Fotos', icon: Camera },
  importar: { label: 'Importar XML', icon: Upload },
  anuncios: { label: 'Anúncios', icon: BarChart3 },
  marketplace: { label: 'Marketplace', icon: Globe },
  tabelas: { label: 'Tabelas', icon: Table },
  financeiro: { label: 'Financeiro', icon: DollarSign },
  financeiro_despesas: { label: 'Financeiro Despesas', icon: DollarSign },
  config: { label: 'Configurações', icon: Settings },
  usuarios: { label: 'Usuários', icon: Users },
  clientes: { label: 'Clientes', icon: UserCircle },
  fornecedores: { label: 'Fornecedores', icon: Truck },
  veiculos: { label: 'Veículos', icon: Car },
  empresas: { label: 'Empresas', icon: Building },
  nfe_emissao: { label: 'Emissão NF-e', icon: FileText }
};

const RoleManager: React.FC<RoleManagerProps> = ({ roles, onCreateRole, onUpdateRole, onDeleteRole, priceTables, loading }) => {
  const [searchTerm, setSearchTerm] = useState('');
  const [isCreating, setIsCreating] = useState(false);
  const [editingRole, setEditingRole] = useState<AppRole | null>(null);
  const [newRole, setNewRole] = useState<Omit<AppRole, 'id' | 'createdAt' | 'updatedAt'>>({
    name: '',
    description: '',
    priceTableId: 'A',
    permissions: {
      dashboard: false, estoque: false, vendas: false, nfe: false, fotos: false,
      importar: false, anuncios: false, marketplace: false, tabelas: false, financeiro: false,
      config: false, usuarios: false, clientes: false, fornecedores: false, veiculos: false,
      empresas: false, nfe_emissao: false, financeiro_despesas: false
    }
  });

  const filteredRoles = roles.filter(role => 
    role.name.toLowerCase().includes(searchTerm.toLowerCase()) ||
    role.description?.toLowerCase().includes(searchTerm.toLowerCase())
  );

  const handleTogglePermission = (key: keyof AppPermissions) => {
    setNewRole(prev => ({
      ...prev,
      permissions: {
        ...prev.permissions,
        [key]: !prev.permissions[key]
      }
    }));
  };

  const handleSave = async () => {
    if (!newRole.name) return;
    await onCreateRole(newRole as any);
    setIsCreating(false);
    setNewRole({
      name: '',
      description: '',
      priceTableId: 'A',
      permissions: {
        dashboard: false, estoque: false, vendas: false, nfe: false, fotos: false,
        importar: false, anuncios: false, marketplace: false, tabelas: false, financeiro: false,
        config: false, usuarios: false, clientes: false, fornecedores: false, veiculos: false,
        empresas: false, nfe_emissao: false, financeiro_despesas: false
      }
    });
  };

  return (
    <div className="space-y-6">
      <div className="flex flex-col md:flex-row md:items-center justify-between gap-4">
        <div>
          <h2 className="text-2xl font-black text-gray-900 uppercase tracking-tight">Funções e Permissões</h2>
          <p className="text-sm font-bold text-gray-400 uppercase tracking-widest mt-1">Configure o acesso do sistema para seus colaboradores</p>
        </div>
        <button
          onClick={() => setIsCreating(true)}
          className="flex items-center justify-center gap-2 px-6 py-3 bg-blue-600 text-white rounded-2xl font-black uppercase text-xs tracking-widest hover:brightness-110 shadow-lg shadow-blue-500/20 transition-all active:scale-95"
        >
          <Plus className="w-4 h-4" />
          Nova Função
        </button>
      </div>

      <div className="bg-white rounded-[40px] border border-gray-100 shadow-sm overflow-hidden">
        <div className="p-6 border-b border-gray-50 bg-gray-50/30">
          <div className="relative max-w-md">
            <Search className="absolute left-4 top-1/2 -translate-y-1/2 w-4 h-4 text-gray-400" />
            <input
              type="text"
              placeholder="BUSCAR FUNÇÃO..."
              className="w-full pl-12 pr-4 py-3 bg-white border border-gray-200 rounded-2xl text-xs font-black uppercase tracking-widest focus:ring-2 focus:ring-blue-500/20 focus:border-blue-500 outline-none transition-all"
              value={searchTerm}
              onChange={(e) => setSearchTerm(e.target.value)}
            />
          </div>
        </div>

        <div className="overflow-x-auto">
          <table className="w-full text-left border-collapse">
            <thead>
              <tr className="bg-gray-50/50">
                <th className="px-8 py-5 text-[10px] font-black text-gray-400 uppercase tracking-widest">Função</th>
                <th className="px-8 py-5 text-[10px] font-black text-gray-400 uppercase tracking-widest text-center">Tabela de Preço</th>
                <th className="px-8 py-5 text-[10px] font-black text-gray-400 uppercase tracking-widest text-center">Permissões</th>
                <th className="px-8 py-5 text-[10px] font-black text-gray-400 uppercase tracking-widest text-right">Ações</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-gray-50">
              {filteredRoles.map((role) => (
                <tr key={role.id} className="group hover:bg-gray-50/50 transition-colors">
                  <td className="px-8 py-6">
                    <div className="flex items-center gap-4">
                      <div className="w-12 h-12 rounded-2xl bg-blue-50 flex items-center justify-center text-blue-600">
                        <ShieldCheck className="w-6 h-6" />
                      </div>
                      <div>
                        <p className="text-sm font-black text-gray-900 uppercase tracking-tight">{role.name}</p>
                        <p className="text-[10px] font-bold text-gray-400 uppercase tracking-widest mt-0.5">{role.description || 'SEM DESCRIÇÃO'}</p>
                      </div>
                    </div>
                  </td>
                  <td className="px-8 py-6 text-center">
                    {role.priceTableId ? (
                      <div className="inline-flex items-center gap-2 px-3 py-1 bg-gray-50 border border-gray-100 rounded-full">
                        <div className={`w-2 h-2 rounded-full ${priceTables.find(t => t.id === role.priceTableId)?.color || 'bg-gray-400'}`} />
                        <span className="text-[10px] font-black text-gray-600 uppercase tracking-widest">
                          {priceTables.find(t => t.id === role.priceTableId)?.name || `Tabela ${role.priceTableId}`}
                        </span>
                      </div>
                    ) : (
                      <span className="text-[10px] font-bold text-gray-300 italic">Padrão (A)</span>
                    )}
                  </td>
                  <td className="px-8 py-6">
                    <div className="flex flex-wrap justify-center gap-1.5 max-w-sm mx-auto">
                      {Object.entries(role.permissions).filter(([_, v]) => v).map(([key]) => (
                        <span key={key} className="px-2 py-1 bg-blue-50 text-blue-600 rounded-lg text-[8px] font-black uppercase tracking-widest">
                          {PERMISSION_LABELS[key as keyof AppPermissions]?.label}
                        </span>
                      ))}
                      {Object.values(role.permissions).every(v => !v) && (
                        <span className="text-[10px] font-bold text-gray-300 italic">Nenhuma permissão</span>
                      )}
                    </div>
                  </td>
                  <td className="px-8 py-6 text-right">
                    <div className="flex justify-end items-center gap-1">
                      <button
                        onClick={() => setEditingRole(role)}
                        className="p-3 text-gray-300 hover:text-blue-600 hover:bg-blue-50 rounded-xl transition-all"
                        title="Editar Função"
                      >
                        <Edit2 className="w-4 h-4" />
                      </button>
                      <button
                        onClick={() => onDeleteRole(role.id)}
                        className="p-3 text-gray-300 hover:text-red-500 hover:bg-red-50 rounded-xl transition-all"
                        title="Excluir Função"
                      >
                        <Trash2 className="w-4 h-4" />
                      </button>
                    </div>
                  </td>
                </tr>
              ))}
              {filteredRoles.length === 0 && (
                <tr>
                  <td colSpan={4} className="px-8 py-20 text-center">
                    <div className="flex flex-col items-center gap-4 max-w-xs mx-auto">
                      <div className="w-20 h-20 rounded-3xl bg-gray-50 flex items-center justify-center text-gray-200">
                        <ShieldCheck className="w-10 h-10" />
                      </div>
                      <div>
                        <p className="text-sm font-black text-gray-400 uppercase tracking-widest">Nenhuma função encontrada</p>
                        <p className="text-[10px] font-bold text-gray-300 uppercase tracking-widest mt-1">Crie uma nova função para começar</p>
                      </div>
                    </div>
                  </td>
                </tr>
              )}
            </tbody>
          </table>
        </div>
      </div>

      <AnimatePresence>
        {isCreating && (
          <div className="fixed inset-0 z-[60] flex items-center justify-center p-4">
            <motion.div
              initial={{ opacity: 0 }}
              animate={{ opacity: 1 }}
              exit={{ opacity: 0 }}
              onClick={() => setIsCreating(false)}
              className="absolute inset-0 bg-gray-900/40 backdrop-blur-sm"
            />
            <motion.div
              initial={{ opacity: 0, scale: 0.95, y: 20 }}
              animate={{ opacity: 1, scale: 1, y: 0 }}
              exit={{ opacity: 0, scale: 0.95, y: 20 }}
              className="relative w-full max-w-2xl bg-white rounded-[40px] shadow-2xl overflow-hidden flex flex-col max-h-[90vh]"
            >
              <div className="p-8 border-b border-gray-100 flex items-center justify-between">
                <div>
                  <h3 className="text-xl font-black text-gray-900 uppercase tracking-tight">CADASTRAR NOVA FUNÇÃO</h3>
                  <p className="text-[10px] font-bold text-gray-400 uppercase tracking-widest mt-1">Defina o nome, permissões e tabela de preço</p>
                </div>
                <button
                  onClick={() => setIsCreating(false)}
                  className="p-3 bg-gray-50 hover:bg-gray-100 rounded-2xl transition-all text-gray-400"
                >
                  <X className="w-5 h-5" />
                </button>
              </div>

              <div className="p-8 overflow-y-auto space-y-8 flex-1">
                <div className="grid grid-cols-1 md:grid-cols-2 gap-6">
                  <div className="space-y-2">
                    <label className="text-[10px] font-black text-gray-400 uppercase tracking-widest ml-1">Nome da Função</label>
                    <input
                      type="text"
                      className="w-full px-5 py-4 bg-gray-50 border border-gray-100 rounded-2xl text-sm font-bold focus:ring-2 focus:ring-blue-500/20 focus:border-blue-500 outline-none transition-all placeholder:text-gray-300"
                      placeholder="EX: VENDEDOR, GERENTE..."
                      value={newRole.name}
                      onChange={(e) => setNewRole({ ...newRole, name: e.target.value.toUpperCase() })}
                    />
                  </div>
                  <div className="space-y-2">
                    <label className="text-[10px] font-black text-gray-400 uppercase tracking-widest ml-1">Tabela de Preço</label>
                    <select
                      className="w-full px-5 py-4 bg-gray-50 border border-gray-100 rounded-2xl text-sm font-bold focus:ring-2 focus:ring-blue-500/20 focus:border-blue-500 outline-none transition-all"
                      value={newRole.priceTableId}
                      onChange={(e) => setNewRole({ ...newRole, priceTableId: e.target.value })}
                    >
                      {priceTables.map(table => (
                        <option key={table.id} value={table.id}>
                          {table.id} - {table.name}
                        </option>
                      ))}
                    </select>
                  </div>
                </div>

                <div className="space-y-2">
                  <label className="text-[10px] font-black text-gray-400 uppercase tracking-widest ml-1">Descrição</label>
                  <input
                    type="text"
                    className="w-full px-5 py-4 bg-gray-50 border border-gray-100 rounded-2xl text-sm font-bold focus:ring-2 focus:ring-blue-500/20 focus:border-blue-500 outline-none transition-all placeholder:text-gray-300"
                    placeholder="EX: ACESSO TOTAL ÀS VENDAS"
                    value={newRole.description}
                    onChange={(e) => setNewRole({ ...newRole, description: e.target.value.toUpperCase() })}
                  />
                </div>

                <div className="space-y-4">
                  <h4 className="text-[10px] font-black text-gray-900 uppercase tracking-widest flex items-center gap-2">
                    <ShieldCheck className="w-4 h-4 text-blue-500" />
                    Mapeamento de Permissões
                  </h4>
                  <div className="grid grid-cols-2 sm:grid-cols-3 gap-3">
                    {(Object.keys(PERMISSION_LABELS) as Array<keyof AppPermissions>).map((key) => {
                      const Icon = PERMISSION_LABELS[key].icon;
                      const isActive = newRole.permissions[key];
                      return (
                        <button
                          key={key}
                          type="button"
                          onClick={() => handleTogglePermission(key)}
                          className={`flex items-center gap-3 p-4 rounded-3xl border transition-all text-left ${
                            isActive 
                              ? 'bg-blue-600 border-blue-600 text-white shadow-lg shadow-blue-500/20' 
                              : 'bg-white border-gray-100 text-gray-400 hover:border-blue-200'
                          }`}
                        >
                          <Icon className={`w-5 h-5 ${isActive ? 'text-white' : 'text-gray-400'}`} />
                          <span className={`text-[10px] font-black uppercase tracking-widest ${isActive ? 'text-white' : 'text-gray-500'}`}>
                            {PERMISSION_LABELS[key].label}
                          </span>
                          {isActive && <Check className="w-4 h-4 ml-auto" />}
                        </button>
                      );
                    })}
                  </div>
                </div>
              </div>

              <div className="p-8 border-t border-gray-100 flex gap-4 bg-gray-50/50">
                <button
                  type="button"
                  onClick={() => setIsCreating(false)}
                  className="flex-1 px-8 py-4 bg-white border border-gray-200 text-gray-500 rounded-2xl font-black uppercase text-xs tracking-widest hover:bg-gray-100 transition-all active:scale-95"
                >
                  Cancelar
                </button>
                <button
                  type="button"
                  onClick={handleSave}
                  disabled={!newRole.name || loading}
                  className="flex-1 px-8 py-4 bg-blue-600 text-white rounded-2xl font-black uppercase text-xs tracking-widest hover:brightness-110 shadow-lg shadow-blue-500/20 transition-all active:scale-95 disabled:opacity-50"
                >
                  {loading ? 'SALVANDO...' : 'SALVAR FUNÇÃO'}
                </button>
              </div>
            </motion.div>
          </div>
        )}
      </AnimatePresence>

      <AnimatePresence>
        {editingRole && (
          <div className="fixed inset-0 z-[60] flex items-center justify-center p-4">
            <motion.div
              initial={{ opacity: 0 }}
              animate={{ opacity: 1 }}
              exit={{ opacity: 0 }}
              onClick={() => setEditingRole(null)}
              className="absolute inset-0 bg-gray-900/40 backdrop-blur-sm"
            />
            <motion.div
              initial={{ opacity: 0, scale: 0.95, y: 20 }}
              animate={{ opacity: 1, scale: 1, y: 0 }}
              exit={{ opacity: 0, scale: 0.95, y: 20 }}
              className="relative w-full max-w-2xl bg-white rounded-[40px] shadow-2xl overflow-hidden flex flex-col max-h-[90vh]"
            >
              <div className="p-8 border-b border-gray-100 flex items-center justify-between">
                <div>
                  <h3 className="text-xl font-black text-gray-900 uppercase tracking-tight">EDITAR FUNÇÃO</h3>
                  <p className="text-[10px] font-bold text-gray-400 uppercase tracking-widest mt-1">Altere o nome, permissões e tabela de preço da função</p>
                </div>
                <button
                  onClick={() => setEditingRole(null)}
                  className="p-3 bg-gray-50 hover:bg-gray-100 rounded-2xl transition-all text-gray-400"
                >
                  <X className="w-5 h-5" />
                </button>
              </div>

              <div className="p-8 overflow-y-auto space-y-8 flex-1">
                <div className="grid grid-cols-1 md:grid-cols-2 gap-6">
                  <div className="space-y-2">
                    <label className="text-[10px] font-black text-gray-400 uppercase tracking-widest ml-1">Nome da Função</label>
                    <input
                      type="text"
                      className="w-full px-5 py-4 bg-gray-50 border border-gray-100 rounded-2xl text-sm font-bold focus:ring-2 focus:ring-blue-500/20 focus:border-blue-500 outline-none transition-all placeholder:text-gray-300"
                      placeholder="EX: VENDEDOR, GERENTE..."
                      value={editingRole.name}
                      onChange={(e) => setEditingRole({ ...editingRole, name: e.target.value.toUpperCase() })}
                    />
                  </div>
                  <div className="space-y-2">
                    <label className="text-[10px] font-black text-gray-400 uppercase tracking-widest ml-1">Tabela de Preço</label>
                    <select
                      className="w-full px-5 py-4 bg-gray-50 border border-gray-100 rounded-2xl text-sm font-bold focus:ring-2 focus:ring-blue-500/20 focus:border-blue-500 outline-none transition-all"
                      value={editingRole.priceTableId || 'A'}
                      onChange={(e) => setEditingRole({ ...editingRole, priceTableId: e.target.value })}
                    >
                      {priceTables.map(table => (
                        <option key={table.id} value={table.id}>
                          {table.id} - {table.name}
                        </option>
                      ))}
                    </select>
                  </div>
                </div>

                <div className="space-y-2">
                  <label className="text-[10px] font-black text-gray-400 uppercase tracking-widest ml-1">Descrição</label>
                  <input
                    type="text"
                    className="w-full px-5 py-4 bg-gray-50 border border-gray-100 rounded-2xl text-sm font-bold focus:ring-2 focus:ring-blue-500/20 focus:border-blue-500 outline-none transition-all placeholder:text-gray-300"
                    placeholder="EX: ACESSO TOTAL ÀS VENDAS"
                    value={editingRole.description || ''}
                    onChange={(e) => setEditingRole({ ...editingRole, description: e.target.value.toUpperCase() })}
                  />
                </div>

                <div className="space-y-4">
                  <h4 className="text-[10px] font-black text-gray-900 uppercase tracking-widest flex items-center gap-2">
                    <ShieldCheck className="w-4 h-4 text-blue-500" />
                    Mapeamento de Permissões
                  </h4>
                  <div className="grid grid-cols-2 sm:grid-cols-3 gap-3">
                    {(Object.keys(PERMISSION_LABELS) as Array<keyof AppPermissions>).map((key) => {
                      const Icon = PERMISSION_LABELS[key].icon;
                      const isActive = editingRole.permissions?.[key];
                      return (
                        <button
                          key={key}
                          type="button"
                          onClick={() => {
                            setEditingRole({
                              ...editingRole,
                              permissions: {
                                ...editingRole.permissions,
                                [key]: !editingRole.permissions?.[key]
                              }
                            });
                          }}
                          className={`flex items-center gap-3 p-4 rounded-3xl border transition-all text-left ${
                            isActive 
                              ? 'bg-blue-600 border-blue-600 text-white shadow-lg shadow-blue-500/20' 
                              : 'bg-white border-gray-100 text-gray-400 hover:border-blue-200'
                          }`}
                        >
                          <Icon className={`w-5 h-5 ${isActive ? 'text-white' : 'text-gray-400'}`} />
                          <span className={`text-[10px] font-black uppercase tracking-widest ${isActive ? 'text-white' : 'text-gray-500'}`}>
                            {PERMISSION_LABELS[key].label}
                          </span>
                          {isActive && <Check className="w-4 h-4 ml-auto" />}
                        </button>
                      );
                    })}
                  </div>
                </div>
              </div>

              <div className="p-8 border-t border-gray-100 flex gap-4 bg-gray-50/50">
                <button
                  type="button"
                  onClick={() => setEditingRole(null)}
                  className="flex-1 px-8 py-4 bg-white border border-gray-200 text-gray-500 rounded-2xl font-black uppercase text-xs tracking-widest hover:bg-gray-100 transition-all active:scale-95"
                >
                  Cancelar
                </button>
                <button
                  type="button"
                  onClick={async () => {
                    await onUpdateRole(editingRole.id, {
                      name: editingRole.name,
                      description: editingRole.description,
                      priceTableId: editingRole.priceTableId,
                      permissions: editingRole.permissions
                    });
                    setEditingRole(null);
                  }}
                  disabled={!editingRole.name || loading}
                  className="flex-1 px-8 py-4 bg-blue-600 text-white rounded-2xl font-black uppercase text-xs tracking-widest hover:brightness-110 shadow-lg shadow-blue-500/20 transition-all active:scale-95 disabled:opacity-50"
                >
                  {loading ? 'SALVANDO...' : 'SALVAR ALTERAÇÕES'}
                </button>
              </div>
            </motion.div>
          </div>
        )}
      </AnimatePresence>
    </div>
  );
};

export default RoleManager;
