import React, { useState } from 'react';
import { motion, AnimatePresence } from 'motion/react';
import { 
  Plus, 
  Search, 
  Edit2, 
  Trash2, 
  X, 
  Save, 
  MapPin, 
  Phone, 
  User, 
  Truck, 
  Car, 
  Calendar,
  Building,
  Check
} from 'lucide-react';
import { Customer, Supplier, Vehicle } from '../types';
import { cn } from '../lib/utils';

interface RegistrationsManagerProps {
  type: 'clientes' | 'fornecedores' | 'veiculos' | 'empresas';
  data: any[];
  onSave: (data: any) => Promise<void>;
  onDelete: (id: string) => Promise<void>;
  isSpecialAuth: boolean;
}

const RegistrationsManager: React.FC<RegistrationsManagerProps> = ({
  type,
  data,
  onSave,
  onDelete,
  isSpecialAuth
}) => {
  const [searchTerm, setSearchTerm] = useState('');
  const [isModalOpen, setIsModalOpen] = useState(false);
  const [editingItem, setEditingItem] = useState<any>(null);
  const [formData, setFormData] = useState<any>({});
  const [isSaving, setIsSaving] = useState(false);

  const filteredData = data.filter(item => {
    const search = searchTerm.toLowerCase();
    if (type === 'veiculos') {
      return (item.manufacturer?.toLowerCase().includes(search)) || 
             (item.model?.toLowerCase().includes(search));
    }
    if (type === 'empresas') {
      return (item.razaoSocial?.toLowerCase().includes(search)) ||
             (item.nomeFantasia?.toLowerCase().includes(search)) ||
             (item.cnpj?.toLowerCase().includes(search));
    }
    return item.name?.toLowerCase().includes(search);
  });

  const handleOpenModal = (item?: any) => {
    if (item) {
      setEditingItem(item);
      setFormData(item);
    } else {
      setEditingItem(null);
      if (type === 'veiculos') {
        setFormData({
          manufacturer: '',
          model: '',
          startYear: '',
          endYear: '',
          notes: ''
        });
      } else if (type === 'empresas') {
        setFormData({
          type: 'matriz',
          razaoSocial: '',
          nomeFantasia: '',
          cnpj: '',
          ie: '',
          im: '',
          regimeTributario: 'Simples Nacional',
          email: '',
          phone: '',
          zipCode: '',
          street: '',
          number: '',
          complement: '',
          neighborhood: '',
          city: '',
          state: ''
        });
      } else {
        setFormData({
          name: '',
          address: '',
          phone: ''
        });
      }
    }
    setIsModalOpen(true);
  };

  const handleSave = async (e: React.FormEvent) => {
    e.preventDefault();
    if (type === 'empresas') {
      if (!formData.razaoSocial || !formData.cnpj) {
        alert('Razão Social e CNPJ são obrigatórios');
        return;
      }
    } else if (type !== 'veiculos' && !formData.name) {
      alert('Nome é obrigatório');
      return;
    } else if (type === 'veiculos' && (!formData.manufacturer || !formData.model)) {
      alert('Montadora e Veículo são obrigatórios');
      return;
    }

    if (!isSpecialAuth) {
      alert('Modo demonstração: Ação bloqueada.');
      return;
    }

    try {
      setIsSaving(true);
      await onSave(formData);
      setIsModalOpen(false);
    } catch (error) {
      console.error('Error saving:', error);
    } finally {
      setIsSaving(false);
    }
  };

  const getTitle = () => {
    if (type === 'clientes') return 'Clientes';
    if (type === 'fornecedores') return 'Fornecedores';
    if (type === 'empresas') return 'Empresas';
    return 'Veículos';
  };

  const getIcon = (itemType: string) => {
    if (itemType === 'clientes') return <User className="w-5 h-5" />;
    if (itemType === 'fornecedores') return <Truck className="w-5 h-5" />;
    if (itemType === 'empresas') return <Building className="w-5 h-5" />;
    return <Car className="w-5 h-5" />;
  };

  return (
    <div className="space-y-6">
      <div className="flex flex-col md:flex-row md:items-center justify-between gap-4">
        <div>
          <h2 className="text-3xl font-black text-gray-900 uppercase tracking-tight italic">{getTitle()}</h2>
          <p className="text-sm font-bold text-gray-400 uppercase tracking-widest">Gestão de {getTitle().toLowerCase()}</p>
        </div>
        <button
          onClick={() => handleOpenModal()}
          className="flex items-center justify-center gap-2 px-6 py-3 bg-accent text-white rounded-2xl font-black uppercase text-[10px] tracking-widest shadow-xl shadow-accent/20 hover:brightness-110 transition-all active:scale-95"
        >
          <Plus className="w-4 h-4" />
          Novo Registro
        </button>
      </div>

      {/* SearchBar */}
      <div className="bg-white p-4 rounded-[2rem] border border-gray-100 shadow-xl flex flex-col md:flex-row gap-4 items-center">
        <div className="flex-1 relative w-full">
          <div className="absolute inset-y-0 left-0 pl-4 flex items-center pointer-events-none">
            <Search className="w-4 h-4 text-gray-400" />
          </div>
          <input
            type="text"
            placeholder="Buscar..."
            className="w-full pl-11 pr-4 py-3 bg-gray-50 border border-gray-100 rounded-2xl text-sm font-bold focus:ring-2 focus:ring-accent/20 focus:border-accent outline-none transition-all placeholder:text-gray-400 uppercase italic"
            value={searchTerm}
            onChange={(e) => setSearchTerm(e.target.value)}
          />
        </div>
      </div>

      {/* Table/List */}
      <div className="bg-white rounded-[2.5rem] border border-gray-100 shadow-2xl overflow-hidden">
        <div className="overflow-x-auto">
          <table className="w-full text-left border-collapse">
            <thead>
              <tr className="bg-gray-50/50">
                <th className="py-5 px-8 text-[10px] font-black text-gray-400 uppercase tracking-widest border-b border-gray-50">Registro</th>
                {type === 'veiculos' ? (
                  <>
                    <th className="py-5 px-8 text-[10px] font-black text-gray-400 uppercase tracking-widest border-b border-gray-50 text-center">Montadora</th>
                    <th className="py-5 px-8 text-[10px] font-black text-gray-400 uppercase tracking-widest border-b border-gray-50 text-center">Anos</th>
                  </>
                ) : type === 'empresas' ? (
                  <>
                    <th className="py-5 px-8 text-[10px] font-black text-gray-400 uppercase tracking-widest border-b border-gray-50 text-center">Tipo</th>
                    <th className="py-5 px-8 text-[10px] font-black text-gray-400 uppercase tracking-widest border-b border-gray-50">CNPJ / IE</th>
                    <th className="py-5 px-8 text-[10px] font-black text-gray-400 uppercase tracking-widest border-b border-gray-50">Localidade</th>
                  </>
                ) : (
                  <>
                    <th className="py-5 px-8 text-[10px] font-black text-gray-400 uppercase tracking-widest border-b border-gray-50">Contato</th>
                    <th className="py-5 px-8 text-[10px] font-black text-gray-400 uppercase tracking-widest border-b border-gray-50">Endereço</th>
                  </>
                )}
                <th className="py-5 px-8 text-[10px] font-black text-gray-400 uppercase tracking-widest border-b border-gray-50 text-right">Ações</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-gray-50">
              {filteredData.length === 0 ? (
                <tr>
                  <td colSpan={10} className="py-20 text-center">
                    <p className="text-sm font-bold text-gray-400 uppercase tracking-widest italic">Nenhum registro encontrado</p>
                  </td>
                </tr>
              ) : (
                filteredData.map((item) => (
                  <tr key={item.id} className="hover:bg-gray-50/50 transition-colors group">
                    <td className="py-5 px-8">
                      <div className="flex items-center gap-4">
                        <div className={cn(
                          "w-12 h-12 rounded-2xl flex items-center justify-center transition-all group-hover:scale-110 shadow-lg",
                          type === 'clientes' ? "bg-blue-50 text-blue-500 shadow-blue-500/10" : 
                          type === 'fornecedores' ? "bg-emerald-50 text-emerald-500 shadow-emerald-500/10" :
                          type === 'empresas' ? "bg-amber-50 text-amber-500 shadow-amber-500/10" :
                          "bg-purple-50 text-purple-500 shadow-purple-500/10"
                        )}>
                          {getIcon(type)}
                        </div>
                        <div>
                          <p className="text-sm font-black text-gray-900 uppercase italic">
                            {type === 'veiculos' ? item.model : type === 'empresas' ? item.razaoSocial : item.name}
                          </p>
                          {type === 'veiculos' && item.notes && (
                            <p className="text-[9px] font-bold text-accent uppercase tracking-widest mt-0.5 line-clamp-1 max-w-[200px]">
                              Obs: {item.notes}
                            </p>
                          )}
                          {type === 'empresas' && item.nomeFantasia && (
                            <p className="text-[10px] font-bold text-gray-400 uppercase tracking-widest leading-tight">
                              {item.nomeFantasia}
                            </p>
                          )}
                          <p className="text-[10px] font-bold text-gray-400 uppercase tracking-widest">ID: {item.id.slice(0, 6)}</p>
                        </div>
                      </div>
                    </td>
                    {type === 'veiculos' ? (
                      <>
                        <td className="py-5 px-8 text-sm font-bold text-gray-500 text-center uppercase tracking-widest">
                          {item.manufacturer}
                        </td>
                        <td className="py-5 px-8 text-sm font-bold text-gray-500 text-center uppercase tracking-widest">
                          {item.startYear} — {item.endYear || 'Atual'}
                        </td>
                      </>
                    ) : type === 'empresas' ? (
                      <>
                        <td className="py-5 px-8 text-center">
                          <span className={cn(
                            "px-3 py-1.5 rounded-full text-[9px] font-black uppercase tracking-wider shadow-sm",
                            item.type === 'matriz' ? "bg-amber-50 text-amber-600 border border-amber-200" : "bg-teal-50 text-teal-600 border border-teal-200"
                          )}>
                            {item.type}
                          </span>
                        </td>
                        <td className="py-5 px-8 text-sm font-bold text-gray-500 uppercase tracking-widest">
                          <div>CNPJ: {item.cnpj || '-'}</div>
                          {item.ie && <div className="text-[10px] text-gray-400">IE: {item.ie}</div>}
                        </td>
                        <td className="py-5 px-8 text-sm font-bold text-gray-500 uppercase tracking-widest">
                          <div>{item.city || '-'} — {item.state || '-'}</div>
                          {item.phone && <div className="text-[10px] text-gray-400">FONE: {item.phone}</div>}
                        </td>
                      </>
                    ) : (
                      <>
                        <td className="py-5 px-8">
                          <div className="flex items-center gap-2 text-sm font-bold text-gray-500 uppercase tracking-widest">
                            <Phone className="w-3 h-3 text-gray-400" />
                            {item.phone || '-'}
                          </div>
                        </td>
                        <td className="py-5 px-8">
                          <div className="flex items-center gap-2 text-sm font-bold text-gray-500 uppercase tracking-widest max-w-[200px] truncate">
                            <MapPin className="w-3 h-3 text-gray-400" />
                            {item.address || '-'}
                          </div>
                        </td>
                      </>
                    )}
                    <td className="py-5 px-8">
                      <div className="flex items-center justify-end gap-2">
                        <button
                          onClick={() => handleOpenModal(item)}
                          className="p-3 bg-white border border-gray-100 text-gray-400 hover:text-blue-500 hover:bg-blue-50 transition-all rounded-xl shadow-sm"
                        >
                          <Edit2 className="w-4 h-4" />
                        </button>
                        <button
                          onClick={() => onDelete(item.id)}
                          className="p-3 bg-white border border-gray-100 text-gray-400 hover:text-red-500 hover:bg-red-50 transition-all rounded-xl shadow-sm"
                        >
                          <Trash2 className="w-4 h-4" />
                        </button>
                      </div>
                    </td>
                  </tr>
                ))
              )}
            </tbody>
          </table>
        </div>
      </div>

      {/* Modal */}
      <AnimatePresence>
        {isModalOpen && (
          <div className="fixed inset-0 z-[200] flex items-center justify-center p-4 bg-black/60 backdrop-blur-sm">
            <motion.div
              initial={{ opacity: 0, scale: 0.95, y: 20 }}
              animate={{ opacity: 1, scale: 1, y: 0 }}
              exit={{ opacity: 0, scale: 0.95, y: 20 }}
              className={cn(
                "bg-white rounded-[2.5rem] shadow-2xl w-full overflow-hidden border border-gray-100 transition-all duration-300",
                type === 'empresas' ? "max-w-3xl" : "max-w-lg"
              )}
            >
              <div className="p-8 border-b border-gray-50 flex items-center justify-between">
                <div className="flex items-center gap-4">
                  <div className={cn(
                    "w-12 h-12 rounded-2xl flex items-center justify-center shadow-lg",
                    type === 'clientes' ? "bg-blue-50 text-blue-500 shadow-blue-500/10" : 
                    type === 'fornecedores' ? "bg-emerald-50 text-emerald-500 shadow-emerald-500/10" :
                    type === 'empresas' ? "bg-amber-50 text-amber-500 shadow-amber-500/10" :
                    "bg-purple-50 text-purple-500 shadow-purple-500/10"
                  )}>
                    {getIcon(type)}
                  </div>
                  <div>
                    <h3 className="text-2xl font-black text-gray-900 uppercase tracking-tight italic">
                      {editingItem ? 'Editar' : 'Novo'} {getTitle().slice(0, -1)}
                    </h3>
                  </div>
                </div>
                <button type="button" onClick={() => setIsModalOpen(false)} className="p-2 hover:bg-gray-50 rounded-xl transition-colors">
                  <X className="w-6 h-6 text-gray-400" />
                </button>
              </div>

              <form onSubmit={handleSave} className="p-8 space-y-6 max-h-[75vh] overflow-y-auto">
                {type === 'veiculos' ? (
                  <>
                    <div className="space-y-4">
                      <div className="space-y-1.5">
                        <label className="text-[10px] font-black text-gray-400 uppercase tracking-widest ml-1">Montadora</label>
                        <div className="relative group">
                          <div className="absolute inset-y-0 left-0 pl-4 flex items-center pointer-events-none">
                            <Building className="w-4 h-4 text-gray-400 group-focus-within:text-accent transition-colors" />
                          </div>
                          <input
                            type="text"
                            required
                            className="w-full pl-11 pr-4 py-3.5 bg-gray-50 border border-gray-100 rounded-2xl text-sm font-bold focus:ring-2 focus:ring-accent/20 focus:border-accent outline-none transition-all placeholder:text-gray-300"
                            placeholder="Ex: Toyota"
                            value={formData.manufacturer || ''}
                            onChange={(e) => setFormData({ ...formData, manufacturer: e.target.value })}
                          />
                        </div>
                      </div>
                      <div className="space-y-1.5">
                        <label className="text-[10px] font-black text-gray-400 uppercase tracking-widest ml-1">Veículo</label>
                        <div className="relative group">
                          <div className="absolute inset-y-0 left-0 pl-4 flex items-center pointer-events-none">
                            <Car className="w-4 h-4 text-gray-400 group-focus-within:text-accent transition-colors" />
                          </div>
                          <input
                            type="text"
                            required
                            className="w-full pl-11 pr-4 py-3.5 bg-gray-50 border border-gray-100 rounded-2xl text-sm font-bold focus:ring-2 focus:ring-accent/20 focus:border-accent outline-none transition-all placeholder:text-gray-300"
                            placeholder="Ex: Camry"
                            value={formData.model || ''}
                            onChange={(e) => setFormData({ ...formData, model: e.target.value })}
                          />
                        </div>
                      </div>
                      <div className="grid grid-cols-2 gap-4">
                        <div className="space-y-1.5">
                          <label className="text-[10px] font-black text-gray-400 uppercase tracking-widest ml-1">Ano Início</label>
                          <input
                            type="text"
                            className="w-full px-4 py-3.5 bg-gray-50 border border-gray-100 rounded-2xl text-sm font-bold focus:ring-2 focus:ring-accent/20 focus:border-accent outline-none transition-all placeholder:text-gray-300"
                            placeholder="Ex: 2018"
                            value={formData.startYear || ''}
                            onChange={(e) => setFormData({ ...formData, startYear: e.target.value })}
                          />
                        </div>
                        <div className="space-y-1.5">
                          <label className="text-[10px] font-black text-gray-400 uppercase tracking-widest ml-1">Ano Fim</label>
                          <input
                            type="text"
                            className="w-full px-4 py-3.5 bg-gray-50 border border-gray-100 rounded-2xl text-sm font-bold focus:ring-2 focus:ring-accent/20 focus:border-accent outline-none transition-all placeholder:text-gray-300"
                            placeholder="Ex: 2023"
                            value={formData.endYear || ''}
                            onChange={(e) => setFormData({ ...formData, endYear: e.target.value })}
                          />
                        </div>
                      </div>
                      <div className="space-y-1.5">
                        <label className="text-[10px] font-black text-gray-400 uppercase tracking-widest ml-1">Observações</label>
                        <textarea
                          className="w-full px-4 py-3.5 bg-gray-50 border border-gray-100 rounded-2xl text-sm font-bold focus:ring-2 focus:ring-accent/20 focus:border-accent outline-none transition-all placeholder:text-gray-300 resize-none"
                          placeholder="Observações do veículo..."
                          rows={3}
                          value={formData.notes || ''}
                          onChange={(e) => setFormData({ ...formData, notes: e.target.value })}
                        />
                      </div>
                    </div>
                  </>
                ) : type === 'empresas' ? (
                  <>
                    <div className="space-y-4">
                      {/* Grid 1: Tipo & CNPJ */}
                      <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
                        <div className="space-y-1.5">
                          <label className="text-[10px] font-black text-gray-400 uppercase tracking-widest ml-1">Tipo de Empresa</label>
                          <select
                            required
                            className="w-full px-4 py-3.5 bg-gray-50 border border-gray-100 rounded-2xl text-sm font-bold focus:ring-2 focus:ring-accent/20 focus:border-accent outline-none transition-all"
                            value={formData.type || 'matriz'}
                            onChange={(e) => setFormData({ ...formData, type: e.target.value })}
                          >
                            <option value="matriz">Matriz</option>
                            <option value="filial">Filial</option>
                          </select>
                        </div>
                        <div className="space-y-1.5">
                          <label className="text-[10px] font-black text-gray-400 uppercase tracking-widest ml-1">CNPJ</label>
                          <input
                            type="text"
                            required
                            className="w-full px-4 py-3.5 bg-gray-50 border border-gray-100 rounded-2xl text-sm font-bold focus:ring-2 focus:ring-accent/20 focus:border-accent outline-none transition-all"
                            placeholder="00.000.000/0000-00"
                            value={formData.cnpj || ''}
                            onChange={(e) => setFormData({ ...formData, cnpj: e.target.value })}
                          />
                        </div>
                      </div>

                      {/* Grid 2: Razão Social & Nome Fantasia */}
                      <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
                        <div className="space-y-1.5">
                          <label className="text-[10px] font-black text-gray-400 uppercase tracking-widest ml-1">Razão Social</label>
                          <input
                            type="text"
                            required
                            className="w-full px-4 py-3.5 bg-gray-50 border border-gray-100 rounded-2xl text-sm font-bold focus:ring-2 focus:ring-accent/20 focus:border-accent outline-none transition-all placeholder:text-gray-303"
                            placeholder="Razão Social Real"
                            value={formData.razaoSocial || ''}
                            onChange={(e) => setFormData({ ...formData, razaoSocial: e.target.value })}
                          />
                        </div>
                        <div className="space-y-1.5">
                          <label className="text-[10px] font-black text-gray-400 uppercase tracking-widest ml-1">Nome Fantasia</label>
                          <input
                            type="text"
                            className="w-full px-4 py-3.5 bg-gray-50 border border-gray-100 rounded-2xl text-sm font-bold focus:ring-2 focus:ring-accent/20 focus:border-accent outline-none transition-all placeholder:text-gray-303"
                            placeholder="Nome de marcas/comercial"
                            value={formData.nomeFantasia || ''}
                            onChange={(e) => setFormData({ ...formData, nomeFantasia: e.target.value })}
                          />
                        </div>
                      </div>

                      {/* Grid 3: IE & IM & Regime Tributário */}
                      <div className="grid grid-cols-1 md:grid-cols-3 gap-4">
                        <div className="space-y-1.5">
                          <label className="text-[10px] font-black text-gray-400 uppercase tracking-widest ml-1">Inscrição Estadual (IE)</label>
                          <input
                            type="text"
                            className="w-full px-4 py-3.5 bg-gray-50 border border-gray-100 rounded-2xl text-sm font-bold focus:ring-2 focus:ring-accent/20 focus:border-accent outline-none transition-all placeholder:text-gray-303"
                            placeholder="IE / Isento"
                            value={formData.ie || ''}
                            onChange={(e) => setFormData({ ...formData, ie: e.target.value })}
                          />
                        </div>
                        <div className="space-y-1.5">
                          <label className="text-[10px] font-black text-gray-400 uppercase tracking-widest ml-1">Inscrição Municipal (IM)</label>
                          <input
                            type="text"
                            className="w-full px-4 py-3.5 bg-gray-50 border border-gray-100 rounded-2xl text-sm font-bold focus:ring-2 focus:ring-accent/20 focus:border-accent outline-none transition-all placeholder:text-gray-303"
                            placeholder="IM"
                            value={formData.im || ''}
                            onChange={(e) => setFormData({ ...formData, im: e.target.value })}
                          />
                        </div>
                        <div className="space-y-1.5">
                          <label className="text-[10px] font-black text-gray-400 uppercase tracking-widest ml-1">Regime Tributário</label>
                          <select
                            className="w-full px-4 py-3.5 bg-gray-50 border border-gray-100 rounded-2xl text-sm font-bold focus:ring-2 focus:ring-accent/20 focus:border-accent outline-none transition-all"
                            value={formData.regimeTributario || 'Simples Nacional'}
                            onChange={(e) => setFormData({ ...formData, regimeTributario: e.target.value })}
                          >
                            <option value="Simples Nacional">Simples Nacional</option>
                            <option value="Lucro Presumido">Lucro Presumido</option>
                            <option value="Lucro Real">Lucro Real</option>
                            <option value="MEI">MEI</option>
                          </select>
                        </div>
                      </div>

                      {/* Grid 4: Email & Telefone */}
                      <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
                        <div className="space-y-1.5">
                          <label className="text-[10px] font-black text-gray-400 uppercase tracking-widest ml-1">E-mail</label>
                          <input
                            type="email"
                            className="w-full px-4 py-3.5 bg-gray-50 border border-gray-100 rounded-2xl text-sm font-bold focus:ring-2 focus:ring-accent/20 focus:border-accent outline-none transition-all placeholder:text-gray-303"
                            placeholder="empresa@exemplo.com"
                            value={formData.email || ''}
                            onChange={(e) => setFormData({ ...formData, email: e.target.value })}
                          />
                        </div>
                        <div className="space-y-1.5">
                          <label className="text-[10px] font-black text-gray-400 uppercase tracking-widest ml-1">Telefone</label>
                          <input
                            type="text"
                            className="w-full px-4 py-3.5 bg-gray-50 border border-gray-100 rounded-2xl text-sm font-bold focus:ring-2 focus:ring-accent/20 focus:border-accent outline-none transition-all placeholder:text-gray-303"
                            placeholder="(00) 00000-0000"
                            value={formData.phone || ''}
                            onChange={(e) => setFormData({ ...formData, phone: e.target.value })}
                          />
                        </div>
                      </div>

                      <div className="pt-2 border-t border-gray-100">
                        <p className="text-[10px] font-black text-gray-400 uppercase tracking-widest mb-3">Endereço da Empresa</p>
                        
                        {/* Grid 5: CEP, Rua & Número */}
                        <div className="grid grid-cols-1 md:grid-cols-3 gap-4 mb-4">
                          <div className="space-y-1.5">
                            <label className="text-[10px] font-black text-gray-400 uppercase tracking-widest ml-1">CEP</label>
                            <input
                              type="text"
                              className="w-full px-4 py-3.5 bg-gray-50 border border-gray-100 rounded-2xl text-sm font-bold focus:ring-2 focus:ring-accent/20 focus:border-accent outline-none transition-all placeholder:text-gray-303"
                              placeholder="00000-000"
                              value={formData.zipCode || ''}
                              onChange={(e) => setFormData({ ...formData, zipCode: e.target.value })}
                            />
                          </div>
                          <div className="space-y-1.5 md:col-span-2">
                            <label className="text-[10px] font-black text-gray-400 uppercase tracking-widest ml-1">Logradouro (Rua/Av.)</label>
                            <input
                              type="text"
                              className="w-full px-4 py-3.5 bg-gray-50 border border-gray-100 rounded-2xl text-sm font-bold focus:ring-2 focus:ring-accent/20 focus:border-accent outline-none transition-all placeholder:text-gray-303"
                              placeholder="Rua, Avenida..."
                              value={formData.street || ''}
                              onChange={(e) => setFormData({ ...formData, street: e.target.value })}
                            />
                          </div>
                        </div>

                        {/* Grid 6: Número, Complemento, Bairro */}
                        <div className="grid grid-cols-1 md:grid-cols-3 gap-4 mb-4">
                          <div className="space-y-1.5">
                            <label className="text-[10px] font-black text-gray-400 uppercase tracking-widest ml-1">Número</label>
                            <input
                              type="text"
                              className="w-full px-4 py-3.5 bg-gray-50 border border-gray-100 rounded-2xl text-sm font-bold focus:ring-2 focus:ring-accent/20 focus:border-accent outline-none transition-all placeholder:text-gray-303"
                              placeholder="Nº"
                              value={formData.number || ''}
                              onChange={(e) => setFormData({ ...formData, number: e.target.value })}
                            />
                          </div>
                          <div className="space-y-1.5">
                            <label className="text-[10px] font-black text-gray-400 uppercase tracking-widest ml-1">Complemento</label>
                            <input
                              type="text"
                              className="w-full px-4 py-3.5 bg-gray-50 border border-gray-100 rounded-2xl text-sm font-bold focus:ring-2 focus:ring-accent/20 focus:border-accent outline-none transition-all placeholder:text-gray-303"
                              placeholder="Sala, Andar..."
                              value={formData.complement || ''}
                              onChange={(e) => setFormData({ ...formData, complement: e.target.value })}
                            />
                          </div>
                          <div className="space-y-1.5">
                            <label className="text-[10px] font-black text-gray-400 uppercase tracking-widest ml-1">Bairro</label>
                            <input
                              type="text"
                              className="w-full px-4 py-3.5 bg-gray-50 border border-gray-100 rounded-2xl text-sm font-bold focus:ring-2 focus:ring-accent/20 focus:border-accent outline-none transition-all placeholder:text-gray-303"
                              placeholder="Bairro"
                              value={formData.neighborhood || ''}
                              onChange={(e) => setFormData({ ...formData, neighborhood: e.target.value })}
                            />
                          </div>
                        </div>

                        {/* Grid 7: Cidade & Estado */}
                        <div className="grid grid-cols-1 md:grid-cols-3 gap-4">
                          <div className="space-y-1.5 md:col-span-2">
                            <label className="text-[10px] font-black text-gray-400 uppercase tracking-widest ml-1">Cidade</label>
                            <input
                              type="text"
                              className="w-full px-4 py-3.5 bg-gray-50 border border-gray-100 rounded-2xl text-sm font-bold focus:ring-2 focus:ring-accent/20 focus:border-accent outline-none transition-all placeholder:text-gray-303"
                              placeholder="Cidade"
                              value={formData.city || ''}
                              onChange={(e) => setFormData({ ...formData, city: e.target.value })}
                            />
                          </div>
                          <div className="space-y-1.5">
                            <label className="text-[10px] font-black text-gray-400 uppercase tracking-widest ml-1">UF (Estado)</label>
                            <input
                              type="text"
                              maxLength={2}
                              className="w-full px-4 py-3.5 bg-gray-50 border border-gray-100 rounded-2xl text-sm font-bold focus:ring-2 focus:ring-accent/20 focus:border-accent outline-none transition-all placeholder:text-gray-303 uppercase"
                              placeholder="SP"
                              value={formData.state || ''}
                              onChange={(e) => setFormData({ ...formData, state: e.target.value })}
                            />
                          </div>
                        </div>
                      </div>
                    </div>
                  </>
                ) : (
                  <>
                    <div className="space-y-4">
                      <div className="space-y-1.5">
                        <label className="text-[10px] font-black text-gray-400 uppercase tracking-widest ml-1">Nome / Razão Social</label>
                        <div className="relative group">
                          <div className="absolute inset-y-0 left-0 pl-4 flex items-center pointer-events-none">
                            <User className="w-4 h-4 text-gray-400 group-focus-within:text-accent transition-colors" />
                          </div>
                          <input
                            type="text"
                            required
                            className="w-full pl-11 pr-4 py-3.5 bg-gray-50 border border-gray-100 rounded-2xl text-sm font-bold focus:ring-2 focus:ring-accent/20 focus:border-accent outline-none transition-all placeholder:text-gray-303"
                            placeholder="Nome Completo"
                            value={formData.name || ''}
                            onChange={(e) => setFormData({ ...formData, name: e.target.value })}
                          />
                        </div>
                      </div>
                      <div className="space-y-1.5">
                        <label className="text-[10px] font-black text-gray-400 uppercase tracking-widest ml-1">Endereço</label>
                        <div className="relative group">
                          <div className="absolute inset-y-0 left-0 pl-4 flex items-center pointer-events-none">
                            <MapPin className="w-4 h-4 text-gray-400 group-focus-within:text-accent transition-colors" />
                          </div>
                          <input
                            type="text"
                            className="w-full pl-11 pr-4 py-3.5 bg-gray-50 border border-gray-100 rounded-2xl text-sm font-bold focus:ring-2 focus:ring-accent/20 focus:border-accent outline-none transition-all placeholder:text-gray-303"
                            placeholder="Rua, Número, Bairro, Cidade"
                            value={formData.address || ''}
                            onChange={(e) => setFormData({ ...formData, address: e.target.value })}
                          />
                        </div>
                      </div>
                      <div className="space-y-1.5">
                        <label className="text-[10px] font-black text-gray-400 uppercase tracking-widest ml-1">Telefone</label>
                        <div className="relative group">
                          <div className="absolute inset-y-0 left-0 pl-4 flex items-center pointer-events-none">
                            <Phone className="w-4 h-4 text-gray-400 group-focus-within:text-accent transition-colors" />
                          </div>
                          <input
                            type="text"
                            className="w-full pl-11 pr-4 py-3.5 bg-gray-50 border border-gray-100 rounded-2xl text-sm font-bold focus:ring-2 focus:ring-accent/20 focus:border-accent outline-none transition-all placeholder:text-gray-303"
                            placeholder="(00) 00000-0000"
                            value={formData.phone || ''}
                            onChange={(e) => setFormData({ ...formData, phone: e.target.value })}
                          />
                        </div>
                      </div>
                    </div>
                  </>
                )}

                <div className="flex gap-4 pt-4">
                  <button
                    type="button"
                    onClick={() => setIsModalOpen(false)}
                    className="flex-1 py-4 bg-gray-100 text-gray-500 rounded-2xl font-black uppercase text-[10px] tracking-widest hover:bg-gray-200 transition-all active:scale-95"
                  >
                    Cancelar
                  </button>
                  <button
                    type="submit"
                    disabled={isSaving}
                    className="flex-[2] py-4 bg-accent text-white rounded-2xl font-black uppercase text-[10px] tracking-widest shadow-xl shadow-accent/20 hover:brightness-110 transition-all active:scale-95 flex items-center justify-center gap-2"
                  >
                    {isSaving ? (
                      <div className="w-4 h-4 border-2 border-white/30 border-t-white rounded-full animate-spin" />
                    ) : (
                      <Save className="w-4 h-4" />
                    )}
                    {editingItem ? 'Salvar Alterações' : 'Criar Registro'}
                  </button>
                </div>
              </form>
            </motion.div>
          </div>
        )}
      </AnimatePresence>
    </div>
  );
};

export default RegistrationsManager;
