import React, { useMemo, useEffect, useState } from 'react';
import { Product, Company } from '../types';
import { Search, Package, Building2, Store, X, Save, ShieldCheck } from 'lucide-react';
import { cn } from '../lib/utils';
import { doc, onSnapshot, setDoc, collection } from 'firebase/firestore';
import { db } from '../lib/firebase';
import { motion, AnimatePresence } from 'motion/react';
import { getProductStockForCompany } from '../utils/nfeUtils';

interface EstoqueFiliaisProps {
  products: Product[];
  onReconcile?: () => Promise<void>;
  companies?: Company[];
}

interface BranchConfig {
  id: string;
  name: string;
  cnpj: string;
  type: string;
}

export default function EstoqueFiliais({ products, onReconcile, companies }: EstoqueFiliaisProps) {
  const [searchTerm, setSearchTerm] = useState('');
  const [editingBranch, setEditingBranch] = useState<BranchConfig | null>(null);
  const [isSaving, setIsSaving] = useState(false);
  const [isReconciling, setIsReconciling] = useState(false);

  // Derive branches list dynamically from the registered companies
  const branches = useMemo<BranchConfig[]>(() => {
    let list: BranchConfig[] = [];
    if (companies && companies.length > 0) {
      list = companies.map(c => ({
        id: c.id,
        name: c.nomeFantasia || c.razaoSocial || 'Empresa Sem Nome',
        cnpj: c.cnpj || '',
        type: c.type === 'matriz' ? 'Matriz' : 'Filial'
      }));
    } else {
      // Fallbacks if no companies are registered yet
      list = [
        { id: 'matriz-fallback', name: 'Irmãos Pimenta', cnpj: '39.985.001/0001-78', type: 'Matriz' },
        { id: 'filial-fallback', name: 'Desk On Click', cnpj: '42.333.647/0001-85', type: 'Filial' }
      ];
    }

    // Ensure Matriz always comes first (left) and Filial comes second (right)
    return [...list].sort((a, b) => {
      const aVal = a.type === 'Matriz' ? 0 : 1;
      const bVal = b.type === 'Matriz' ? 0 : 1;
      return aVal - bVal;
    });
  }, [companies]);

  const handleRunReconcile = async () => {
    if (!onReconcile) return;
    setIsReconciling(true);
    await onReconcile();
    setIsReconciling(false);
  };

  const handleSaveBranch = async () => {
    if (!editingBranch) return;
    setIsSaving(true);
    try {
      // Find matching company in existing list to update
      if (companies) {
        const matchedCo = companies.find(c => c.id === editingBranch.id || (c.type === 'matriz' && editingBranch.type === 'Matriz') || (c.type === 'filial' && editingBranch.type === 'Filial'));
        if (matchedCo) {
          await setDoc(doc(db, 'companies', matchedCo.id), {
            ...matchedCo,
            nomeFantasia: editingBranch.name,
            cnpj: editingBranch.cnpj,
            updatedAt: new Date().toISOString()
          });
        }
      }
      setEditingBranch(null);
    } catch (error) {
      console.error('Error saving branch config:', error);
    } finally {
      setIsSaving(false);
    }
  };

  const getStockForBranch = (product: Product, branch: BranchConfig) => {
    // Exact mapping by company ID
    const matchedCompany = companies?.find(c => c.id === branch.id);
    if (matchedCompany) {
      return getProductStockForCompany(product, matchedCompany);
    }

    // Default lookup using getProductStockForCompany on a mock company
    const mockCompany: Company = {
      id: branch.id,
      type: branch.type === 'Matriz' ? 'matriz' : 'filial',
      razaoSocial: branch.name,
      nomeFantasia: branch.name,
      cnpj: branch.cnpj,
      createdAt: null,
      updatedAt: null
    };
    return getProductStockForCompany(product, mockCompany);
  };

  const filteredProducts = useMemo(() => {
    return products.filter(p => 
      p.sku.toLowerCase().includes(searchTerm.toLowerCase()) ||
      p.description.toLowerCase().includes(searchTerm.toLowerCase())
    );
  }, [products, searchTerm]);

  return (
    <div className="space-y-6">
      <div className="bg-surface border border-[#dee2e6] rounded-xl shadow-sm p-6">
        <div className="flex flex-col md:flex-row gap-6 items-center">
          <div className="flex-1 w-full relative group">
            <label className="text-[10px] font-black text-gray-400 uppercase tracking-widest absolute -top-2.5 left-4 bg-white px-2 z-10">Pesquisa nas Filiais</label>
            <div className="relative flex items-center">
              <Search className="absolute left-4 w-4 h-4 text-gray-400 group-focus-within:text-accent transition-colors" />
              <input
                type="text"
                value={searchTerm}
                onChange={(e) => setSearchTerm(e.target.value)}
                placeholder="Busque por SKU ou descrição..."
                className="w-full pl-11 pr-4 py-3.5 bg-[#FDFDFD] border border-[#DEE2E6] rounded text-sm outline-none focus:border-accent focus:ring-1 focus:ring-accent/20 transition-all shadow-inner"
              />
            </div>
          </div>
          
          <div className="flex flex-wrap gap-4">
            <button
              onClick={handleRunReconcile}
              disabled={isReconciling}
              className={cn(
                "px-6 py-3 bg-accent text-white rounded text-[10px] font-black uppercase tracking-widest shadow-xl shadow-accent/20 hover:scale-[1.02] active:scale-95 transition-all flex items-center gap-2",
                isReconciling && "opacity-50 cursor-wait"
              )}
            >
              <ShieldCheck className={cn("w-4 h-4", isReconciling && "animate-pulse")} />
              {isReconciling ? 'Processando Reconciliação...' : 'Reconciliar Estoque Global'}
            </button>

            {branches.map(branch => (
              <button 
                key={branch.id} 
                onClick={() => setEditingBranch({ ...branch })}
                className="px-4 py-2 bg-gray-50 border border-[#DEE2E6] rounded-lg flex items-center gap-3 hover:border-accent transition-all group text-left"
              >
                {branch.id === 'matriz' ? (
                  <Building2 className="w-4 h-4 text-accent group-hover:scale-110 transition-transform" />
                ) : (
                  <Store className="w-4 h-4 text-accent group-hover:scale-110 transition-transform" />
                )}
                <div>
                  <p className="text-[8px] font-black text-gray-400 uppercase tracking-widest leading-none">Clique para Configurar {branch.type}</p>
                  <p className="text-[10px] font-bold text-gray-700 uppercase tracking-tight">{branch.name}</p>
                  {branch.cnpj && <p className="text-[8px] text-gray-400 font-medium leading-none mt-1">{branch.cnpj}</p>}
                </div>
              </button>
            ))}
          </div>
        </div>
      </div>

      <div className="bg-surface border border-[#dee2e6] rounded-xl shadow-sm overflow-hidden min-h-[400px]">
        <div className="overflow-x-auto">
          <table className="w-full">
            <thead>
              <tr className="bg-[#F8F9FA] border-b border-[#DEE2E6]">
                <th className="py-4 px-6 text-left text-[10px] font-black text-[#555] uppercase tracking-widest w-[150px]">SKU</th>
                <th className="py-4 px-6 text-left text-[10px] font-black text-[#555] uppercase tracking-widest">Descrição</th>
                {branches.map(branch => (
                  <th key={branch.id} className="py-4 px-6 text-center text-[10px] font-black text-[#555] uppercase tracking-widest w-[180px]">
                    <div className="flex flex-col items-center">
                      <span>{branch.name}</span>
                      <span className="text-[8px] opacity-50 font-medium">({branch.type})</span>
                    </div>
                  </th>
                ))}
                <th className="py-4 px-6 text-center text-[10px] font-black text-[#555] uppercase tracking-widest w-[120px]">Total Geral</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-[#DEE2E6]">
              {filteredProducts.length === 0 ? (
                <tr>
                  <td colSpan={3 + branches.length} className="py-20 text-center">
                    <Package className="w-12 h-12 text-gray-200 mx-auto mb-4" />
                    <p className="text-gray-400 font-bold uppercase tracking-widest text-[10px]">Nenhum produto encontrado</p>
                  </td>
                </tr>
              ) : (
                filteredProducts.map((p) => {
                  const branchStocks = branches.map(b => ({
                    branch: b,
                    qty: getStockForBranch(p, b)
                  }));
                  const totalStock = branchStocks.reduce((sum, item) => sum + item.qty, 0);

                  return (
                    <tr key={p.id} className="hover:bg-gray-50/50 transition-colors group">
                      <td className="py-4 px-6">
                        <span className="text-[11px] font-black text-accent uppercase tracking-wider bg-accent/5 px-2 py-1 rounded">{p.sku}</span>
                      </td>
                      <td className="py-4 px-6">
                        <p className="text-xs font-bold text-[#2C3E50] uppercase tracking-tight line-clamp-1">{p.description}</p>
                        <p className="text-[9px] text-[#AAA] font-black uppercase tracking-widest mt-1">{p.group}</p>
                      </td>
                      {branchStocks.map(({ branch, qty }) => {
                        const isMatriz = branch.id === 'matriz' || branch.type === 'Matriz';
                        return (
                          <td key={branch.id} className="py-4 px-6 text-center">
                            <div className={cn(
                              "inline-flex items-center justify-center min-w-[60px] py-2 rounded-lg text-sm font-black transition-all",
                              qty > 0 
                                ? (isMatriz ? "bg-emerald-50 text-emerald-600 border border-emerald-100" : "bg-amber-50 text-amber-600 border border-amber-100") 
                                : qty < 0
                                ? "bg-rose-50 text-rose-600 border border-rose-100"
                                : "bg-gray-50 text-gray-300 border border-gray-100"
                            )}>
                              {qty}
                            </div>
                          </td>
                        );
                      })}
                      <td className="py-4 px-6 text-center">
                        <div className={cn(
                          "inline-flex items-center justify-center min-w-[70px] py-1 rounded text-xs font-black shadow-sm",
                          totalStock < 0 
                            ? "bg-rose-600 text-white"
                            : "bg-[#2C3E50] text-white"
                        )}>
                          {totalStock}
                        </div>
                      </td>
                    </tr>
                  );
                })
              )}
            </tbody>
          </table>
        </div>
      </div>

      {/* Configuration Modal */}
      <AnimatePresence>
        {editingBranch && (
          <div className="fixed inset-0 z-50 flex items-center justify-center p-4">
            <motion.div
              initial={{ opacity: 0 }}
              animate={{ opacity: 1 }}
              exit={{ opacity: 0 }}
              onClick={() => setEditingBranch(null)}
              className="absolute inset-0 bg-[#2C3E50]/40 backdrop-blur-sm"
            />
            <motion.div
              initial={{ opacity: 0, scale: 0.95, y: 20 }}
              animate={{ opacity: 1, scale: 1, y: 0 }}
              exit={{ opacity: 0, scale: 0.95, y: 20 }}
              className="relative w-full max-w-md bg-white rounded-2xl shadow-2xl overflow-hidden"
            >
              <div className="p-6 border-b border-gray-100 flex items-center justify-between bg-gray-50/50">
                <div className="flex items-center gap-3">
                  <div className="w-10 h-10 bg-accent/10 rounded-xl flex items-center justify-center">
                    <ShieldCheck className="w-5 h-5 text-accent" />
                  </div>
                  <div>
                    <h2 className="text-base font-black text-[#2C3E50] uppercase tracking-tight">Dados da {editingBranch.type}</h2>
                    <p className="text-[10px] text-gray-400 font-bold uppercase tracking-widest">Configuração de Faturamento</p>
                  </div>
                </div>
                <button
                  onClick={() => setEditingBranch(null)}
                  className="p-2 hover:bg-white rounded-full transition-colors text-gray-400 hover:text-gray-600 shadow-sm"
                >
                  <X className="w-5 h-5" />
                </button>
              </div>

              <div className="p-8 space-y-6">
                <div className="space-y-1.5 relative group">
                  <label className="text-[10px] font-black text-gray-400 uppercase tracking-widest absolute -top-2.5 left-3 bg-white px-2 z-10">Razão Social / Nome Fantasia</label>
                  <input
                    type="text"
                    value={editingBranch.name}
                    onChange={(e) => setEditingBranch({ ...editingBranch, name: e.target.value })}
                    className="w-full px-4 py-3 bg-gray-50 border border-gray-200 rounded-lg focus:border-accent focus:ring-1 focus:ring-accent outline-none transition-all text-sm font-bold text-[#2C3E50]"
                  />
                </div>

                <div className="space-y-1.5 relative group">
                  <label className="text-[10px] font-black text-gray-400 uppercase tracking-widest absolute -top-2.5 left-3 bg-white px-2 z-10">CNPJ</label>
                  <input
                    type="text"
                    placeholder="00.000.000/0000-00"
                    value={editingBranch.cnpj}
                    onChange={(e) => setEditingBranch({ ...editingBranch, cnpj: e.target.value })}
                    className="w-full px-4 py-3 bg-gray-50 border border-gray-200 rounded-lg focus:border-accent focus:ring-1 focus:ring-accent outline-none transition-all text-sm font-bold text-[#2C3E50]"
                  />
                </div>

                <div className="p-4 bg-emerald-50 rounded-xl border border-emerald-100 flex items-start gap-3">
                  <div className="p-1.5 bg-emerald-100 rounded-lg">
                    <ShieldCheck className="w-4 h-4 text-emerald-600" />
                  </div>
                  <div>
                    <p className="text-[10px] font-black text-emerald-900 uppercase tracking-tight">Ambiente Seguro</p>
                    <p className="text-[9px] text-emerald-700/80 font-medium">Os dados informados serão utilizados para a emissão de notas fiscais e controle de estoque centralizado.</p>
                  </div>
                </div>
              </div>

              <div className="p-6 bg-gray-50 border-t border-gray-100 flex justify-end gap-3">
                <button
                  onClick={() => setEditingBranch(null)}
                  className="px-6 py-2.5 text-[10px] font-black text-gray-400 uppercase tracking-widest hover:text-gray-600 transition-colors"
                >
                  Cancelar
                </button>
                <button
                  onClick={handleSaveBranch}
                  disabled={isSaving}
                  className="px-8 py-2.5 bg-[#2C3E50] text-white rounded shadow-lg shadow-[#2C3E50]/20 text-[10px] font-black uppercase tracking-widest hover:bg-[#1a252f] transition-all flex items-center gap-2 disabled:opacity-50"
                >
                  <Save className="w-3.5 h-3.5" />
                  {isSaving ? 'Salvando...' : 'Salvar Dados'}
                </button>
              </div>
            </motion.div>
          </div>
        )}
      </AnimatePresence>
    </div>
  );
}

