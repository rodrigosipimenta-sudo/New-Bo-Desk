import React, { useState, useEffect } from 'react';
import { collection, query, onSnapshot, orderBy, addDoc, deleteDoc, doc, serverTimestamp, updateDoc } from 'firebase/firestore';
import { db, handleFirestoreError, OperationType } from '../lib/firebase';
import { motion, AnimatePresence } from 'motion/react';
import { 
  Plus, 
  Trash2, 
  Pencil,
  Search, 
  Filter, 
  Calendar, 
  Receipt, 
  Building2, 
  Building, 
  Package, 
  FileText,
  Upload,
  X,
  TrendingDown,
  ChevronRight
} from 'lucide-react';
import { cn } from '../lib/utils';
import { Expense } from '../types';

const FinanceiroDespesas: React.FC = () => {
  const [expenses, setExpenses] = useState<Expense[]>([]);
  const [loading, setLoading] = useState(true);
  const [isModalOpen, setIsModalOpen] = useState(false);
  const [editingExpense, setEditingExpense] = useState<Expense | null>(null);
  const [searchTerm, setSearchTerm] = useState('');
  const [branchFilter, setBranchFilter] = useState<'all' | 'Matriz' | 'Filial'>('all');
  
  // New Expense form state
  const [formData, setFormData] = useState({
    description: '',
    amount: '',
    date: new Date().toISOString().split('T')[0],
    branch: 'Matriz' as 'Matriz' | 'Filial',
    category: 'Embalagem',
    expenseType: 'Fixo' as 'Fixo' | 'Variável'
  });

  useEffect(() => {
    const q = query(collection(db, 'expenses'), orderBy('date', 'desc'));
    const unsubscribe = onSnapshot(q, (snapshot) => {
      const data = snapshot.docs.map(doc => ({ id: doc.id, ...doc.data() })) as Expense[];
      setExpenses(data);
      setLoading(false);
    }, (error) => {
      console.warn("FinanceiroDespesas query error:", error);
      setLoading(false);
    });
    return () => unsubscribe();
  }, []);

  const handleStartEdit = (expense: Expense) => {
    setEditingExpense(expense);
    setFormData({
      description: expense.description,
      amount: expense.amount.toString(),
      date: expense.date,
      branch: expense.branch,
      category: expense.category,
      expenseType: expense.expenseType || 'Fixo'
    });
    setIsModalOpen(true);
  };

  const handleCloseModal = () => {
    setIsModalOpen(false);
    setEditingExpense(null);
    setFormData({
      description: '',
      amount: '',
      date: new Date().toISOString().split('T')[0],
      branch: 'Matriz',
      category: 'Embalagem',
      expenseType: 'Fixo'
    });
  };

  const handleAddExpense = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!formData.description || !formData.amount) return;

    try {
      if (editingExpense) {
        await updateDoc(doc(db, 'expenses', editingExpense.id), {
          ...formData,
          amount: parseFloat(formData.amount),
          updatedAt: serverTimestamp()
        });
      } else {
        await addDoc(collection(db, 'expenses'), {
          ...formData,
          amount: parseFloat(formData.amount),
          createdAt: serverTimestamp(),
          updatedAt: serverTimestamp()
        });
      }
      setIsModalOpen(false);
      setEditingExpense(null);
      setFormData({
        description: '',
        amount: '',
        date: new Date().toISOString().split('T')[0],
        branch: 'Matriz',
        category: 'Embalagem',
        expenseType: 'Fixo'
      });
    } catch (error) {
      console.error("Error saving expense:", error);
      handleFirestoreError(error, editingExpense ? OperationType.UPDATE : OperationType.CREATE, 'expenses');
    }
  };

  const handleDeleteExpense = async (id: string) => {
    if (!window.confirm('Tem certeza que deseja excluir esta despesa?')) return;
    try {
      await deleteDoc(doc(db, 'expenses', id));
    } catch (error) {
      console.error("Error deleting expense:", error);
      handleFirestoreError(error, OperationType.DELETE, `expenses/${id}`);
    }
  };

  const filteredExpenses = expenses.filter(e => {
    const matchesSearch = e.description.toLowerCase().includes(searchTerm.toLowerCase()) || 
                          e.category.toLowerCase().includes(searchTerm.toLowerCase());
    const matchesBranch = branchFilter === 'all' || e.branch === branchFilter;
    return matchesSearch && matchesBranch;
  });

  const totals = filteredExpenses.reduce((acc, curr) => {
    acc.total += curr.amount;
    if (curr.branch === 'Matriz') acc.matriz += curr.amount;
    else acc.filial += curr.amount;
    
    if (curr.expenseType === 'Fixo') acc.fixo += curr.amount;
    else acc.variavel += curr.amount;

    return acc;
  }, { total: 0, matriz: 0, filial: 0, fixo: 0, variavel: 0 });

  return (
    <div className="p-8 space-y-8">
      {/* Header & Stats */}
      <div className="flex flex-col md:flex-row md:items-center justify-between gap-6">
        <div>
          <h1 className="text-4xl font-black text-gray-900 tracking-tight mb-2 uppercase">Gestão de Insumos</h1>
          <p className="text-sm font-bold text-gray-500 uppercase tracking-widest flex items-center gap-2">
            <Package className="w-4 h-4 text-accent" />
            Controle de custos fixos, variáveis e operacionais
          </p>
        </div>

        <div className="flex items-center gap-4">
          <div className="bg-white p-6 rounded-3xl border border-gray-100 shadow-sm flex gap-6">
            <div>
              <p className="text-[9px] font-black text-gray-400 uppercase tracking-widest mb-1">Custo Fixo</p>
              <p className="text-lg font-black text-gray-900 leading-none">
                R$ {totals.fixo.toLocaleString('pt-BR', { minimumFractionDigits: 2 })}
              </p>
            </div>
            <div className="w-px h-full bg-gray-100" />
            <div>
              <p className="text-[9px] font-black text-gray-400 uppercase tracking-widest mb-1">Custo Variável</p>
              <p className="text-lg font-black text-amber-600 leading-none">
                R$ {totals.variavel.toLocaleString('pt-BR', { minimumFractionDigits: 2 })}
              </p>
            </div>
          </div>
          <button
            onClick={() => setIsModalOpen(true)}
            className="px-8 py-5 bg-accent text-white rounded-3xl font-black uppercase text-xs tracking-widest hover:brightness-110 shadow-xl shadow-accent/20 transition-all active:scale-95 flex items-center gap-3"
          >
            <Plus className="w-5 h-5" />
            Lançar Despesa
          </button>
        </div>
      </div>

      {/* Filters */}
      <div className="bg-white p-6 rounded-[2.5rem] border border-gray-100 shadow-sm flex flex-col md:flex-row gap-4">
        <div className="flex-1 relative">
          <Search className="absolute left-4 top-1/2 -translate-y-1/2 w-5 h-5 text-gray-400" />
          <input
            type="text"
            placeholder="Buscar por descrição ou categoria..."
            className="w-full pl-12 pr-4 py-4 bg-gray-50 border border-gray-100 rounded-2xl text-sm font-bold outline-none focus:border-accent transition-all uppercase"
            value={searchTerm}
            onChange={(e) => setSearchTerm(e.target.value)}
          />
        </div>
        <div className="flex gap-2 p-1 bg-gray-50 rounded-2xl border border-gray-100">
          {(['all', 'Matriz', 'Filial'] as const).map((b) => (
            <button
              key={b}
              onClick={() => setBranchFilter(b)}
              className={cn(
                "px-6 py-3 text-[10px] font-black uppercase tracking-widest rounded-xl transition-all",
                branchFilter === b ? "bg-white text-gray-900 shadow-sm" : "text-gray-400 hover:text-gray-600"
              )}
            >
              {b === 'all' ? 'Todas' : b}
            </button>
          ))}
        </div>
      </div>

      {/* Grid of branch totals */}
      <div className="grid grid-cols-1 md:grid-cols-2 gap-6">
        <div className="bg-white p-8 rounded-[2.5rem] border border-gray-100 shadow-sm relative overflow-hidden group">
          <div className="absolute top-0 right-0 p-8 text-gray-50 group-hover:text-amber-50 transition-colors">
            <Building2 className="w-24 h-24" />
          </div>
          <div className="relative z-10">
            <p className="text-[10px] font-black text-gray-400 uppercase tracking-[0.2em] mb-4">Unidade Matriz</p>
            <h3 className="text-3xl font-black text-gray-900 mb-2">
              R$ {(totals.matriz || 0).toLocaleString('pt-BR', { minimumFractionDigits: 2 })}
            </h3>
            <div className="flex items-center gap-2 text-rose-500 text-[10px] font-black uppercase">
              <TrendingDown className="w-4 h-4" />
              Impacto no Lucro
            </div>
          </div>
        </div>

        <div className="bg-white p-8 rounded-[2.5rem] border border-gray-100 shadow-sm relative overflow-hidden group">
          <div className="absolute top-0 right-0 p-8 text-gray-50 group-hover:text-blue-50 transition-colors">
            <Building className="w-24 h-24" />
          </div>
          <div className="relative z-10">
            <p className="text-[10px] font-black text-gray-400 uppercase tracking-[0.2em] mb-4">Unidade Filial</p>
            <h3 className="text-3xl font-black text-gray-900 mb-2">
              R$ {(totals.filial || 0).toLocaleString('pt-BR', { minimumFractionDigits: 2 })}
            </h3>
            <div className="flex items-center gap-2 text-rose-500 text-[10px] font-black uppercase">
              <TrendingDown className="w-4 h-4" />
              Impacto no Lucro
            </div>
          </div>
        </div>
      </div>

      {/* List */}
      <div className="bg-white rounded-[2.5rem] border border-gray-100 shadow-sm overflow-hidden">
        <div className="overflow-x-auto">
          <table className="w-full text-left">
            <thead>
              <tr className="border-b border-gray-50">
                <th className="px-10 py-6 text-[10px] font-black text-gray-400 uppercase tracking-widest">Data</th>
                <th className="px-10 py-6 text-[10px] font-black text-gray-400 uppercase tracking-widest">Unidade</th>
                <th className="px-10 py-6 text-[10px] font-black text-gray-400 uppercase tracking-widest">Tipo</th>
                <th className="px-10 py-6 text-[10px] font-black text-gray-400 uppercase tracking-widest">Descrição</th>
                <th className="px-10 py-6 text-[10px] font-black text-gray-400 uppercase tracking-widest">Valor</th>
                <th className="px-10 py-6 text-[10px] font-black text-gray-400 uppercase tracking-widest text-right">Ações</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-gray-50">
              {filteredExpenses.map((expense) => (
                <tr key={expense.id} className="hover:bg-gray-50 transition-colors group">
                  <td className="px-10 py-6">
                    <div className="flex items-center gap-3">
                      <div className="p-2 bg-gray-50 rounded-xl text-gray-400">
                        <Calendar className="w-4 h-4" />
                      </div>
                      <span className="text-xs font-black text-gray-900 uppercase">
                        {new Date(expense.date + 'T12:00:00').toLocaleDateString('pt-BR')}
                      </span>
                    </div>
                  </td>
                  <td className="px-10 py-6">
                    <div className={cn(
                      "inline-flex items-center gap-2 px-3 py-1 rounded-full text-[9px] font-black uppercase tracking-widest",
                      expense.branch === 'Matriz' ? "bg-amber-50 text-amber-600" : "bg-blue-50 text-blue-600"
                    )}>
                      {expense.branch === 'Matriz' ? <Building2 className="w-3 h-3" /> : <Building className="w-3 h-3" />}
                      {expense.branch}
                    </div>
                  </td>
                  <td className="px-10 py-6">
                    <span className={cn(
                      "text-[9px] font-black uppercase tracking-widest px-2 py-1 rounded-lg",
                      expense.expenseType === 'Variável' ? "bg-amber-100 text-amber-600" : "bg-gray-100 text-gray-600"
                    )}>
                      {expense.expenseType || 'Fixo'}
                    </span>
                  </td>
                  <td className="px-10 py-6">
                    <div className="flex flex-col">
                      <span className="text-xs font-black text-gray-900 uppercase">{expense.description}</span>
                      <span className="text-[10px] font-bold text-gray-400 uppercase mt-1">{expense.category}</span>
                    </div>
                  </td>
                  <td className="px-10 py-6">
                    <span className="text-xs font-black text-rose-600 uppercase">
                      - R$ {(expense.amount || 0).toLocaleString('pt-BR', { minimumFractionDigits: 2 })}
                    </span>
                  </td>
                  <td className="px-10 py-6 text-right">
                    <div className="flex items-center justify-end gap-2">
                       {expense.attachmentUrl && (
                         <button className="p-2 bg-blue-50 text-blue-600 rounded-xl hover:bg-blue-100 transition-all">
                            <FileText className="w-4 h-4" />
                         </button>
                       )}
                       <button 
                        onClick={() => handleStartEdit(expense)}
                        className="p-2 bg-gray-50 text-gray-400 hover:bg-accent/15 hover:text-accent rounded-xl transition-all"
                        type="button"
                        title="Editar Despesa"
                       >
                        <Pencil className="w-4 h-4" />
                       </button>
                       <button 
                        onClick={() => handleDeleteExpense(expense.id)}
                        className="p-2 bg-gray-50 text-gray-400 hover:bg-rose-50 hover:text-rose-600 rounded-xl transition-all"
                        type="button"
                        title="Excluir Despesa"
                       >
                        <Trash2 className="w-4 h-4" />
                       </button>
                    </div>
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      </div>

      {/* Modal Lançamento */}
      <AnimatePresence>
        {isModalOpen && (
          <div className="fixed inset-0 z-[100] flex items-center justify-center p-4 bg-black/60 backdrop-blur-sm">
            <motion.div
              initial={{ opacity: 0, scale: 0.95, y: 20 }}
              animate={{ opacity: 1, scale: 1, y: 0 }}
              exit={{ opacity: 0, scale: 0.95, y: 20 }}
              className="bg-white w-full max-w-xl rounded-[2.5rem] shadow-2xl overflow-hidden"
            >
              <form onSubmit={handleAddExpense}>
                {/* Modal Header */}
                <div className="p-10 border-b border-gray-100 flex items-center justify-between bg-gray-50/50">
                  <div>
                    <h3 className="text-2xl font-black text-gray-900 tracking-tight uppercase">
                      {editingExpense ? 'Editar Lançamento' : 'Novo Lançamento'}
                    </h3>
                    <p className="text-[10px] font-black text-gray-400 uppercase tracking-widest mt-1">
                      {editingExpense ? 'Atualizar Custos/Consumos Operacionais' : 'Insumos e Consumos Operacionais'}
                    </p>
                  </div>
                  <button
                    type="button"
                    onClick={handleCloseModal}
                    className="p-3 bg-white hover:bg-rose-50 text-gray-400 hover:text-rose-500 rounded-2xl transition-all"
                  >
                    <X className="w-5 h-5" />
                  </button>
                </div>

                {/* Modal Table body */}
                <div className="p-10 space-y-8">
                  <div className="grid grid-cols-2 gap-6">
                    <div className="col-span-2">
                      <label className="block text-[10px] font-black text-gray-400 uppercase tracking-widest mb-2 ml-1">Descrição do Gasto</label>
                      <input
                        required
                        className="w-full bg-gray-50 border-none rounded-2xl px-6 py-4 text-sm font-bold focus:ring-2 focus:ring-accent outline-none"
                        placeholder="Ex: 1000 Caixas de Papelão P"
                        value={formData.description}
                        onChange={(e) => setFormData(prev => ({ ...prev, description: e.target.value }))}
                      />
                    </div>

                    <div>
                      <label className="block text-[10px] font-black text-gray-400 uppercase tracking-widest mb-2 ml-1">Valor Total</label>
                      <div className="relative">
                        <span className="absolute left-6 top-1/2 -translate-y-1/2 text-xs font-black text-gray-400">R$</span>
                        <input
                          required
                          type="number"
                          step="0.01"
                          className="w-full bg-gray-50 border-none rounded-2xl pl-12 pr-6 py-4 text-sm font-bold focus:ring-2 focus:ring-accent outline-none"
                          value={formData.amount}
                          onChange={(e) => setFormData(prev => ({ ...prev, amount: e.target.value }))}
                        />
                      </div>
                    </div>

                    <div>
                      <label className="block text-[10px] font-black text-gray-400 uppercase tracking-widest mb-2 ml-1">Data</label>
                      <input
                        required
                        type="date"
                        className="w-full bg-gray-50 border-none rounded-2xl px-6 py-4 text-sm font-bold focus:ring-2 focus:ring-accent outline-none"
                        value={formData.date}
                        onChange={(e) => setFormData(prev => ({ ...prev, date: e.target.value }))}
                      />
                    </div>

                    <div>
                      <label className="block text-[10px] font-black text-gray-400 uppercase tracking-widest mb-2 ml-1">Unidade Responsável</label>
                      <select
                        className="w-full bg-gray-50 border-none rounded-2xl px-6 py-4 text-sm font-bold focus:ring-2 focus:ring-accent outline-none"
                        value={formData.branch}
                        onChange={(e) => setFormData(prev => ({ ...prev, branch: e.target.value as any }))}
                      >
                        <option value="Matriz">Matriz</option>
                        <option value="Filial">Filial</option>
                      </select>
                    </div>

                    <div>
                      <label className="block text-[10px] font-black text-gray-400 uppercase tracking-widest mb-2 ml-1">Tipo de Custo</label>
                      <div className="flex gap-2 p-1 bg-gray-100 rounded-2xl border border-gray-100">
                        {(['Fixo', 'Variável'] as const).map(type => (
                          <button
                            key={type}
                            type="button"
                            onClick={() => setFormData(prev => ({ ...prev, expenseType: type }))}
                            className={cn(
                              "flex-1 py-3 text-[10px] font-black uppercase tracking-widest rounded-xl transition-all",
                              formData.expenseType === type ? "bg-white text-gray-900 shadow-sm" : "text-gray-400 hover:text-gray-600"
                            )}
                          >
                            {type}
                          </button>
                        ))}
                      </div>
                    </div>

                    <div>
                      <label className="block text-[10px] font-black text-gray-400 uppercase tracking-widest mb-2 ml-1">Categoria</label>
                      <select
                        className="w-full bg-gray-100 border-none rounded-2xl px-6 py-4 text-sm font-bold focus:ring-2 focus:ring-accent outline-none"
                        value={formData.category}
                        onChange={(e) => setFormData(prev => ({ ...prev, category: e.target.value }))}
                      >
                        <option value="Embalagem">Embalagem</option>
                        <option value="Fita Adesiva">Fita Adesiva</option>
                        <option value="Escritório">Escritório</option>
                        <option value="Outros">Outros</option>
                      </select>
                    </div>
                  </div>

                  <div className="bg-gray-50 rounded-[2rem] p-8 border border-dashed border-gray-200">
                     <div className="flex flex-col items-center gap-3">
                        <Upload className="w-8 h-8 text-gray-300" />
                        <p className="text-[10px] font-black text-gray-400 uppercase tracking-widest">Arraste ou clique para anexar comprovante</p>
                     </div>
                  </div>
                </div>

                {/* Modal Footer */}
                <div className="p-10 border-t border-gray-100 bg-gray-50/50 flex gap-4">
                  <button
                    type="button"
                    onClick={handleCloseModal}
                    className="flex-1 py-5 bg-white border border-gray-100 text-gray-400 rounded-3xl font-black uppercase text-[10px] tracking-widest hover:bg-gray-100 transition-all active:scale-95"
                  >
                    Cancelar
                  </button>
                  <button
                    type="submit"
                    className="flex-1 py-5 bg-accent text-white rounded-3xl font-black uppercase text-[10px] tracking-widest shadow-xl shadow-accent/20 hover:brightness-110 shadow-xl transition-all active:scale-95"
                  >
                    {editingExpense ? 'Salvar Alterações' : 'Salvar Despesa'}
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

export default FinanceiroDespesas;
