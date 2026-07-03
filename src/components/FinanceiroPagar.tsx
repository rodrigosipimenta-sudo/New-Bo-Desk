import React, { useState, useEffect } from 'react';
import { collection, query, where, onSnapshot, orderBy, doc, updateDoc, serverTimestamp } from 'firebase/firestore';
import { db } from '../lib/firebase';
import { motion } from 'motion/react';
import { Search, Filter, Calendar, DollarSign, CheckCircle, Clock, AlertTriangle, FileText } from 'lucide-react';
import { cn } from '../lib/utils';

const FinanceiroPagar: React.FC = () => {
  const [records, setRecords] = useState<any[]>([]);
  const [loading, setLoading] = useState(true);
  const [searchTerm, setSearchTerm] = useState('');
  const [filter, setFilter] = useState<'all' | 'pending' | 'paid'>('all');

  useEffect(() => {
    const q = query(
      collection(db, 'financial_records'),
      where('type', '==', 'payable'),
      orderBy('dueDate', 'asc')
    );

    const unsubscribe = onSnapshot(q, (snapshot) => {
      const data = snapshot.docs.map(doc => ({ id: doc.id, ...doc.data() }));
      setRecords(data);
      setLoading(false);
    }, (error) => {
      console.warn("FinanceiroPagar query error:", error);
      setLoading(false);
    });

    return () => unsubscribe();
  }, []);

  const handleTogglePaid = async (record: any) => {
    try {
      const recordRef = doc(db, 'financial_records', record.id);
      await updateDoc(recordRef, {
        status: record.status === 'paid' ? 'pending' : 'paid',
        updatedAt: serverTimestamp()
      });
    } catch (error) {
      console.error("Error updating record:", error);
    }
  };

  const filteredRecords = records.filter(r => {
    const matchesSearch = r.description.toLowerCase().includes(searchTerm.toLowerCase()) || 
                         r.referenceNumber?.toLowerCase().includes(searchTerm.toLowerCase()) ||
                         r.supplierName?.toLowerCase().includes(searchTerm.toLowerCase()) ||
                         (r.referenceNumbers && Array.isArray(r.referenceNumbers) && 
                          r.referenceNumbers.some((ref: string) => ref.includes(searchTerm)));
    const matchesFilter = filter === 'all' || r.status === filter;
    return matchesSearch && matchesFilter;
  });

  const totals = records.reduce((acc, curr) => {
    if (curr.status === 'pending') acc.pending += curr.amount;
    if (curr.status === 'paid') acc.paid += curr.amount;
    acc.total += curr.amount;
    return acc;
  }, { pending: 0, paid: 0, total: 0 });

  return (
    <div className="p-8 space-y-8">
      {/* Header & Stats */}
      <div className="flex flex-col md:flex-row md:items-center justify-between gap-6">
        <div>
          <h1 className="text-4xl font-black text-gray-900 tracking-tight mb-2 uppercase">Contas a Pagar</h1>
          <p className="text-sm font-bold text-gray-500 uppercase tracking-widest flex items-center gap-2">
            <Calendar className="w-4 h-4 text-accent" />
            Gestão de obrigações e vencimentos
          </p>
        </div>

        <div className="grid grid-cols-2 lg:grid-cols-3 gap-4">
          <div className="bg-white p-6 rounded-3xl border border-gray-100 shadow-sm">
            <p className="text-[10px] font-black text-gray-400 uppercase tracking-widest mb-1">Total Pendente</p>
            <p className="text-2xl font-black text-rose-600">
              {totals.pending.toLocaleString('pt-BR', { style: 'currency', currency: 'BRL' })}
            </p>
          </div>
          <div className="bg-white p-6 rounded-3xl border border-gray-100 shadow-sm">
            <p className="text-[10px] font-black text-gray-400 uppercase tracking-widest mb-1">Total Pago</p>
            <p className="text-2xl font-black text-emerald-600">
              {totals.paid.toLocaleString('pt-BR', { style: 'currency', currency: 'BRL' })}
            </p>
          </div>
        </div>
      </div>

      {/* Filters */}
      <div className="bg-white p-6 rounded-[2.5rem] border border-gray-100 shadow-sm flex flex-col md:flex-row gap-4">
        <div className="flex-1 relative">
          <Search className="absolute left-4 top-1/2 -translate-y-1/2 w-5 h-5 text-gray-400" />
          <input
            type="text"
            placeholder="Buscar por descrição ou número da NF-e..."
            className="w-full pl-12 pr-4 py-4 bg-gray-50 border border-gray-100 rounded-2xl text-sm font-bold outline-none focus:border-accent transition-all uppercase"
            value={searchTerm}
            onChange={(e) => setSearchTerm(e.target.value)}
          />
        </div>
        <div className="flex gap-2 p-1 bg-gray-50 rounded-2xl border border-gray-100">
          {(['all', 'pending', 'paid'] as const).map((f) => (
            <button
              key={f}
              onClick={() => setFilter(f)}
              className={cn(
                "px-6 py-3 text-[10px] font-black uppercase tracking-widest rounded-xl transition-all",
                filter === f ? "bg-white text-gray-900 shadow-sm" : "text-gray-400 hover:text-gray-600"
              )}
            >
              {f === 'all' ? 'Todos' : f === 'pending' ? 'Pendentes' : 'Pagos'}
            </button>
          ))}
        </div>
      </div>

      {/* List */}
      <div className="bg-white rounded-[2.5rem] border border-gray-100 shadow-sm overflow-hidden">
        <div className="overflow-x-auto">
          <table className="w-full text-left">
            <thead>
              <tr className="border-b border-gray-50">
                <th className="px-8 py-6 text-[10px] font-black text-gray-400 uppercase tracking-widest">Vencimento</th>
                <th className="px-8 py-6 text-[10px] font-black text-gray-400 uppercase tracking-widest">Fornecedor</th>
                <th className="px-8 py-6 text-[10px] font-black text-gray-400 uppercase tracking-widest">Descrição</th>
                <th className="px-8 py-6 text-[10px] font-black text-gray-400 uppercase tracking-widest">Referência</th>
                <th className="px-8 py-6 text-[10px] font-black text-gray-400 uppercase tracking-widest">Valor</th>
                <th className="px-8 py-6 text-[10px] font-black text-gray-400 uppercase tracking-widest">Status</th>
                <th className="px-8 py-6 text-[10px] font-black text-gray-400 uppercase tracking-widest text-right">Ações</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-gray-50">
              {filteredRecords.map((record) => {
                const isOverdue = new Date(record.dueDate) < new Date() && record.status === 'pending';
                
                return (
                  <tr key={record.id} className="hover:bg-gray-50 transition-colors group">
                    <td className="px-8 py-6">
                      <div className="flex items-center gap-3">
                        <div className={cn(
                          "p-2 rounded-xl",
                          isOverdue ? "bg-rose-50 text-rose-600" : "bg-gray-50 text-gray-400"
                        )}>
                          <Calendar className="w-4 h-4" />
                        </div>
                        <span className={cn("text-xs font-black", isOverdue ? "text-rose-600" : "text-gray-900")}>
                          {new Date(record.dueDate).toLocaleDateString('pt-BR')}
                        </span>
                      </div>
                    </td>
                    <td className="px-8 py-6 text-[10px] font-black text-gray-400 tracking-tight uppercase">
                      {record.supplierName || '---'}
                    </td>
                    <td className="px-8 py-6">
                      <div className="flex flex-col">
                        <span className="text-xs font-black text-gray-900 uppercase">{record.description}</span>
                        <div className="flex items-center gap-2 mt-1">
                          <span className="text-[10px] font-bold text-gray-400 uppercase tracking-widest">{record.category}</span>
                          {record.billingClosingDate && (
                            <span className="bg-blue-50 text-blue-600 px-1.5 py-0.5 rounded text-[8px] font-black uppercase">
                              Unificado {new Date(record.billingClosingDate + 'T12:00:00').toLocaleDateString('pt-BR', { day: '2-digit', month: '2-digit' })}
                            </span>
                          )}
                        </div>
                      </div>
                    </td>
                    <td className="px-8 py-6">
                      <div className="flex items-center gap-2">
                        <FileText className="w-3 h-3 text-accent" />
                        <span className="text-[10px] font-black text-gray-600">{record.referenceNumber || 'N/A'}</span>
                      </div>
                    </td>
                    <td className="px-8 py-6 font-black text-gray-900 text-xs">
                      {record.amount.toLocaleString('pt-BR', { style: 'currency', currency: 'BRL' })}
                    </td>
                    <td className="px-8 py-6">
                      <span className={cn(
                        "px-3 py-1 rounded-full text-[9px] font-black uppercase tracking-widest",
                        record.status === 'paid' ? "bg-emerald-50 text-emerald-600" : "bg-amber-50 text-amber-600"
                      )}>
                        {record.status === 'paid' ? 'Pago' : 'Pendente'}
                      </span>
                    </td>
                    <td className="px-8 py-6 text-right">
                      <button 
                        onClick={() => handleTogglePaid(record)}
                        className={cn(
                          "p-2 rounded-xl transition-all active:scale-95",
                          record.status === 'paid' 
                            ? "bg-emerald-50 text-emerald-600 hover:bg-emerald-100" 
                            : "bg-gray-50 text-gray-400 hover:bg-accent hover:text-white"
                        )}
                      >
                        <CheckCircle className="w-4 h-4" />
                      </button>
                    </td>
                  </tr>
                );
              })}
              {filteredRecords.length === 0 && (
                <tr>
                  <td colSpan={6} className="px-8 py-20 text-center">
                    <div className="flex flex-col items-center gap-4">
                      <div className="w-16 h-16 bg-gray-50 rounded-full flex items-center justify-center">
                        <AlertTriangle className="w-8 h-8 text-gray-300" />
                      </div>
                      <p className="text-[10px] font-black text-gray-400 uppercase tracking-widest">Nenhuma conta a pagar encontrada</p>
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

export default FinanceiroPagar;
