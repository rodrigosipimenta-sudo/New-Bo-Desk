import React, { useState, useEffect, useMemo } from 'react';
import { collection, query, orderBy, onSnapshot, doc, updateDoc, writeBatch, serverTimestamp, deleteDoc, getDocs, where, limit } from 'firebase/firestore';
import { db, handleFirestoreError, OperationType } from '../lib/firebase';
import { InterBranchTransaction, Product } from '../types';
import { motion, AnimatePresence } from 'motion/react';
import { 
  Building2, ArrowRightLeft, CheckCircle2, Clock, Search, Filter, 
  ArrowUpRight, ArrowDownLeft, ReceiptText, Trash2, Plus, X, 
  FileText, Undo2, Calendar, RefreshCw, User2, MessageSquare, Tag
} from 'lucide-react';
import { cn } from '../lib/utils';

// Local storage or state-based logged-in user simulation/retrieval 
// (or passed down if needed, but we can simulate/read from firebase authentication too)
interface InterBranchTransactionsProps {
  branches: { id: string, name: string }[];
  products: Product[];
}

interface StockMovement {
  id?: string;
  date: string;
  user: string;
  branch: string;
  ref: string;
  productId: string;
  sku: string;
  description: string;
  qty: number;
  prevQuantity: number;
  newQuantity: number;
  createdAt: any;
}

