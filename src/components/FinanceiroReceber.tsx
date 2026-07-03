import React, { useState, useEffect } from 'react';
import { collection, query, onSnapshot, orderBy } from 'firebase/firestore';
import { db } from '../lib/firebase';
import { motion } from 'motion/react';
import { Search, Filter, Calendar, DollarSign, TrendingUp, TrendingDown, Users, Package } from 'lucide-react';
import { cn } from '../lib/utils';

const FinanceiroReceber: React.FC = () => {
  const [sales, setSales] = useState<any[]>([]);
  const [loading, setLoading] = useState(true);
  const [searchTerm, setSearchTerm] = useState('');

  useEffect(() => {
    const q = query(
      collection(db, 'sales'),
      orderBy('createdAt', 'desc')
    );

    const unsubscribe = onSnapshot(q, (snapshot) => {
      const data = snapshot.docs.map(doc => ({ id: doc.id, ...doc.data() }));
      setSales(data);
      setLoading(false);
    }, (error) => {
      console.warn("FinanceiroReceber load error:", error);
      setLoading(false);
    });

    return () => unsubscribe();
  }, []);

  const filteredSales = sales.filter(s => {
    return s.customer.toLowerCase().includes(searchTerm.toLowerCase()) || 
           s.paymentMethod?.toLowerCase().includes(searchTerm.toLowerCase()) ||
           s.id.includes(searchTerm);
  });

  const totals = sales.reduce((acc, curr) => {
    acc.total += curr.total || 0;
    acc.count += 1;
    acc.items += (curr.items || []).reduce((sum: number, item: any) => sum + (item.quantity || 0), 0);
    return acc;
  }, { total: 0, count: 0, items: 0 });

  return (
    <div className="p-8 space-y-8">
      {/* Header & Stats */}
      <div className="flex flex-col md:flex-row md:items-center justify-between gap-6">
        <div>
          <h1 className="text-4xl font-black text-gray-900 tracking-tight mb-2 uppercase">Contas a Receber</h1>
          <p className="text-sm font-bold text-gray-500 uppercase tracking-widest flex items-center gap-2">
            <TrendingUp className="w-4 h-4 text-emerald-500" />
            Resumo de vendas efetuadas
          </p>
        </div>

        <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-4">
          <div className="bg-white p-6 rounded-3xl border border-gray-100 shadow-sm">
            <p className="text-[10px] font-black text-gray-400 uppercase tracking-widest mb-1">Faturamento Total</p>
            <p className="text-2xl font-black text-gray-900">
              {totals.total.toLocaleString('pt-BR', { style: 'currency', currency: 'BRL' })}
            </p>
          </div>
          <div className="bg-white p-6 rounded-3xl border border-gray-100 shadow-sm">
            <p className="text-[10px] font-black text-gray-400 uppercase tracking-widest mb-1">Total de Vendas</p>
            <p className="text-2xl font-black text-gray-900">
              {totals.count} <span className="text-[10px] text-gray-400">PEDIDOS</span>
            </p>
          </div>
        </div>
      </div>

      {/* Filters */}
      <div className="bg-white p-6 rounded-[2.5rem] border border-gray-100 shadow-sm">
        <div className="relative">
          <Search className="absolute left-4 top-1/2 -translate-y-1/2 w-5 h-5 text-gray-400" />
          <input
            type="text"
            placeholder="Buscar por cliente, método de pagamento..."
            className="w-full pl-12 pr-4 py-4 bg-gray-50 border border-gray-100 rounded-2xl text-sm font-bold outline-none focus:border-accent transition-all uppercase"
            value={searchTerm}
            onChange={(e) => setSearchTerm(e.target.value)}
          />
        </div>
      </div>

      {/* List */}
      <div className="bg-white rounded-[2.5rem] border border-gray-100 shadow-sm overflow-hidden">
        <div className="overflow-x-auto">
          <table className="w-full text-left">
            <thead>
              <tr className="border-b border-gray-50">
                <th className="px-8 py-6 text-[10px] font-black text-gray-400 uppercase tracking-widest">Data</th>
                <th className="px-8 py-6 text-[10px] font-black text-gray-400 uppercase tracking-widest">Cliente</th>
                <th className="px-8 py-6 text-[10px] font-black text-gray-400 uppercase tracking-widest">Pagamento</th>
                <th className="px-8 py-6 text-[10px] font-black text-gray-400 uppercase tracking-widest text-right">Valor</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-gray-50">
              {filteredSales.map((sale) => (
                <tr 
                  key={sale.id} 
                  className={cn(
                    "hover:bg-gray-50 transition-colors group",
                    (sale.status === 'Cancelado' || sale.status === 'Cancelada' || (sale.total === 0 && !['Em trânsito', 'Concluída', 'Devolvido', 'Devolvida', 'Em mediação', 'Vendido', 'Em preparação'].includes(sale.status || ''))) ? "bg-red-50 opacity-90" : (
                      sale.items?.some((item: any) => item.productId !== 'ML-IMPORT') ? "bg-gray-300/50 opacity-90" : ""
                    )
                  )}
                >
                  <td className="px-8 py-6">
                    <div className="flex items-center gap-3">
                      <div className="p-2 bg-gray-50 rounded-xl text-gray-400">
                        <Calendar className="w-4 h-4" />
                      </div>
                      <span className="text-xs font-black text-gray-900">
                        {sale.createdAt?.toDate ? sale.createdAt.toDate().toLocaleDateString('pt-BR') : new Date(sale.createdAt).toLocaleDateString('pt-BR')}
                      </span>
                    </div>
                  </td>
                  <td className="px-8 py-6">
                    <div className="flex flex-col">
                      <span className="text-xs font-black text-gray-900 uppercase">{sale.customer}</span>
                      <span className="text-[10px] font-bold text-gray-400 uppercase tracking-widest">{sale.seller || 'Sistema'}</span>
                    </div>
                  </td>
                  <td className="px-8 py-6">
                    <span className="px-3 py-1 bg-blue-50 text-blue-600 rounded-full text-[9px] font-black uppercase tracking-widest">
                      {sale.paymentMethod || 'N/A'}
                    </span>
                  </td>
                  <td className="px-8 py-6 text-right font-black text-gray-900 text-xs">
                    {(sale.total || 0).toLocaleString('pt-BR', { style: 'currency', currency: 'BRL' })}
                  </td>
                </tr>
              ))}
              {filteredSales.length === 0 && (
                <tr>
                  <td colSpan={4} className="px-8 py-20 text-center">
                    <div className="flex flex-col items-center gap-4">
                      <div className="w-16 h-16 bg-gray-50 rounded-full flex items-center justify-center">
                        <DollarSign className="w-8 h-8 text-gray-300" />
                      </div>
                      <p className="text-[10px] font-black text-gray-400 uppercase tracking-widest">Nenhuma venda encontrada</p>
                    </div>
                  </td>
                </tr>
              )}
            </tbody>
          </table>
        </div>
      </div>
    </div>
  );
};

export default FinanceiroReceber;
