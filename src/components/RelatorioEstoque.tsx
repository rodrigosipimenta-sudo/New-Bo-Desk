import React, { useMemo, useState, useEffect } from 'react';
import { Product } from '../types';
import { cn } from '../lib/utils';
import { Search, Package, TrendingUp, DollarSign, Wallet, FileText, Download, Building2, Store, Globe } from 'lucide-react';
import { doc, onSnapshot } from 'firebase/firestore';
import { db } from '../lib/firebase';

interface RelatorioEstoqueProps {
  products: Product[];
}

interface BranchConfig {
  id: string;
  name: string;
  type: 'Matriz' | 'Filial';
}

export default function RelatorioEstoque({ products }: RelatorioEstoqueProps) {
  const [searchTerm, setSearchTerm] = useState('');
  const [groupFilter, setGroupFilter] = useState('Todos');
  const [branchFilter, setBranchFilter] = useState('total');
  const [branches, setBranches] = useState<BranchConfig[]>([]);

  // Load configs from Firestore
  useEffect(() => {
    const unsub = onSnapshot(doc(db, 'configs', 'branches'), (docSnap) => {
      if (docSnap.exists()) {
        const data = docSnap.data();
        if (data.list) {
          setBranches(data.list);
        }
      }
    }, (error) => {
      console.warn("RelatorioEstoque branch configs snapshot error:", error);
    });
    return () => unsub();
  }, []);

  const groups = useMemo(() => {
    const g = new Set(products.map(p => p.group).filter(Boolean));
    return ['Todos', ...Array.from(g)].sort();
  }, [products]);

  const filteredProducts = useMemo(() => {
    return products.filter(p => {
      const matchesSearch = p.sku.toLowerCase().includes(searchTerm.toLowerCase()) || 
                          p.description.toLowerCase().includes(searchTerm.toLowerCase());
      const matchesGroup = groupFilter === 'Todos' || p.group === groupFilter;
      
      // If branch filter is active, only show products that have stock in that branch
      if (branchFilter !== 'total') {
        const branchConfig = branches.find(b => b.id === branchFilter);
        if (branchConfig) {
          const qty = p.stockBreakdown?.[branchConfig.name] || 0;
          if (qty === 0) return false;
        }
      }

      return matchesSearch && matchesGroup;
    });
  }, [products, searchTerm, groupFilter, branchFilter, branches]);

  const totals = useMemo(() => {
    return filteredProducts.reduce((acc, p) => {
      let qty = 0;
      
      if (branchFilter === 'total') {
        qty = p.quantity || 0;
      } else {
        const branchConfig = branches.find(b => b.id === branchFilter);
        if (branchConfig) {
          qty = p.stockBreakdown?.[branchConfig.name] || 0;
        }
      }

      const cost = p.cost || 0;
      const price = p.sellingPrice || 0;
      
      acc.costValue += qty * cost;
      acc.sellingValue += qty * price;
      acc.totalItems += qty;
      return acc;
    }, { costValue: 0, sellingValue: 0, totalItems: 0 });
  }, [filteredProducts, branchFilter, branches]);

  const formatCurrency = (value: number) => {
    return new Intl.NumberFormat('pt-BR', { style: 'currency', currency: 'BRL' }).format(value);
  };

  return (
    <div className="space-y-6">
      {/* Branch Selector Tabs */}
      <div className="flex gap-2 p-1 bg-gray-100 rounded-xl w-fit border border-gray-200">
        <button
          onClick={() => setBranchFilter('total')}
          className={cn(
            "px-4 py-2 rounded-lg text-[10px] font-black uppercase tracking-widest transition-all flex items-center gap-2",
            branchFilter === 'total' ? "bg-white text-accent shadow-sm" : "text-gray-500 hover:text-gray-700"
          )}
        >
          <Globe className="w-3.5 h-3.5" />
          Estoque Total
        </button>
        {branches.map(branch => (
          <button
            key={branch.id}
            onClick={() => setBranchFilter(branch.id)}
            className={cn(
              "px-4 py-2 rounded-lg text-[10px] font-black uppercase tracking-widest transition-all flex items-center gap-2",
              branchFilter === branch.id ? "bg-white text-accent shadow-sm" : "text-gray-500 hover:text-gray-700"
            )}
          >
            {branch.type === 'Matriz' ? <Building2 className="w-3.5 h-3.5" /> : <Store className="w-3.5 h-3.5" />}
            {branch.name}
          </button>
        ))}
      </div>

      {/* Summary Cards */}
      <div className="grid grid-cols-1 md:grid-cols-4 gap-6">
        <div className="bg-white p-6 rounded-xl border border-gray-200 shadow-sm">
          <div className="flex items-center gap-4">
            <div className="w-12 h-12 bg-blue-50 rounded-lg flex items-center justify-center">
              <Package className="w-6 h-6 text-blue-600" />
            </div>
            <div>
              <p className="text-[10px] font-black text-gray-400 uppercase tracking-widest">Total Itens</p>
              <h3 className="text-xl font-black text-[#2C3E50]">{totals.totalItems}</h3>
            </div>
          </div>
        </div>

        <div className="bg-white p-6 rounded-xl border border-gray-200 shadow-sm border-l-4 border-l-rose-500">
          <div className="flex items-center gap-4">
            <div className="w-12 h-12 bg-rose-50 rounded-lg flex items-center justify-center">
              <Wallet className="w-6 h-6 text-rose-600" />
            </div>
            <div>
              <p className="text-[10px] font-black text-gray-400 uppercase tracking-widest">Valor de Custo Total</p>
              <h3 className="text-xl font-black text-[#2C3E50]">{formatCurrency(totals.costValue)}</h3>
            </div>
          </div>
        </div>

        <div className="bg-white p-6 rounded-xl border border-gray-200 shadow-sm border-l-4 border-l-emerald-500">
          <div className="flex items-center gap-4">
            <div className="w-12 h-12 bg-emerald-50 rounded-lg flex items-center justify-center">
              <TrendingUp className="w-6 h-6 text-emerald-600" />
            </div>
            <div>
              <p className="text-[10px] font-black text-gray-400 uppercase tracking-widest">Valor de Venda Total</p>
              <h3 className="text-xl font-black text-[#2C3E50]">{formatCurrency(totals.sellingValue)}</h3>
            </div>
          </div>
        </div>

        <div className="bg-white p-6 rounded-xl border border-gray-200 shadow-sm border-l-4 border-l-accent">
          <div className="flex items-center gap-4">
            <div className="w-12 h-12 bg-orange-50 rounded-lg flex items-center justify-center">
              <DollarSign className="w-6 h-6 text-accent" />
            </div>
            <div>
              <p className="text-[10px] font-black text-gray-400 uppercase tracking-widest">Lucro Bruto Previsto</p>
              <h3 className="text-xl font-black text-[#2C3E50]">{formatCurrency(totals.sellingValue - totals.costValue)}</h3>
              <p className="text-[10px] text-emerald-600 font-bold mt-1">
                {totals.costValue > 0 ? (((totals.sellingValue - totals.costValue) / totals.costValue) * 100).toFixed(1) : 0}% de margem
              </p>
            </div>
          </div>
        </div>
      </div>

      {/* Filters */}
      <div className="bg-white p-6 rounded-xl border border-gray-200 shadow-sm">
        <div className="flex flex-col md:flex-row gap-4 items-end">
          <div className="flex-1 w-full space-y-2">
            <label className="text-[10px] font-black text-gray-400 uppercase tracking-widest">Pesquisar Produto</label>
            <div className="relative">
              <Search className="absolute left-4 top-1/2 -translate-y-1/2 w-4 h-4 text-gray-400" />
              <input
                type="text"
                placeholder="SKU ou descrição..."
                value={searchTerm}
                onChange={(e) => setSearchTerm(e.target.value)}
                className="w-full pl-11 pr-4 py-2.5 bg-gray-50 border border-gray-200 rounded-lg text-sm outline-none focus:border-accent transition-all font-bold"
              />
            </div>
          </div>

          <div className="w-full md:w-64 space-y-2">
            <label className="text-[10px] font-black text-gray-400 uppercase tracking-widest">Grupo / Categoria</label>
            <select
              value={groupFilter}
              onChange={(e) => setGroupFilter(e.target.value)}
              className="w-full px-4 py-2.5 bg-gray-50 border border-gray-200 rounded-lg text-sm outline-none focus:border-accent transition-all font-bold"
            >
              {groups.map(g => <option key={g} value={g}>{g}</option>)}
            </select>
          </div>

          <button className="px-6 py-2.5 bg-[#2C3E50] text-white rounded text-[10px] font-black uppercase tracking-widest hover:bg-[#1a252f] transition-all flex items-center gap-2">
            <Download className="w-3.5 h-3.5" />
            Exportar Relatório
          </button>
        </div>
      </div>

      {/* Table */}
      <div className="bg-white rounded-xl border border-gray-200 shadow-sm overflow-hidden">
        <div className="overflow-x-auto">
          <table className="w-full text-left">
            <thead>
              <tr className="bg-gray-50 border-b border-gray-200 text-[10px] font-black text-gray-400 uppercase tracking-[0.1em]">
                <th className="px-6 py-4">SKU</th>
                <th className="px-6 py-4">Descrição</th>
                <th className="px-6 py-4">Grupo</th>
                <th className="px-6 py-4 text-center">Unid</th>
                <th className="px-6 py-4 text-center">Qtd</th>
                <th className="px-6 py-4 text-right">Custo Un.</th>
                <th className="px-6 py-4 text-right">Venda Un.</th>
                <th className="px-6 py-4 text-right">Custo Total</th>
                <th className="px-6 py-4 text-right">Venda Total</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-gray-100">
              {filteredProducts.map(p => {
                let qty = 0;
                if (branchFilter === 'total') {
                  qty = p.quantity || 0;
                } else {
                  const branchConfig = branches.find(b => b.id === branchFilter);
                  if (branchConfig) {
                    qty = p.stockBreakdown?.[branchConfig.name] || 0;
                  }
                }

                const cost = p.cost || 0;
                const price = p.sellingPrice || 0;

                return (
                  <tr key={p.id} className="hover:bg-gray-50/50 transition-colors">
                    <td className="px-6 py-4 font-bold text-accent text-xs">{p.sku}</td>
                    <td className="px-6 py-4">
                      <p className="text-xs font-bold text-[#2C3E50] tracking-tight line-clamp-1">{p.description}</p>
                    </td>
                    <td className="px-6 py-4">
                      <span className="text-[9px] font-black text-gray-400 uppercase tracking-widest">{p.group || '-'}</span>
                    </td>
                    <td className="px-6 py-4 text-center">
                      <span className="text-[10px] font-bold text-gray-500 uppercase">{p.unit || 'UN'}</span>
                    </td>
                    <td className="px-6 py-4 text-center">
                      <span className={cn(
                        "text-xs font-black",
                        qty <= 2 ? "text-rose-500" : "text-gray-600"
                      )}>{qty}</span>
                    </td>
                    <td className="px-6 py-4 text-right text-xs font-bold text-gray-500">{formatCurrency(cost)}</td>
                    <td className="px-6 py-4 text-right text-xs font-bold text-emerald-600">{formatCurrency(price)}</td>
                    <td className="px-6 py-4 text-right text-xs font-black text-rose-700">{formatCurrency(cost * qty)}</td>
                    <td className="px-6 py-4 text-right text-xs font-black text-emerald-700">{formatCurrency(price * qty)}</td>
                  </tr>
                );
              })}
              {filteredProducts.length === 0 && (
                <tr>
                  <td colSpan={8} className="px-6 py-12 text-center">
                    <FileText className="w-12 h-12 text-gray-200 mx-auto mb-4" />
                    <p className="text-gray-400 font-bold uppercase tracking-widest text-[10px]">Nenhum dado encontrado para os filtros selecionados</p>
                  </td>
                </tr>
              )}
            </tbody>
          </table>
        </div>
      </div>
    </div>
  );
}