export default function InterBranchTransactions({ branches, products }: InterBranchTransactionsProps) {
  const [transactions, setTransactions] = useState<InterBranchTransaction[]>([]);
  const [movements, setMovements] = useState<StockMovement[]>([]);
  const [activeTab, setActiveTab] = useState<'transfers' | 'reconciliation' | 'movements'>('transfers');
  
  const [loading, setLoading] = useState(true);
  const [movementsLoading, setMovementsLoading] = useState(false);
  const [searchTerm, setSearchTerm] = useState('');
  
  // Filtering & Search state
  const [statusFilter, setStatusFilter] = useState<'Todos' | 'Em aberto' | 'Parcial' | 'Quitado' | 'Cancelado'>('Todos');
  const [selectedBranch, setSelectedBranch] = useState<string>('Todos');
  const [periodFilter, setPeriodFilter] = useState<'all' | 'today' | 'week' | 'month' | 'custom'>('all');
  const [startDate, setStartDate] = useState('');
  const [endDate, setEndDate] = useState('');

  // Modals & Forms
  const [isNewTxModalOpen, setIsNewTxModalOpen] = useState(false);
  const [txType, setTxType] = useState<'Transferência' | 'Devolução' | 'Reposição'>('Transferência');
  const [selectedProductId, setSelectedProductId] = useState('');
  const [fromBranchName, setFromBranchName] = useState('Irmãos Pimenta');
  const [toBranchName, setToBranchName] = useState('Desk On Click');
  const [txQuantity, setTxQuantity] = useState(1);
  const [txObservation, setTxObservation] = useState('');
  const [txNfeNumber, setTxNfeNumber] = useState('');
  const [txSaleNumber, setTxSaleNumber] = useState('');
  const [txPrice, setTxPrice] = useState(0);

  const [changeStatusId, setChangeStatusId] = useState<string | null>(null);
  const [newStatusValue, setNewStatusValue] = useState<'Em aberto' | 'Parcial' | 'Quitado' | 'Cancelado'>('Quitado');
  const [deleteId, setDeleteId] = useState<string | null>(null);
  const [isSettleModalOpen, setIsSettleModalOpen] = useState(false);
  const [settleFromBranch, setSettleFromBranch] = useState('Desk On Click');
  const [settleToBranch, setSettleToBranch] = useState('Irmãos Pimenta');

  // Load Transactions
  useEffect(() => {
    const q = query(collection(db, 'interBranchTransactions'), orderBy('createdAt', 'desc'));
    const unsub = onSnapshot(q, (snap) => {
      setTransactions(snap.docs.map(d => ({ id: d.id, ...d.data() })) as any);
      setLoading(false);
    }, (error) => {
      handleFirestoreError(error, OperationType.LIST, 'interBranchTransactions');
    });
    return () => unsub();
  }, []);

  // Load Stock Movements for Auditor's Tab
  useEffect(() => {
    if (activeTab !== 'movements') return;
    setMovementsLoading(true);
    const q = query(collection(db, 'stockMovements'), orderBy('createdAt', 'desc'), limit(300));
    const unsub = onSnapshot(q, (snap) => {
      setMovements(snap.docs.map(d => ({ id: d.id, ...d.data() })) as any);
      setMovementsLoading(false);
    }, (error) => {
      console.error("Erro ao carregar movimentações:", error);
      setMovementsLoading(false);
    });
    return () => unsub();
  }, [activeTab]);

  // Set the default from/to branch correctly
  useEffect(() => {
    if (branches.length >= 2) {
      setFromBranchName(branches[0].name);
      setToBranchName(branches[1].name);
    }
  }, [branches]);

  // Handle product change to suggest price
  const handleProductSelectionChange = (prodId: string) => {
    setSelectedProductId(prodId);
    const prod = products.find(p => p.id === prodId);
    if (prod) {
      setTxPrice(prod.cost || prod.sellingPrice || 0);
    }
  };

  // Safe username simulation
  const currentUserDisplay = useMemo(() => {
    try {
      const persistedUser = localStorage.getItem('user');
      if (persistedUser) {
        const u = JSON.parse(persistedUser);
        return u.name || u.displayName || u.email || 'Usuário Conciliador';
      }
    } catch {}
    return 'Administrador';
  }, []);

  // Normalized balance computation per branch
  const branchBalances = useMemo(() => {
    const balances: Record<string, number> = {};
    branches.forEach(b => balances[b.name] = 0);
    // Explicit list in case branches are loading slowly
    if (!balances['Irmãos Pimenta']) balances['Irmãos Pimenta'] = 0;
    if (!balances['Desk On Click']) balances['Desk On Click'] = 0;

    transactions.forEach(t => {
      // Backwards-compatible mapped values
      let from = t.fromBranch === 'Matriz' ? 'Irmãos Pimenta' : (t.fromBranch === 'Filial' ? 'Desk On Click' : t.fromBranch);
      let to = t.toBranch === 'Matriz' ? 'Irmãos Pimenta' : (t.toBranch === 'Filial' ? 'Desk On Click' : t.toBranch);

      if (from === to) return;

      const isPending = t.status === 'Pendente' || t.status === 'Em aberto' || t.status === 'Parcial';
      if (isPending) {
        // Creditor (gave stock) gets credited the totalValue of goods
        balances[from] = (balances[from] || 0) + t.totalValue;
        // Debtor (received storage) owes that totalValue of goods (negative value)
        balances[to] = (balances[to] || 0) - t.totalValue;
      }
    });

    return balances;
  }, [transactions, branches]);

  // Filtering transactions
  const filteredTransactions = useMemo(() => {
    return transactions.filter(t => {
      // Norm branch names
      let from = t.fromBranch === 'Matriz' ? 'Irmãos Pimenta' : (t.fromBranch === 'Filial' ? 'Desk On Click' : t.fromBranch);
      let to = t.toBranch === 'Matriz' ? 'Irmãos Pimenta' : (t.toBranch === 'Filial' ? 'Desk On Click' : t.toBranch);

      // Status filter mapping (legacy 'Pendente' == 'Em aberto', 'Liquidado' == 'Quitado')
      const legacyStatus = t.status;
      const displayStatus = legacyStatus === 'Pendente' ? 'Em aberto' : (legacyStatus === 'Liquidado' ? 'Quitado' : legacyStatus);

      const matchesStatus = statusFilter === 'Todos' || displayStatus === statusFilter;
      const matchesBranch = selectedBranch === 'Todos' || from === selectedBranch || to === selectedBranch;

      const desc = (t.description || '').toLowerCase();
      const sku = (t.productSku || '').toLowerCase();
      const observ = (t.observation || '').toLowerCase();
      const userRes = ((t as any).responsibleUser || '').toLowerCase();
      const saleRef = ((t as any).saleNumber || '').toLowerCase();
      const nfeRef = ((t as any).nfeNumber || '').toLowerCase();

      const matchesSearch = searchTerm === '' || 
                            desc.includes(searchTerm.toLowerCase()) || 
                            sku.includes(searchTerm.toLowerCase()) || 
                            observ.includes(searchTerm.toLowerCase()) ||
                            userRes.includes(searchTerm.toLowerCase()) ||
                            saleRef.includes(searchTerm.toLowerCase()) ||
                            nfeRef.includes(searchTerm.toLowerCase());

      // Period filtering
      let matchesPeriod = true;
      if (periodFilter !== 'all' && t.date) {
        const txDateObj = new Date(t.date);
        const todayStr = new Date().toISOString().split('T')[0];
        
        if (periodFilter === 'today') {
          matchesPeriod = t.date === todayStr;
        } else if (periodFilter === 'week') {
          const sevenDaysAgo = new Date();
          sevenDaysAgo.setDate(sevenDaysAgo.getDate() - 7);
          matchesPeriod = txDateObj >= sevenDaysAgo;
        } else if (periodFilter === 'month') {
          const thirtyDaysAgo = new Date();
          thirtyDaysAgo.setDate(thirtyDaysAgo.getDate() - 30);
          matchesPeriod = txDateObj >= thirtyDaysAgo;
        } else if (periodFilter === 'custom' && startDate && endDate) {
          const start = new Date(startDate);
          const end = new Date(endDate);
          end.setHours(23, 59, 59, 999);
          matchesPeriod = txDateObj >= start && txDateObj <= end;
        }
      }

      const isDiffBranch = from !== to;
      return matchesStatus && matchesBranch && matchesSearch && matchesPeriod && isDiffBranch;
    });
  }, [transactions, statusFilter, selectedBranch, searchTerm, periodFilter, startDate, endDate]);

  // Filter movements for the movements tab
  const filteredMovements = useMemo(() => {
    return movements.filter(m => {
      const desc = (m.description || '').toLowerCase();
      const sku = (m.sku || '').toLowerCase();
      const ref = (m.ref || '').toLowerCase();
      const user = (m.user || '').toLowerCase();
      const branch = (m.branch || '').toLowerCase();

      const matchesSearch = searchTerm === '' || 
                            desc.includes(searchTerm.toLowerCase()) || 
                            sku.includes(searchTerm.toLowerCase()) || 
                            ref.includes(searchTerm.toLowerCase()) || 
                            user.includes(searchTerm.toLowerCase()) || 
                            branch.includes(searchTerm.toLowerCase());

      let matchesPeriod = true;
      if (periodFilter !== 'all' && m.date) {
        const mvDateObj = new Date(m.date);
        const todayStr = new Date().toISOString().split('T')[0];
        const mDateOnly = m.date.split('T')[0];
        
        if (periodFilter === 'today') {
          matchesPeriod = mDateOnly === todayStr;
        } else if (periodFilter === 'week') {
          const sevenDaysAgo = new Date();
          sevenDaysAgo.setDate(sevenDaysAgo.getDate() - 7);
          matchesPeriod = mvDateObj >= sevenDaysAgo;
        } else if (periodFilter === 'month') {
          const thirtyDaysAgo = new Date();
          thirtyDaysAgo.setDate(thirtyDaysAgo.getDate() - 30);
          matchesPeriod = mvDateObj >= thirtyDaysAgo;
        } else if (periodFilter === 'custom' && startDate && endDate) {
          const start = new Date(startDate);
          const end = new Date(endDate);
          end.setHours(23, 59, 59, 999);
          matchesPeriod = mvDateObj >= start && mvDateObj <= end;
        }
      }

      return matchesSearch && matchesPeriod;
    });
  }, [movements, searchTerm, periodFilter, startDate, endDate]);

  // Submit manual internal move (Devolução / Reposição / Direct)
  const handleSubmitNewTx = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!selectedProductId) return alert('Por favor selecione o produto.');
    if (fromBranchName === toBranchName) return alert('Filiais de Origem e Destino devem ser diferentes.');
    if (txQuantity <= 0) return alert('Defina uma quantidade válida.');

    const product = products.find(p => p.id === selectedProductId);
    if (!product) return alert('Produto inválido.');

    const qtyAvail = product.stockBreakdown?.[fromBranchName] || 0;
    if (qtyAvail < txQuantity && txType === 'Transferência') {
      const confirmForce = confirm(`Estoque insuficiente no estoque de origem (${fromBranchName} possui ${qtyAvail} un). Deseja continuar e deixar o estoque negativo?`);
      if (!confirmForce) return;
    }

    try {
      const batch = writeBatch(db);

      // Create InterBranch Transaction Document
      const transRef = doc(collection(db, 'interBranchTransactions'));
      const parsedValue = txQuantity * txPrice;

      const recordData = {
        date: new Date().toISOString().split('T')[0],
        time: new Date().toLocaleTimeString('pt-BR'),
        fromBranch: fromBranchName,
        toBranch: toBranchName,
        productId: selectedProductId,
        productSku: product.sku,
        description: `${txType} Manual - ${product.description}`,
        quantity: txQuantity,
        unitPrice: txPrice,
        totalValue: parsedValue,
        status: txType === 'Devolução' ? 'Quitado' : 'Em aberto',
        nfeNumber: txNfeNumber || '',
        saleNumber: txSaleNumber || '',
        responsibleUser: currentUserDisplay,
        observation: txObservation || `${txType} manual registrada no sistema de conciliação.`,
        createdAt: serverTimestamp(),
        updatedAt: serverTimestamp()
      };

      batch.set(transRef, recordData);

      // Increment stockBreakdown for Destination and Decrement for Origin
      const productRef = doc(db, "products", selectedProductId);

      const beforeBranchFromStock = product.stockBreakdown?.[fromBranchName] || 0;
      const beforeBranchToStock = product.stockBreakdown?.[toBranchName] || 0;

      const newFromStock = beforeBranchFromStock - txQuantity;
      const newToStock = beforeBranchToStock + txQuantity;

      batch.update(productRef, {
        [`stockBreakdown.${fromBranchName}`]: newFromStock,
        [`stockBreakdown.${toBranchName}`]: newToStock,
        updatedAt: serverTimestamp()
      });

      // Log two stock movements (deduction in origin, addition in destination)
      const moveRefFrom = doc(collection(db, 'stockMovements'));
      batch.set(moveRefFrom, {
        date: new Date().toISOString(),
        user: currentUserDisplay,
        branch: fromBranchName,
        ref: `${txType} Manual (Origem) #${transRef.id.slice(-6)}`,
        productId: selectedProductId,
        sku: product.sku,
        description: product.description,
        qty: -txQuantity,
        prevQuantity: beforeBranchFromStock,
        newQuantity: newFromStock,
        createdAt: serverTimestamp()
      });

      const moveRefTo = doc(collection(db, 'stockMovements'));
      batch.set(moveRefTo, {
        date: new Date().toISOString(),
        user: currentUserDisplay,
        branch: toBranchName,
        ref: `${txType} Manual (Destino) #${transRef.id.slice(-6)}`,
        productId: selectedProductId,
        sku: product.sku,
        description: product.description,
        qty: txQuantity,
        prevQuantity: beforeBranchToStock,
        newQuantity: newToStock,
        createdAt: serverTimestamp()
      });

      await batch.commit();

      alert('Lançamento registrado com acerto de estoques correspondentes!');
      setIsNewTxModalOpen(false);
      setSelectedProductId('');
      setTxObservation('');
      setTxNfeNumber('');
      setTxSaleNumber('');
      setTxQuantity(1);
    } catch (e) {
      console.error(e);
      alert('Erro ao registrar transação e estoques.');
    }
  };

  // Change status of simple Transaction
  const handleStatusChangeSubmit = async () => {
    if (!changeStatusId) return;

    try {
      await updateDoc(doc(db, 'interBranchTransactions', changeStatusId), {
        status: newStatusValue,
        liquidatedAt: newStatusValue === 'Quitado' ? serverTimestamp() : null,
        updatedAt: serverTimestamp()
      });
      alert('Status da transação atualizado com sucesso!');
      setChangeStatusId(null);
    } catch (err) {
      handleFirestoreError(err, OperationType.UPDATE, `interBranchTransactions/${changeStatusId}`);
    }
  };

  // Settle all mutual open balances ("Quitar Débitos Internos")
  const handleSettleAllBalances = async (e: React.FormEvent) => {
    e.preventDefault();
    if (settleFromBranch === settleToBranch) return alert("Origem e Destino devem ser diferentes.");

    try {
      // Find all pending transactions from settleFromBranch to settleToBranch
      const q = query(
        collection(db, 'interBranchTransactions'), 
        where('fromBranch', 'in', [settleFromBranch, settleFromBranch === 'Desk On Click' ? 'Filial' : '']),
        where('status', 'in', ['Pendente', 'Em aberto', 'Parcial'])
      );
      const snap = await getDocs(q);
      const targets = snap.docs.filter(doc => {
        const d = doc.data();
        const normToBranch = d.toBranch === 'Matriz' ? 'Irmãos Pimenta' : (d.toBranch === 'Filial' ? 'Desk On Click' : d.toBranch);
        return normToBranch === settleToBranch;
      });

      if (targets.length === 0) {
        alert(`Não há débitos pendentes em aberto de ${settleFromBranch} com ${settleToBranch}.`);
        setIsSettleModalOpen(false);
        return;
      }

      if (!confirm(`Confirmar acerto e quitação de ${targets.length} débitos em aberto de ${settleFromBranch} com ${settleToBranch}?`)) return;

      const batch = writeBatch(db);
      targets.forEach(tDoc => {
        batch.update(tDoc.ref, {
          status: 'Quitado',
          observation: `${tDoc.data().observation || ''} (Saldado via acerto coletivo inter-filial em ${new Date().toLocaleDateString()}).`,
          liquidatedAt: serverTimestamp(),
          updatedAt: serverTimestamp()
        });
      });

      await batch.commit();
      alert(`Sucesso! ${targets.length} lançamentos quitados no fechamento inter-filial.`);
      setIsSettleModalOpen(false);
    } catch (err) {
      console.error(err);
      alert('Erro ao quitar lançamentos pendentes.');
    }
  };

  // Delete transaction record
  const handleDeleteTx = async () => {
    if (!deleteId) return;

    try {
      await deleteDoc(doc(db, 'interBranchTransactions', deleteId));
      alert('Registro de transferência removido!');
      setDeleteId(null);
    } catch (err) {
      handleFirestoreError(err, OperationType.DELETE, `interBranchTransactions/${deleteId}`);
    }
  };

  return (
    <div className="space-y-8 animate-in fade-in duration-500 font-sans text-gray-900 pb-16">
      
      {/* Dynamic Status Badges Helper Map */}
      {/* Add Direct Modals here */}
      
      {/* 1. Modal Change Status */}
      <AnimatePresence>
        {changeStatusId && (
          <div className="fixed inset-0 z-[100] flex items-center justify-center p-4 bg-black/60 backdrop-blur-sm">
            <motion.div
              initial={{ opacity: 0, scale: 0.95 }}
              animate={{ opacity: 1, scale: 1 }}
              exit={{ opacity: 0, scale: 0.95 }}
              className="bg-white rounded-2xl p-8 max-w-md w-full shadow-2xl border border-gray-100"
            >
              <div className="flex items-center gap-4 mb-6">
                <div className="w-12 h-12 bg-accent/10 rounded-2xl flex items-center justify-center">
                  <RefreshCw className="w-6 h-6 text-accent" />
                </div>
                <div>
                  <h4 className="text-lg font-black text-gray-900 tracking-tight uppercase leading-none">Alterar Status</h4>
                  <p className="text-[10px] font-black text-accent uppercase tracking-widest mt-1">Acertos de Conciliação</p>
                </div>
              </div>

              <div className="space-y-4 mb-8">
                <label className="text-[10px] font-black text-gray-400 uppercase tracking-widest pl-1 block">Escolha o Novo Status</label>
                <div className="grid grid-cols-2 gap-3">
                  {(['Em aberto', 'Parcial', 'Quitado', 'Cancelado'] as const).map((st) => (
                    <button
                      key={st}
                      type="button"
                      onClick={() => setNewStatusValue(st)}
                      className={cn(
                        "py-3 rounded-xl text-xs font-black uppercase tracking-widest border transition-all",
                        newStatusValue === st 
                          ? "bg-accent text-white border-accent shadow-md shadow-accent/15"
                          : "bg-gray-50 text-gray-500 border-gray-100 hover:bg-gray-100"
                      )}
                    >
                      {st}
                    </button>
                  ))}
                </div>
              </div>

              <div className="flex gap-4">
                <button
                  type="button"
                  onClick={() => setChangeStatusId(null)}
                  className="flex-1 px-4 py-3 bg-gray-50 text-gray-500 rounded-xl text-[10px] font-black uppercase tracking-widest hover:bg-gray-100 transition-all"
                >
                  Voltar
                </button>
                <button
                  type="button"
                  onClick={handleStatusChangeSubmit}
                  className="flex-1 px-4 py-3 bg-accent text-white rounded-xl text-[10px] font-black uppercase tracking-widest hover:bg-accent-hover transition-all shadow-lg"
                >
                  Confirmar
                </button>
              </div>
            </motion.div>
          </div>
        )}
      </AnimatePresence>

      {/* 2. Modal Delete confirmation */}
      <AnimatePresence>
        {deleteId && (
          <div className="fixed inset-0 z-[100] flex items-center justify-center p-4 bg-black/60 backdrop-blur-sm">
            <motion.div
              initial={{ opacity: 0, scale: 0.95 }}
              animate={{ opacity: 1, scale: 1 }}
              exit={{ opacity: 0, scale: 0.95 }}
              className="bg-white rounded-2xl p-8 max-w-md w-full shadow-2xl border border-rose-100"
            >
              <div className="flex items-center gap-4 mb-6">
                <div className="w-12 h-12 bg-rose-50 rounded-2xl flex items-center justify-center">
                  <Trash2 className="w-6 h-6 text-rose-600" />
                </div>
                <div>
                  <h4 className="text-lg font-black text-gray-900 tracking-tight uppercase">Confirmar Exclusão</h4>
                  <p className="text-[10px] font-black text-rose-600 uppercase tracking-widest">Ações Irreversíveis</p>
                </div>
              </div>

              <p className="text-sm text-gray-600 mb-8 font-medium leading-relaxed">
                Tem certeza de que deseja remover permanentemente este registro de transferência do banco de dados?
              </p>

              <div className="flex gap-4">
                <button
                  type="button"
                  onClick={() => setDeleteId(null)}
                  className="flex-1 px-4 py-3 bg-gray-50 text-gray-500 rounded-xl text-[10px] font-black uppercase tracking-widest hover:bg-gray-100 transition-all"
                >
                  Cancelar
                </button>
                <button
                  type="button"
                  onClick={handleDeleteTx}
                  className="flex-1 px-4 py-3 bg-rose-500 text-white rounded-xl text-[10px] font-black uppercase tracking-widest hover:bg-rose-600 transition-all shadow-lg shadow-rose-500/10"
                >
                  Confirmar Exclusão
                </button>
              </div>
            </motion.div>
          </div>
        )}
      </AnimatePresence>

      {/* 3. Modal Settle / Close Debits collectively */}
      <AnimatePresence>
        {isSettleModalOpen && (
          <div className="fixed inset-0 z-[100] flex items-center justify-center p-4 bg-black/60 backdrop-blur-sm">
            <motion.div
              initial={{ opacity: 0, scale: 0.95 }}
              animate={{ opacity: 1, scale: 1 }}
              exit={{ opacity: 0, scale: 0.95 }}
              className="bg-white rounded-[32px] p-8 max-w-md w-full shadow-2xl border border-gray-100"
            >
              <div className="flex items-center gap-4 mb-6">
                <div className="w-12 h-12 bg-emerald-50 rounded-2xl flex items-center justify-center">
                  <CheckCircle2 className="w-6 h-6 text-emerald-600" />
                </div>
                <div>
                  <h4 className="text-lg font-black text-gray-900 tracking-tight uppercase">Quitar Débitos de Estoque</h4>
                  <p className="text-[10px] font-black text-emerald-600 uppercase tracking-widest">Acordo Inter-filial</p>
                </div>
              </div>

              <form onSubmit={handleSettleAllBalances} className="space-y-4">
                <div>
                  <label className="text-[10px] font-black text-gray-400 uppercase tracking-widest pl-1 block mb-2">Quem cedeu o estoque (Credor)</label>
                  <select
                    value={settleFromBranch}
                    onChange={(e) => setSettleFromBranch(e.target.value)}
                    className="w-full px-4 py-3 bg-gray-50 border border-gray-100 rounded-xl text-xs font-bold outline-none focus:border-accent"
                  >
                    <option value="Irmãos Pimenta">Irmãos Pimenta (Matriz)</option>
                    <option value="Desk On Click">Desk On Click (Filial)</option>
                  </select>
                </div>

                <div>
                  <label className="text-[10px] font-black text-gray-400 uppercase tracking-widest pl-1 block mb-2">Quem deve repor / acertar (Devedor)</label>
                  <select
                    value={settleToBranch}
                    onChange={(e) => setSettleToBranch(e.target.value)}
                    className="w-full px-4 py-3 bg-gray-50 border border-gray-100 rounded-xl text-xs font-bold outline-none focus:border-accent"
                  >
                    <option value="Desk On Click">Desk On Click (Filial)</option>
                    <option value="Irmãos Pimenta">Irmãos Pimenta (Matriz)</option>
                  </select>
                </div>

                <p className="text-[11px] text-gray-400 font-medium italic mt-4 bg-emerald-50/40 p-3 rounded-xl border border-emerald-100/30">
                  Aviso: Isso marcará TODAS as movimentações de estoque pendentes que saíram do Credor para suprir o Devedor como "Quitado".
                </p>

                <div className="flex gap-4 mt-8">
                  <button
                    type="button"
                    onClick={() => setIsSettleModalOpen(false)}
                    className="flex-1 px-4 py-3 bg-gray-50 text-gray-500 rounded-xl text-[10px] font-black uppercase tracking-widest hover:bg-gray-100 transition-all font-sans"
                  >
                    Voltar
                  </button>
                  <button
                    type="submit"
                    className="flex-1 px-4 py-3 bg-emerald-500 text-white rounded-xl text-[10px] font-black uppercase tracking-widest hover:bg-emerald-600 transition-all shadow-lg font-sans"
                  >
                    Quitar Lançamentos
                  </button>
                </div>
              </form>
            </motion.div>
          </div>
        )}
      </AnimatePresence>

      {/* 4. Modal Register manual entry (Wizard) */}
      <AnimatePresence>
        {isNewTxModalOpen && (
          <div className="fixed inset-0 z-[100] flex items-center justify-center p-4 bg-black/60 backdrop-blur-sm">
            <motion.div
              initial={{ opacity: 0, scale: 0.95 }}
              animate={{ opacity: 1, scale: 1 }}
              exit={{ opacity: 0, scale: 0.95 }}
              className="bg-white rounded-[32px] p-8 max-w-xl w-full shadow-2xl border border-gray-100 max-h-[90vh] overflow-y-auto custom-scrollbar"
            >
              <div className="flex items-center justify-between mb-6 border-b border-gray-50 pb-4">
                <div className="flex items-center gap-4">
                  <div className="w-12 h-12 bg-accent/10 rounded-2xl flex items-center justify-center">
                    <Plus className="w-6 h-6 text-accent" />
                  </div>
                  <div>
                    <h4 className="text-lg font-black text-gray-900 tracking-tight uppercase leading-none">Novo Movimento Interempresas</h4>
                    <p className="text-[10px] font-black text-accent uppercase tracking-widest mt-1">Conciliação de Estoque</p>
                  </div>
                </div>
                <button
                  onClick={() => setIsNewTxModalOpen(false)}
                  className="p-2 text-gray-400 hover:text-gray-900 bg-gray-50 rounded-lg"
                >
                  <X className="w-5 h-5" />
                </button>
              </div>

              {/* Action tabs inside modal to set quick values */}
              <div className="grid grid-cols-3 gap-2 mb-6">
                {(['Transferência', 'Devolução', 'Reposição'] as const).map((t) => (
                  <button
                    key={t}
                    type="button"
                    onClick={() => {
                      setTxType(t);
                      if (t === 'Devolução') {
                        // Devolution: Filial returns stock to Matriz
                        setFromBranchName('Desk On Click');
                        setToBranchName('Irmãos Pimenta');
                        setTxObservation('Devolução manual de mercadorias da Filial para a Matriz.');
                      } else if (t === 'Reposição') {
                        // Replenishment: Matriz supplies Filial
                        setFromBranchName('Irmãos Pimenta');
                        setToBranchName('Desk On Click');
                        setTxObservation('Reposição manual de mercadorias da Matriz para a Filial.');
                      } else {
                        setFromBranchName('Irmãos Pimenta');
                        setToBranchName('Desk On Click');
                        setTxObservation('');
                      }
                    }}
                    className={cn(
                      "py-3 rounded-xl text-[10px] font-black uppercase tracking-widest border transition-all text-center",
                      txType === t 
                        ? "bg-accent-hover text-white border-accent shadow-sm"
                        : "bg-gray-50/50 text-gray-500 border-gray-50 hover:bg-gray-50"
                    )}
                  >
                    {t}
                  </button>
                ))}
              </div>

              <form onSubmit={handleSubmitNewTx} className="space-y-4">
                
                {/* Product Search Selection dropdown */}
                <div>
                  <label className="text-[10px] font-black text-gray-400 uppercase tracking-widest pl-1 block mb-2">Produto</label>
                  <select
                    value={selectedProductId}
                    onChange={(e) => handleProductSelectionChange(e.target.value)}
                    required
                    className="w-full px-4 py-3 bg-gray-50 border border-gray-100 rounded-xl text-xs font-bold outline-none focus:border-accent"
                  >
                    <option value="">Selecione um Produto...</option>
                    {products.map(p => (
                      <option key={p.id} value={p.id}>
                        [{p.sku}] - {p.description || 'Produto sem descrição'} ({p.quantity || 0} un total)
                      </option>
                    ))}
                  </select>
                </div>

                <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
                  {/* From selection */}
                  <div>
                    <label className="text-[10px] font-black text-gray-400 uppercase tracking-widest pl-1 block mb-2">Empresa Origem (Cede Estoque)</label>
                    <select
                      value={fromBranchName}
                      onChange={(e) => setFromBranchName(e.target.value)}
                      className="w-full px-4 py-3 bg-gray-50 border border-gray-100 rounded-xl text-xs font-bold outline-none focus:border-accent"
                    >
                      <option value="Irmãos Pimenta">Irmãos Pimenta (Matriz)</option>
                      <option value="Desk On Click">Desk On Click (Filial)</option>
                    </select>
                  </div>

                  {/* To selection */}
                  <div>
                    <label className="text-[10px] font-black text-gray-400 uppercase tracking-widest pl-1 block mb-2">Empresa Destino (Recebe Estoque)</label>
                    <select
                      value={toBranchName}
                      onChange={(e) => setToBranchName(e.target.value)}
                      className="w-full px-4 py-3 bg-gray-50 border border-gray-100 rounded-xl text-xs font-bold outline-none focus:border-accent"
                    >
                      <option value="Desk On Click">Desk On Click (Filial)</option>
                      <option value="Irmãos Pimenta">Irmãos Pimenta (Matriz)</option>
                    </select>
                  </div>
                </div>

                {/* Show balance of origin branch */}
                {selectedProductId && (
                  <div className="bg-amber-50/50 p-4 border border-amber-100/30 rounded-xl flex items-center justify-between">
                    <div>
                      <p className="text-[9px] font-black text-amber-700 uppercase tracking-wider">Saldo Atual de Origem ({fromBranchName})</p>
                      <p className="text-sm font-black text-amber-900 mt-0.5">
                        {products.find(p => p.id === selectedProductId)?.stockBreakdown?.[fromBranchName] || 0} UNIDADES
                      </p>
                    </div>
                    <strong>→</strong>
                    <div className="text-right">
                      <p className="text-[9px] font-black text-emerald-700 uppercase tracking-wider">Saldo Atual de Destino ({toBranchName})</p>
                      <p className="text-sm font-black text-emerald-900 mt-0.5">
                        {products.find(p => p.id === selectedProductId)?.stockBreakdown?.[toBranchName] || 0} UNIDADES
                      </p>
                    </div>
                  </div>
                )}

                <div className="grid grid-cols-3 gap-4">
                  {/* Quantity */}
                  <div className="col-span-1">
                    <label className="text-[10px] font-black text-gray-400 uppercase tracking-widest pl-1 block mb-2">Quantidade</label>
                    <input
                      type="number"
                      min={1}
                      required
                      value={txQuantity}
                      onChange={(e) => setTxQuantity(Math.max(1, parseInt(e.target.value) || 1))}
                      className="w-full px-4 py-3 bg-gray-50 border border-gray-100 rounded-xl text-xs font-bold outline-none focus:border-accent text-center"
                    />
                  </div>

                  {/* Unit Cost / Price */}
                  <div className="col-span-2">
                    <label className="text-[10px] font-black text-gray-400 uppercase tracking-widest pl-1 block mb-2">Valor Unitário (R$)</label>
                    <input
                      type="number"
                      step="0.01"
                      required
                      value={txPrice}
                      onChange={(e) => setTxPrice(Math.max(0, parseFloat(e.target.value) || 0))}
                      className="w-full px-4 py-3 bg-gray-50 border border-gray-100 rounded-xl text-xs font-bold outline-none focus:border-accent"
                    />
                  </div>
                </div>

                <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
                  {/* NF Reference */}
                  <div>
                    <label className="text-[10px] font-black text-gray-400 uppercase tracking-widest pl-1 block mb-2">Número da NF-e (Opcional)</label>
                    <input
                      type="text"
                      value={txNfeNumber}
                      onChange={(e) => setTxNfeNumber(e.target.value)}
                      placeholder="Ex: 002345"
                      className="w-full px-4 py-3 bg-gray-50 border border-gray-100 rounded-xl text-xs font-bold outline-none focus:border-accent"
                    />
                  </div>

                  {/* Sale Reference */}
                  <div>
                    <label className="text-[10px] font-black text-gray-400 uppercase tracking-widest pl-1 block mb-2">Número da Venda/ID (Opcional)</label>
                    <input
                      type="text"
                      value={txSaleNumber}
                      onChange={(e) => setTxSaleNumber(e.target.value)}
                      placeholder="Ex: 10452"
                      className="w-full px-4 py-3 bg-gray-50 border border-gray-100 rounded-xl text-xs font-bold outline-none focus:border-accent"
                    />
                  </div>
                </div>

                {/* Observation */}
                <div>
                  <label className="text-[10px] font-black text-gray-400 uppercase tracking-widest pl-1 block mb-2">Observações</label>
                  <textarea
                    rows={2}
                    value={txObservation}
                    onChange={(e) => setTxObservation(e.target.value)}
                    placeholder="Adicione um detalhe de fechamento se desejar..."
                    className="w-full px-4 py-3 bg-gray-50 border border-gray-100 rounded-xl text-xs font-bold outline-none focus:border-accent resize-none font-sans"
                  />
                </div>

                <div className="flex gap-4 mt-8 pt-4 border-t border-gray-50">
                  <button
                    type="button"
                    onClick={() => setIsNewTxModalOpen(false)}
                    className="flex-1 px-4 py-3 bg-gray-50 text-gray-500 rounded-xl text-[10px] font-black uppercase tracking-widest hover:bg-gray-100 transition-all font-sans"
                  >
                    Voltar
                  </button>
                  <button
                    type="submit"
                    className="flex-1 px-4 py-3 bg-accent text-white rounded-xl text-[10px] font-black uppercase tracking-widest hover:bg-accent-hover transition-all shadow-lg font-sans"
                  >
                    Registrar e Atualizar Estoque
                  </button>
                </div>
              </form>
            </motion.div>
          </div>
        )}
      </AnimatePresence>

      {/* TÍTULO DA TELA / HEADER */}
      <div className="flex flex-col md:flex-row md:items-center justify-between gap-6 border-b border-gray-100 pb-6">
        <div>
          <div className="flex items-center gap-3 mb-2">
            <div className="w-10 h-10 bg-accent/10 rounded-xl flex items-center justify-center">
              <ArrowRightLeft className="w-5 h-5 text-accent" />
            </div>
            <h1 className="text-3xl font-black text-gray-900 tracking-tight uppercase">Transferências e Conciliações</h1>
          </div>
          <p className="text-xs font-bold text-gray-400 uppercase tracking-widest ml-14">Acertos e conciliações de estoque real multiempresa (Matriz vs. Filial)</p>
        </div>

        {/* Wizard actions buttons */}
        <div className="flex items-center gap-3">
          <button
            type="button"
            onClick={() => {
              setTxType('Transferência');
              setFromBranchName('Irmãos Pimenta');
              setToBranchName('Desk On Click');
              setIsNewTxModalOpen(true);
            }}
            className="flex items-center gap-2 px-5 py-3.5 bg-accent hover:bg-accent-hover text-white rounded-xl text-[10px] font-black uppercase tracking-widest transition-all shadow-lg shadow-accent/15"
          >
            <Plus className="w-4 h-4" />
            Lançar Movimento
          </button>
          
          <button
            type="button"
            onClick={() => setIsSettleModalOpen(true)}
            className="flex items-center gap-2 px-5 py-3.5 bg-emerald-50 text-emerald-600 border border-emerald-100 hover:bg-emerald-500 hover:text-white rounded-xl text-[10px] font-black uppercase tracking-widest transition-all shadow-sm"
          >
            <CheckCircle2 className="w-4 h-4" />
            Fazer Acertos Coletivo
          </button>
        </div>
      </div>

      {/* THREE TABS */}
      <div className="flex border-b border-gray-100">
        <button
          onClick={() => setActiveTab('transfers')}
          className={cn(
            "px-6 py-4 text-xs font-black uppercase tracking-widest border-b-2 transition-all flex items-center gap-2.5",
            activeTab === 'transfers' 
              ? "border-accent text-accent" 
              : "border-transparent text-gray-400 hover:text-gray-900"
          )}
        >
          <FileText className="w-4 h-4" />
          Controle de Transferências (Regra 6)
        </button>

        <button
          onClick={() => setActiveTab('reconciliation')}
          className={cn(
            "px-6 py-4 text-xs font-black uppercase tracking-widest border-b-2 transition-all flex items-center gap-2.5",
            activeTab === 'reconciliation' 
              ? "border-accent text-accent" 
              : "border-transparent text-gray-400 hover:text-gray-900"
          )}
        >
          <Undo2 className="w-4 h-4" />
          Conciliação de Saldos (Regra 7)
        </button>

        <button
          onClick={() => setActiveTab('movements')}
          className={cn(
            "px-6 py-4 text-xs font-black uppercase tracking-widest border-b-2 transition-all flex items-center gap-2.5",
            activeTab === 'movements' 
              ? "border-accent text-accent" 
              : "border-transparent text-gray-400 hover:text-gray-900"
          )}
        >
          <Clock className="w-4 h-4" />
          Histórico Global de Movimentações
        </button>
      </div>

      {/* QUICK VIEW BALANCE CARDS */}
      <div className="grid grid-cols-1 md:grid-cols-2 gap-6 bg-gray-50/50 p-6 rounded-3xl border border-gray-100 shadow-sm">
        <div className="bg-white p-6 rounded-2xl border border-gray-100 shadow-sm flex items-center justify-between">
          <div className="flex items-center gap-4">
            <div className="w-12 h-12 bg-rose-50 rounded-xl flex items-center justify-center">
              <Building2 className="w-6 h-6 text-rose-500" />
            </div>
            <div>
              <h3 className="text-xs font-black text-gray-400 uppercase tracking-widest leading-none mb-1">Matriz (Irmãos Pimenta)</h3>
              <p className="text-[10px] text-gray-400 uppercase font-bold tracking-tighter leading-none mt-1">Saldo Líquido s/ faturamento</p>
            </div>
          </div>
          <div className="text-right">
            <span className={cn(
              "text-2xl font-black tracking-tight",
              (branchBalances['Irmãos Pimenta'] || 0) > 0 ? "text-emerald-500" : 
              (branchBalances['Irmãos Pimenta'] || 0) < 0 ? "text-rose-500" : "text-gray-400"
            )}>
              R$ {Math.abs(branchBalances['Irmãos Pimenta'] || 0).toLocaleString('pt-BR', { minimumFractionDigits: 2 })}
            </span>
            <div className="text-[9px] font-bold text-gray-400 uppercase tracking-widest mt-0.5">
              {(branchBalances['Irmãos Pimenta'] || 0) > 0 ? '👍 Credor (A Receber)' : (branchBalances['Irmãos Pimenta'] || 0) < 0 ? '⚠️ Devedor (A Coquitar)' : 'Equilibrado'}
            </div>
          </div>
        </div>

        <div className="bg-white p-6 rounded-2xl border border-gray-100 shadow-sm flex items-center justify-between">
          <div className="flex items-center gap-4">
            <div className="w-12 h-12 bg-emerald-50 rounded-xl flex items-center justify-center">
              <Building2 className="w-6 h-6 text-emerald-500" />
            </div>
            <div>
              <h3 className="text-xs font-black text-gray-400 uppercase tracking-widest leading-none mb-1">Filial (Desk On Click)</h3>
              <p className="text-[10px] text-gray-400 uppercase font-bold tracking-tighter leading-none mt-1">Saldo Líquido s/ faturamento</p>
            </div>
          </div>
          <div className="text-right">
            <span className={cn(
              "text-2xl font-black tracking-tight",
              (branchBalances['Desk On Click'] || 0) > 0 ? "text-emerald-500" : 
              (branchBalances['Desk On Click'] || 0) < 0 ? "text-rose-500" : "text-gray-400"
            )}>
              R$ {Math.abs(branchBalances['Desk On Click'] || 0).toLocaleString('pt-BR', { minimumFractionDigits: 2 })}
            </span>
            <div className="text-[9px] font-bold text-gray-400 uppercase tracking-widest mt-0.5">
              {(branchBalances['Desk On Click'] || 0) > 0 ? '👍 Credor (A Receber)' : (branchBalances['Desk On Click'] || 0) < 0 ? '⚠️ Devedor (A Coquitar)' : 'Equilibrado'}
            </div>
          </div>
        </div>
      </div>

      {/* TAB CONTENT FILTER CONTROLS */}
      <div className="bg-white p-6 rounded-[32px] border border-gray-100 shadow-sm space-y-4">
        <div className="flex flex-col lg:flex-row gap-4 items-center">
          
          {/* SEARCH */}
          <div className="flex-1 w-full relative">
            <Search className="absolute left-4 top-1/2 -translate-y-1/2 w-4 h-4 text-gray-400" />
            <input 
              type="text"
              placeholder={activeTab === 'movements' ? "Buscar por SKU, Descrição, Ref, Usuário..." : "Buscar por SKU, Descrição, NF, Venda, Responsável..."}
              value={searchTerm}
              onChange={(e) => setSearchTerm(e.target.value)}
              className="w-full pl-12 pr-4 py-3 bg-gray-50 border border-gray-100 rounded-xl text-xs font-bold placeholder:text-gray-400 focus:border-accent outline-none transition-all placeholder:uppercase"
            />
          </div>

          {/* DYNAMIC FILTERS */}
          <div className="flex flex-wrap lg:flex-nowrap gap-3 w-full lg:w-auto">
            {activeTab !== 'movements' && (
              <select
                value={statusFilter}
                onChange={(e) => setStatusFilter(e.target.value as any)}
                className="px-4 py-3 bg-gray-50 border border-gray-100 rounded-xl text-xs font-black uppercase tracking-widest outline-none focus:border-accent cursor-pointer text-gray-600"
              >
                <option value="Todos">Todos Status</option>
                <option value="Em aberto">Em Aberto</option>
                <option value="Parcial">Parciais</option>
                <option value="Quitado">Quitados</option>
                <option value="Cancelado">Cancelados</option>
              </select>
            )}

            {activeTab !== 'movements' && (
              <select
                value={selectedBranch}
                onChange={(e) => setSelectedBranch(e.target.value)}
                className="px-4 py-3 bg-gray-50 border border-gray-100 rounded-xl text-xs font-black uppercase tracking-widest outline-none focus:border-accent cursor-pointer text-gray-600"
              >
                <option value="Todos">Envolve Qualquer Empresa</option>
                <option value="Irmãos Pimenta">Origem/Destino Irmãos Pimenta</option>
                <option value="Desk On Click">Origem/Destino Desk On Click</option>
              </select>
            )}

            <select
              value={periodFilter}
              onChange={(e) => setPeriodFilter(e.target.value as any)}
              className="px-4 py-3 bg-gray-50 border border-gray-100 rounded-xl text-xs font-black uppercase tracking-widest outline-none focus:border-accent cursor-pointer text-gray-600"
            >
              <option value="all">Todas as Datas</option>
              <option value="today">Hoje</option>
              <option value="week">Últimos 7 dias</option>
              <option value="month">Últimos 30 dias</option>
              <option value="custom">Período Customizado</option>
            </select>
          </div>
        </div>

        {/* CUSTOM DATE PICKERS */}
        {periodFilter === 'custom' && (
          <motion.div 
            initial={{ opacity: 0, height: 0 }}
            animate={{ opacity: 1, height: 'auto' }}
            className="flex flex-wrap gap-4 p-4 bg-gray-50/50 rounded-xl border border-gray-100"
          >
            <div className="flex items-center gap-2">
              <span className="text-[9px] font-black text-gray-400 uppercase tracking-widest">De:</span>
              <input 
                type="date"
                value={startDate}
                onChange={(e) => setStartDate(e.target.value)}
                className="px-3 py-2 bg-white border border-gray-100 rounded-lg text-xs font-bold outline-none text-gray-600"
              />
            </div>
            <div className="flex items-center gap-2">
              <span className="text-[9px] font-black text-gray-400 uppercase tracking-widest">Até:</span>
              <input 
                type="date"
                value={endDate}
                onChange={(e) => setEndDate(e.target.value)}
                className="px-3 py-2 bg-white border border-gray-100 rounded-lg text-xs font-bold outline-none text-gray-600"
              />
            </div>
          </motion.div>
        )}
      </div>

      {/* CORE TAB RENDERINGS */}
      
      {/* TAB 1: CONTROLE DE TRANSFERENCIAS */}
      {activeTab === 'transfers' && (
        <div className="bg-white rounded-[32px] border border-gray-100 shadow-xl overflow-hidden overflow-x-auto">
          <table className="w-full border-collapse">
            <thead>
              <tr className="bg-gray-50/50 border-b border-gray-100 text-left">
                <th className="px-6 py-5 text-[10px] font-black text-gray-400 uppercase tracking-[0.2em]">Data / Hora</th>
                <th className="px-6 py-5 text-[10px] font-black text-gray-400 uppercase tracking-[0.2em]">Reg. Origem → Destino</th>
                <th className="px-6 py-5 text-[10px] font-black text-gray-400 uppercase tracking-[0.2em]">Referência</th>
                <th className="px-6 py-5 text-[10px] font-black text-gray-400 uppercase tracking-[0.2em]">Produto</th>
                <th className="px-6 py-5 text-[10px] font-black text-gray-400 uppercase tracking-[0.2em]">Quantidade / Preço</th>
                <th className="px-6 py-5 text-[10px] font-black text-gray-400 uppercase tracking-[0.2em]">Valor Financeiro</th>
                <th className="px-6 py-5 text-center text-[10px] font-black text-gray-400 uppercase tracking-[0.2em]">Status</th>
                <th className="px-6 py-5 text-center text-[10px] font-black text-gray-400 uppercase tracking-[0.2em]">Auditor/Obs</th>
                <th className="px-6 py-5 text-right text-[10px] font-black text-gray-400 uppercase tracking-[0.2em]">Ações</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-gray-50 text-xs font-bold text-gray-750">
              {loading ? (
                <tr>
                  <td colSpan={9} className="px-6 py-20 text-center">
                    <div className="flex flex-col items-center gap-3">
                      <div className="w-10 h-10 border-4 border-accent border-t-transparent rounded-full animate-spin" />
                      <p className="text-[10px] font-black text-gray-400 uppercase tracking-widest">Carregando transferências...</p>
                    </div>
                  </td>
                </tr>
              ) : filteredTransactions.length === 0 ? (
                <tr>
                  <td colSpan={9} className="px-6 py-20 text-center">
                    <ReceiptText className="w-12 h-12 text-gray-150 mx-auto mb-4" />
                    <p className="text-sm font-bold text-gray-400">Nenhum registro de transferência foi encontrado com os filtros atuais.</p>
                  </td>
                </tr>
              ) : (
                filteredTransactions.map(t => {
                  let from = t.fromBranch === 'Matriz' ? 'Irmãos Pimenta' : (t.fromBranch === 'Filial' ? 'Desk On Click' : t.fromBranch);
                  let to = t.toBranch === 'Matriz' ? 'Irmãos Pimenta' : (t.toBranch === 'Filial' ? 'Desk On Click' : t.toBranch);
                  const displayStatus = t.status === 'Pendente' ? 'Em aberto' : (t.status === 'Liquidado' ? 'Quitado' : t.status);

                  return (
                    <tr key={t.id} className="hover:bg-gray-50/40 transition-all group">
                      {/* DATE / TIMESTAMP */}
                      <td className="px-6 py-5 whitespace-nowrap">
                        <div className="flex flex-col">
                          <span className="text-gray-900 font-bold">{t.date ? new Date(t.date).toLocaleDateString('pt-BR') : 'Manual'}</span>
                          <span className="text-[9px] font-bold text-gray-400 mt-0.5 flex items-center gap-1">
                            <Clock className="w-3 h-3 text-gray-300" />
                            {t.time || (t as any).createdAt?.toDate?.()?.toLocaleTimeString('pt-BR', { hour: '2-digit', minute: '2-digit' }) || '--:--'}
                          </span>
                        </div>
                      </td>

                      {/* BRANCH ROUTE */}
                      <td className="px-6 py-5 whitespace-nowrap">
                        <div className="flex items-center gap-2">
                          <span className="px-2.5 py-1 bg-red-50 text-rose-600 rounded text-[9px] font-black uppercase tracking-wider">{from}</span>
                          <ArrowRightLeft className="w-3 h-3 text-gray-300" />
                          <span className="px-2.5 py-1 bg-emerald-50 text-emerald-600 rounded text-[9px] font-black uppercase tracking-wider">{to}</span>
                        </div>
                      </td>

                      {/* REFERENCES */}
                      <td className="px-6 py-5">
                        <div className="flex flex-col gap-1">
                          {t.saleId || (t as any).saleNumber ? (
                            <span className="flex items-center gap-1 text-[10px] font-black text-gray-700 bg-gray-100 rounded px-1.5 py-0.5 w-fit">
                              <ReceiptText className="w-3 h-3 text-gray-400" />
                              VENDA #{(t as any).saleNumber || t.saleId?.slice(-6) || 'Sim'}
                            </span>
                          ) : null}
                          {t.nfeNumber ? (
                            <span className="flex items-center gap-1 text-[9px] text-gray-500 bg-gray-100 rounded px-1.5 py-0.5 w-fit uppercase">
                              NF-e: {t.nfeNumber}
                            </span>
                          ) : null}
                          {!t.saleId && !(t as any).saleNumber && !t.nfeNumber ? (
                            <span className="text-gray-400 text-[10px] uppercase">Lançamento Direto</span>
                          ) : null}
                        </div>
                      </td>

                      {/* PRODUCT DETAIL */}
                      <td className="px-6 py-5">
                        <div className="flex flex-col max-w-[200px]">
                          <span className="text-gray-900 font-black tracking-tight uppercase">{t.productSku}</span>
                          <span className="text-[10px] text-gray-400 truncate mt-0.5" title={t.description}>{t.description}</span>
                        </div>
                      </td>

                      {/* QUANTITY */}
                      <td className="px-6 py-5 text-left whitespace-nowrap">
                        <div className="flex flex-col">
                          <span className="text-sm font-black text-gray-950">{t.quantity} un</span>
                          <span className="text-[10px] text-gray-400 font-bold mt-0.5">Un: R$ {(t.unitPrice || 0).toLocaleString('pt-BR', { minimumFractionDigits: 2 })}</span>
                        </div>
                      </td>

                      {/* TOTAL FINANCIAL VALUE */}
                      <td className="px-6 py-5 whitespace-nowrap">
                        <span className="text-sm font-black text-gray-950">R$ {(t.totalValue || 0).toLocaleString('pt-BR', { minimumFractionDigits: 2 })}</span>
                      </td>

                      {/* STATUS BAGDES */}
                      <td className="px-6 py-5 text-center whitespace-nowrap">
                        <span className={cn(
                          "px-3 py-1 rounded-full text-[9px] font-black uppercase tracking-widest border",
                          displayStatus === 'Quitado' ? "bg-emerald-50 text-emerald-600 border-emerald-100" :
                          displayStatus === 'Em aberto' ? "bg-red-50 text-rose-600 border-red-100" :
                          displayStatus === 'Parcial' ? "bg-amber-50 text-amber-600 border-amber-100" :
                          "bg-gray-50 text-gray-500 border-gray-100"
                        )}>
                          {displayStatus}
                        </span>
                      </td>

                      {/* AUDITOR / USER RESPONSIBLE */}
                      <td className="px-6 py-5">
                        <div className="flex flex-col max-w-[150px]">
                          <span className="text-[9px] font-black text-gray-400 uppercase tracking-widest flex items-center gap-1">
                            <User2 className="w-3 h-3 text-gray-300" />
                            {(t as any).responsibleUser || 'Sistema'}
                          </span>
                          {t.observation ? (
                            <span className="text-[10px] text-gray-400 font-bold italic truncate mt-1 block" title={t.observation}>
                              {t.observation}
                            </span>
                          ) : null}
                        </div>
                      </td>

                      {/* ACTIONS */}
                      <td className="px-6 py-5 text-right whitespace-nowrap">
                        <div className="flex items-center justify-end gap-2 text-xs">
                          {/* Settle button */}
                          <button
                            onClick={() => {
                              setChangeStatusId(t.id);
                              setNewStatusValue(displayStatus === 'Quitado' ? 'Em aberto' : 'Quitado');
                            }}
                            className={cn(
                              "p-2 rounded-lg transition-all border",
                              displayStatus === 'Quitado' 
                                ? "bg-amber-50 text-amber-600 border-amber-100 hover:bg-amber-100" 
                                : "bg-emerald-50 text-emerald-600 border-emerald-100 hover:bg-emerald-500 hover:text-white"
                            )}
                            title={displayStatus === 'Quitado' ? "Reabrir Transação" : "Alterar Status / Quitar"}
                          >
                            <RefreshCw className="w-3.5 h-3.5" />
                          </button>
                          
                          {/* Trash button */}
                          <button
                            onClick={() => setDeleteId(t.id)}
                            className="p-2 bg-rose-50 hover:bg-rose-500 text-rose-600 hover:text-white border border-rose-100 rounded-lg transition-all"
                            title="Remover Lançamento"
                          >
                            <Trash2 className="w-3.5 h-3.5" />
                          </button>
                        </div>
                      </td>
                    </tr>
                  );
                })
              )}
            </tbody>
          </table>
        </div>
      )}

      {/* TAB 2: TELA DE CONCILIACAO */}
      {activeTab === 'reconciliation' && (
        <div className="space-y-6 animate-in fade-in duration-300">
          
          {/* GRUPO DE BOTOES RAPIDOS DE ACOES */}
          <div className="grid grid-cols-1 md:grid-cols-3 gap-6">
            
            {/* CARD 1: EXECUTAR DEVOLUCAO RAPIDA */}
            <div className="bg-white p-6 rounded-[32px] border border-gray-100 shadow-sm flex flex-col justify-between">
              <div>
                <div className="w-10 h-10 bg-rose-50 rounded-xl flex items-center justify-center mb-4">
                  <Undo2 className="w-5 h-5 text-rose-500" />
                </div>
                <h3 className="text-sm font-black text-gray-900 uppercase tracking-tight mb-1">Registrar Devolução</h3>
                <p className="text-[10px] text-gray-400 font-bold uppercase tracking-widest block mb-4">Devolver estoque Filial → Matriz</p>
                <p className="text-xs text-gray-500 leading-relaxed">
                  Lança o retorno físico de itens de estoque da Filial para a Matriz, ajustando os saldos locais e quitando a pendência correspondente nas planilhas de balances.
                </p>
              </div>
              <button
                type="button"
                onClick={() => {
                  setTxType('Devolução');
                  setFromBranchName('Desk On Click');
                  setToBranchName('Irmãos Pimenta');
                  setTxObservation('Devolução física conciliada de itens de estoque.');
                  setIsNewTxModalOpen(true);
                }}
                className="w-full mt-6 py-2.5 bg-rose-50 hover:bg-rose-500 text-rose-600 hover:text-white rounded-xl text-[10px] font-black uppercase tracking-widest border border-rose-100 transition-all text-center"
              >
                Lançar Devolução
              </button>
            </div>

            {/* CARD 2: EXECUTAR REPOSICAO RAPIDA */}
            <div className="bg-white p-6 rounded-[32px] border border-gray-100 shadow-sm flex flex-col justify-between">
              <div>
                <div className="w-10 h-10 bg-emerald-50 rounded-xl flex items-center justify-center mb-4">
                  <RefreshCw className="w-5 h-5 text-emerald-500" />
                </div>
                <h3 className="text-sm font-black text-gray-900 uppercase tracking-tight mb-1">Registrar Reposição</h3>
                <p className="text-[10px] text-gray-400 font-bold uppercase tracking-widest block mb-4">Repor estoque Matriz → Filial</p>
                <p className="text-xs text-gray-500 leading-relaxed">
                  Registra o abastecimento ou fornecimento físico de unidades de estoque da Matriz (Irmãos Pimenta) para a Filial (Desk On Click), equilibrando os níveis.
                </p>
              </div>
              <button
                type="button"
                onClick={() => {
                  setTxType('Reposição');
                  setFromBranchName('Irmãos Pimenta');
                  setToBranchName('Desk On Click');
                  setTxObservation('Reposição de estoque física para equilíbrio de filiais.');
                  setIsNewTxModalOpen(true);
                }}
                className="w-full mt-6 py-2.5 bg-emerald-50 hover:bg-emerald-500 text-emerald-600 hover:text-white rounded-xl text-[10px] font-black uppercase tracking-widest border border-emerald-100 transition-all text-center"
              >
                Lançar Reposição
              </button>
            </div>

            {/* CARD 3: ACERTO FINANCEIRO COLETIVO */}
            <div className="bg-white p-6 rounded-[32px] border border-gray-100 shadow-sm flex flex-col justify-between">
              <div>
                <div className="w-10 h-10 bg-accent/5 rounded-xl flex items-center justify-center mb-4">
                  <CheckCircle2 className="w-5 h-5 text-accent" />
                </div>
                <h3 className="text-sm font-black text-gray-900 uppercase tracking-tight mb-1">Quitar Débitos (Acertos)</h3>
                <p className="text-[10px] text-gray-400 font-bold uppercase tracking-widest block mb-4">Baixa coletiva de pendências</p>
                <p className="text-xs text-gray-500 leading-relaxed">
                  Realiza o acerto financeiro e quitação global lógica dos valores em aberto entre as filiais sem necessitar de movimentação e devolução física de produtos.
                </p>
              </div>
              <button
                type="button"
                onClick={() => setIsSettleModalOpen(true)}
                className="w-full mt-6 py-2.5 bg-accent/5 hover:bg-accent text-accent hover:text-white rounded-xl text-[10px] font-black uppercase tracking-widest border border-accent/10 transition-all text-center"
              >
                Ver Acordos Coletivos
              </button>
            </div>

          </div>

          {/* DETALHAMENTO DE PRODUTOS COM SALDOS QUE CONFLITAM INTERFILIAL */}
          <div className="bg-white p-8 rounded-[32px] border border-gray-100 shadow-sm space-y-6">
            <div>
              <h3 className="text-base font-black text-gray-900 uppercase tracking-tight">Análise de Balanço Local por SKU</h3>
              <p className="text-[10px] font-bold text-gray-400 uppercase tracking-widest mt-1">Confronte os saldos físicos cadastrados e localize onde há estoque real</p>
            </div>

            <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-4">
              {products.slice(0, 50).map(p => {
                const matQty = p.stockBreakdown?.['Irmãos Pimenta'] || 0;
                const filQty = p.stockBreakdown?.['Desk On Click'] || 0;
                
                return (
                  <div key={p.id} className="p-4 bg-gray-50/50 rounded-2xl border border-gray-100 flex flex-col justify-between hover:bg-gray-50 transition-all">
                    <div>
                      <p className="text-[9px] font-black text-accent uppercase tracking-widest leading-none mb-1">{p.sku}</p>
                      <h4 className="text-xs font-black text-gray-800 line-clamp-1 uppercase tracking-tight" title={p.description}>{p.description}</h4>
                    </div>

                    <div className="grid grid-cols-2 gap-2 mt-4 pt-4 border-t border-gray-50">
                      <div>
                        <p className="text-[8px] font-black text-gray-400 uppercase tracking-widest mb-1">Matriz (Pimenta)</p>
                        <span className={cn(
                          "text-xs font-black",
                          matQty > 0 ? "text-gray-900" : (matQty < 0 ? "text-rose-500" : "text-gray-400")
                        )}>{matQty} un</span>
                      </div>
                      <div>
                        <p className="text-[8px] font-black text-gray-400 uppercase tracking-widest mb-1">Filial (Click)</p>
                        <span className={cn(
                          "text-xs font-black",
                          filQty > 0 ? "text-emerald-500" : (filQty < 0 ? "text-rose-500" : "text-gray-400")
                        )}>{filQty} un</span>
                      </div>
                    </div>
                  </div>
                );
              })}
            </div>
            
            <p className="text-[10px] text-gray-400 font-bold uppercase tracking-widest text-center pt-4">Mostrando os principais produtos em circulação física</p>
          </div>

        </div>
      )}

      {/* TAB 3: AUDITORIA GLOBAL (REAL-TIME MOVEMENTS LOG) */}
      {activeTab === 'movements' && (
        <div className="animate-in fade-in duration-300 space-y-6">
          <div className="bg-white rounded-[32px] border border-gray-100 shadow-xl overflow-hidden overflow-x-auto">
            <table className="w-full border-collapse">
              <thead>
                <tr className="bg-gray-50/50 border-b border-gray-100 text-left">
                  <th className="px-6 py-5 text-[10px] font-black text-gray-400 uppercase tracking-[0.2em]">Data / Hora</th>
                  <th className="px-6 py-5 text-[10px] font-black text-gray-400 uppercase tracking-[0.2em]">Empresa Emissora</th>
                  <th className="px-6 py-5 text-[10px] font-black text-gray-400 uppercase tracking-[0.2em]">Operação / Referência</th>
                  <th className="px-6 py-5 text-[10px] font-black text-gray-400 uppercase tracking-[0.2em]">Produto (SKU)</th>
                  <th className="px-6 py-5 text-right text-[10px] font-black text-gray-400 uppercase tracking-[0.2em]">Qtd Impactada</th>
                  <th className="px-6 py-5 text-right text-[10px] font-black text-gray-400 uppercase tracking-[0.2em]">Saldo Anterior</th>
                  <th className="px-6 py-5 text-right text-[10px] font-black text-gray-400 uppercase tracking-[0.2em]">Saldos Pos-Mov</th>
                  <th className="px-6 py-5 text-center text-[10px] font-black text-gray-400 uppercase tracking-[0.2em]">Usuário Auditor</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-gray-50 text-xs font-bold text-gray-750">
                {movementsLoading ? (
                  <tr>
                    <td colSpan={8} className="px-6 py-20 text-center">
                      <div className="flex flex-col items-center gap-3">
                        <div className="w-10 h-10 border-4 border-accent border-t-transparent rounded-full animate-spin" />
                        <p className="text-[10px] font-black text-gray-400 uppercase tracking-widest">Carregando livro caixa auditor...</p>
                      </div>
                    </td>
                  </tr>
                ) : filteredMovements.length === 0 ? (
                  <tr>
                    <td colSpan={8} className="px-6 py-20 text-center">
                      <Clock className="w-12 h-12 text-gray-150 mx-auto mb-4" />
                      <p className="text-sm font-bold text-gray-400">Nenhum evento registrado no histórico auditor de estoques.</p>
                    </td>
                  </tr>
                ) : (
                  filteredMovements.map(m => {
                    const isPositive = m.qty > 0;
                    return (
                      <tr key={m.id || Math.random().toString()} className="hover:bg-gray-50/30 transition-colors">
                        
                        {/* TIMESTAMP */}
                        <td className="px-6 py-5 whitespace-nowrap">
                          <div className="flex flex-col">
                            <span className="text-gray-900 font-bold">
                              {m.date ? new Date(m.date).toLocaleDateString('pt-BR') : 'Sem data'}
                            </span>
                            <span className="text-[9px] font-bold text-gray-400 mt-0.5 whitespace-nowrap tracking-tight">
                              {m.date ? new Date(m.date).toLocaleTimeString('pt-BR', { hour: '2-digit', minute: '2-digit', second: '2-digit' }) : ''}
                            </span>
                          </div>
                        </td>

                        {/* COMPANY */}
                        <td className="px-6 py-5 whitespace-nowrap">
                          <span className={cn(
                            "px-2.5 py-1 rounded text-[9px] font-black uppercase tracking-wider",
                            m.branch === 'Desk On Click' || m.branch === 'Filial' 
                              ? "bg-emerald-50 text-emerald-600" 
                              : "bg-red-50 text-rose-600"
                          )}>
                            {m.branch === 'Desk On Click' || m.branch === 'Filial' ? 'Filial' : 'Matriz'}
                          </span>
                        </td>

                        {/* TRANSACTION REF / SOURCE */}
                        <td className="px-6 py-5">
                          <div className="flex flex-col">
                            <span className="text-gray-900 text-xs font-black tracking-tight uppercase leading-none">{m.ref}</span>
                            <span className="text-[9px] text-gray-400 font-bold uppercase mt-1 leading-none tracking-wider">Histórico de Auditoria</span>
                          </div>
                        </td>

                        {/* SKU */}
                        <td className="px-6 py-5">
                          <div className="flex flex-col max-w-[200px]">
                            <span className="text-gray-950 font-black tracking-tight text-xs uppercase">{m.sku}</span>
                            <span className="text-[10px] text-gray-400 truncate mt-0.5" title={m.description}>{m.description}</span>
                          </div>
                        </td>

                        {/* TOTAL QUANTITY IMPACT */}
                        <td className="px-6 py-5 text-right whitespace-nowrap">
                          <span className={cn(
                            "text-sm font-black",
                            isPositive ? "text-emerald-500" : "text-rose-500"
                          )}>
                            {isPositive ? `+${m.qty}` : m.qty} UN
                          </span>
                        </td>

                        {/* PREVIOUS BALANCE */}
                        <td className="px-6 py-5 text-right whitespace-nowrap text-gray-500">
                          {m.prevQuantity !== undefined ? `${m.prevQuantity} UN` : '--'}
                        </td>

                        {/* POST BALANCE */}
                        <td className="px-6 py-5 text-right whitespace-nowrap font-black text-gray-900">
                          {m.newQuantity !== undefined ? `${m.newQuantity} UN` : '--'}
                        </td>

                        {/* USER WHO PERFORMED AUDIT */}
                        <td className="px-6 py-5 text-center whitespace-nowrap">
                          <span className="text-[10px] font-black text-gray-600 bg-gray-50 px-2.5 py-1 rounded-lg border border-gray-100 flex items-center gap-1.5 w-fit mx-auto uppercase">
                            <User2 className="w-3.5 h-3.5 text-gray-400" />
                            {m.user || 'Sistema'}
                          </span>
                        </td>

                      </tr>
                    );
                  })
                )}
              </tbody>
            </table>
          </div>

          <div className="p-4 bg-gray-50 rounded-2xl border border-gray-100/55 flex items-center justify-between text-xs text-gray-500">
            <span className="uppercase font-bold tracking-widest text-[9px] text-gray-400">Ledger Audit Trail</span>
            <div className="flex items-center gap-2">
              <span className="w-2.5 h-2.5 bg-emerald-500 rounded-full animate-ping" />
              <span className="font-bold">CONECTADO AO LIVRO AUDITOR DO SERVIDOR EM TEMPO REAL</span>
            </div>
          </div>
        </div>
      )}

    </div>
  );
}
