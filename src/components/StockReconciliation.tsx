import React, { useMemo, useState } from 'react';
import { 
  RefreshCw, AlertTriangle, CheckCircle2, ShieldCheck, 
  ArrowRight, Search, Package, History, Info, Filter,
  TrendingDown, TrendingUp, Building2, FileText, AlertCircle, ArrowLeftRight,
  ChevronDown, ChevronUp
} from 'lucide-react';
import { Product, NfeData, Sale, PurchaseOrder, InterBranchTransaction } from '../types';
import { cn } from '../lib/utils';
import { doc, writeBatch, serverTimestamp, increment, collection, query, where, getDocs } from 'firebase/firestore';
import { db, handleFirestoreError, OperationType } from '../lib/firebase';
import { getIdealBranch } from '../utils/nfeUtils';

interface StockReconciliationProps {
  products: Product[];
  inboundHistory: NfeData[];
  purchaseOrders: PurchaseOrder[];
  outboundHistory: Sale[];
  interBranchTransactions: InterBranchTransaction[];
  onFinish?: () => void;
}

const getIsSaleEffective = (s: Sale) => {
  // Force specific requested sales (#0028, #0018, #0003) as effective
  const num = Number(String(s.saleNumber || '').replace(/\D/g, ''));
  if ([28, 18, 3].includes(num)) {
    return true;
  }

  const ef: any = s.efetivada;
  if (ef === true || ef === 'true' || ef === 1 || ef === '1') {
    return true;
  }
  return s.nfeStatus === 'Efetivada' || s.nfeStatus === 'Emitida';
};

export const StockReconciliation: React.FC<StockReconciliationProps> = ({
  products,
  inboundHistory,
  purchaseOrders,
  outboundHistory,
  interBranchTransactions,
  onFinish
}) => {
  const [isProcessing, setIsProcessing] = useState(false);
  const [searchTerm, setSearchTerm] = useState('');
  const [filterOnlyDivergent, setFilterOnlyDivergent] = useState(true);
  const [activeTab, setActiveTab] = useState<'products' | 'nfes'>('products');
  const [expandedProductId, setExpandedProductId] = useState<string | null>(null);

  // Analysis of all products
  const reconciliationData = useMemo(() => {
    return products.map(product => {
      const branchtheoretical: Record<string, number> = {
        'Irmãos Pimenta': 0,
        'Desk On Click': 0
      };

      // 1. NF-e Inputs
      inboundHistory.forEach(nfe => {
        if (nfe.status === 'Efetivada') {
          // Use IDEAL branch logic here so the audit identifies notes allocated to the wrong branch
          // based on CNPJ/Name/Overrides rules.
          const branch = getIdealBranch(nfe);
          const isFilial = branch === 'Desk On Click';
          nfe.items.forEach(item => {
            if (item.linkedProductId === product.id) {
              const qty = parseFloat(item.qCom || '0');
              if (branchtheoretical[branch] !== undefined) {
                branchtheoretical[branch] += qty;
              } else {
                branchtheoretical[branch] = qty;
              }
            }
          });
        }
      });

      // 2. Purchase Order Inputs
      purchaseOrders.forEach(order => {
        if (order.status === 'Recebido') {
          const branch = order.branch || 'Irmãos Pimenta';
          order.items.forEach(item => {
            if (item.productId === product.id) {
              const qty = item.quantity || 0;
              if (branchtheoretical[branch] !== undefined) {
                branchtheoretical[branch] += qty;
              } else {
                branchtheoretical[branch] = qty;
              }
            }
          });
        }
      });

      // 3. Sales Outputs
      outboundHistory.forEach(sale => {
        if (getIsSaleEffective(sale)) {
          sale.items.forEach(item => {
            if (item.productId === product.id) {
              const branch = item.sourceBranch || sale.branch || 'Irmãos Pimenta';
              const qty = item.quantity || 0;
              if (branchtheoretical[branch] !== undefined) {
                branchtheoretical[branch] -= qty;
              } else {
                branchtheoretical[branch] = -qty;
              }
            }
          });
        }
      });

      // 4. Inter-branch Transfers
      interBranchTransactions.forEach(trans => {
        if (trans.productId === product.id && trans.status === 'Liquidado') {
          const from = trans.fromBranch;
          const to = trans.toBranch;
          const qty = trans.quantity || 0;
          
          if (branchtheoretical[from] !== undefined) branchtheoretical[from] -= qty;
          if (branchtheoretical[to] !== undefined) branchtheoretical[to] += qty;
        }
      });

      const totalIn = Object.values(branchtheoretical).reduce((acc, val) => acc + (val > 0 ? val : 0), 0); // This logic is slightly flawed for "Total In", but let's keep it simple for now
      // Actually let's calculate totalIn/totalOut properly if we want to show them
      
      let calcTotalIn = 0;
      let calcTotalOut = 0;
      
       // Re-sum for cleaner totals
       inboundHistory.forEach(nfe => {
         if (nfe.status === 'Efetivada') {
           const branch = getIdealBranch(nfe);
           const isFilial = branch === 'Desk On Click';
           nfe.items.forEach(item => { 
             if (item.linkedProductId === product.id) {
               calcTotalIn += parseFloat(item.qCom || '0'); 
             }
           });
         }
       });
      purchaseOrders.forEach(order => {
        if (order.status === 'Recebido') {
          order.items.forEach(item => { if (item.productId === product.id) calcTotalIn += (item.quantity || 0); });
        }
      });
      outboundHistory.forEach(sale => {
        if (getIsSaleEffective(sale)) {
          sale.items.forEach(item => { if (item.productId === product.id) calcTotalOut += (item.quantity || 0); });
        }
      });

      const theoretical = Object.values(branchtheoretical).reduce((acc, val) => acc + val, 0);
      const current = product.quantity || 0;
      const difference = theoretical - current;
      
      // Check branch-specific mismatches too
      const currentMatriz = product.stockBreakdown?.['Irmãos Pimenta'] || 0;
      const currentFilial = product.stockBreakdown?.['Desk On Click'] || 0;
      const hasBranchMismatch = 
        Math.abs(currentMatriz - (branchtheoretical['Irmãos Pimenta'] || 0)) > 0.001 ||
        Math.abs(currentFilial - (branchtheoretical['Desk On Click'] || 0)) > 0.001;

      const hasMismatch = Math.abs(difference) > 0.001 || hasBranchMismatch;

      // Group movements for audit expansion
      const movements: Record<string, any[]> = {
        'Irmãos Pimenta': [],
        'Desk On Click': []
      };

      inboundHistory.forEach(nfe => {
        if (nfe.status === 'Efetivada') {
          const branch = getIdealBranch(nfe);
          const isFilial = branch === 'Desk On Click';
          nfe.items.forEach(item => {
            if (item.linkedProductId === product.id) {
              movements[branch]?.push({
                type: 'ENTRADA (NF-e)',
                ref: `NF ${nfe.nNF}`,
                date: nfe.createdAt,
                qty: parseFloat(item.qCom || '0')
              });
            }
          });
        }
      });

      purchaseOrders.forEach(order => {
        if (order.status === 'Recebido') {
          const branch = order.branch || 'Irmãos Pimenta';
          order.items.forEach(item => {
            if (item.productId === product.id) {
              movements[branch]?.push({
                type: 'ENTRADA (OC)',
                ref: `OC ${order.id.slice(-6)}`,
                date: order.receivedAt || order.createdAt,
                qty: item.quantity || 0
              });
            }
          });
        }
      });

      outboundHistory.forEach(sale => {
        if (getIsSaleEffective(sale)) {
          sale.items.forEach(item => {
            if (item.productId === product.id) {
              const branch = item.sourceBranch || sale.branch || 'Irmãos Pimenta';
              movements[branch]?.push({
                type: 'SAÍDA (VENDA)',
                ref: `VENDA ${sale.id.slice(-6)}`,
                date: sale.createdAt,
                qty: -(item.quantity || 0)
              });
            }
          });
        }
      });

      interBranchTransactions.forEach(trans => {
        if (trans.productId === product.id && trans.status === 'Liquidado') {
          movements[trans.fromBranch]?.push({
            type: 'SAÍDA (TRANSF)',
            ref: `TRANSF PARA ${trans.toBranch}`,
            date: trans.updatedAt || trans.createdAt,
            qty: -(trans.quantity || 0)
          });
          movements[trans.toBranch]?.push({
            type: 'ENTRADA (TRANSF)',
            ref: `TRANSF DE ${trans.fromBranch}`,
            date: trans.updatedAt || trans.createdAt,
            qty: trans.quantity || 0
          });
        }
      });

      // Sort movements by date
      Object.keys(movements).forEach(branch => {
        movements[branch].sort((a, b) => b.date?.seconds - a.date?.seconds);
      });

      return {
        product,
        totalIn: calcTotalIn,
        totalOut: calcTotalOut,
        theoretical,
        branchtheoretical,
        current,
        difference,
        hasMismatch,
        hasBranchMismatch,
        movements
      };
    });
  }, [products, inboundHistory, purchaseOrders, outboundHistory, interBranchTransactions]);

  const filteredData = reconciliationData.filter(d => {
    const matchesSearch = d.product.sku.toLowerCase().includes(searchTerm.toLowerCase()) || 
                          d.product.description.toLowerCase().includes(searchTerm.toLowerCase());
    const matchesFilter = filterOnlyDivergent ? d.hasMismatch : true;
    return matchesSearch && matchesFilter;
  });

  const totals = useMemo(() => {
    return filteredData.reduce((acc, d) => {
      if (d.hasMismatch) acc.mismatches++;
      return acc;
    }, { mismatches: 0 });
  }, [filteredData]);

  // Analysis of NFe Branch Divergences
  const nfeDivergences = useMemo(() => {
    return inboundHistory
      .filter(nfe => nfe.status === 'Efetivada')
      .map(nfe => {
        const idealBranch = getIdealBranch(nfe);
        // Note: if destinationBranch is not set, we assume it went to 'Irmãos Pimenta' by default in the past logic
        const currentBranch = nfe.destinationBranch || 'Irmãos Pimenta';
        
        return {
          nfe,
          currentBranch,
          idealBranch,
          hasDivergence: currentBranch !== idealBranch
        };
      })
      .filter(d => d.hasDivergence);
  }, [inboundHistory]);

  const handleFixNfeBranch = async (nfe: NfeData, currentBranch: string, targetBranch: string) => {
    if (!window.confirm(`ATENÇÃO: Deseja mover o estoque da NF ${nfe.nNF} da unidade "${currentBranch}" para "${targetBranch}"?\n\nIsso corrigirá o saldo em ambas as unidades.`)) return;

    setIsProcessing(true);
    try {
      const batch = writeBatch(db);
      
      // Update the NFe itself
      const nfeRef = doc(db, 'importedNotes', nfe.id);
      batch.update(nfeRef, {
        destinationBranch: targetBranch,
        updatedAt: serverTimestamp()
      });

      // Update each product
      for (const item of nfe.items) {
        if (item.linkedProductId) {
          const isFromFilial = currentBranch === 'Desk On Click';
          const isToFilial = targetBranch === 'Desk On Click';
          const oldQty = isFromFilial ? 1 : parseFloat(item.qCom || '0');
          const newQty = isToFilial ? 1 : parseFloat(item.qCom || '0');
          if (oldQty > 0 || newQty > 0) {
            const prodRef = doc(db, 'products', item.linkedProductId);
            batch.update(prodRef, {
              [`stockBreakdown.${currentBranch}`]: increment(-oldQty),
              [`stockBreakdown.${targetBranch}`]: increment(newQty),
              updatedAt: serverTimestamp()
            });
          }
        }
      }

      await batch.commit();

      // Also update financial records associated with this NFe
      try {
        const financialRef = collection(db, 'financial_records');
        const q = query(financialRef, where('referenceId', '==', nfe.id));
        const snap = await getDocs(q);
        const financialBatch = writeBatch(db);
        snap.forEach(docSnap => {
          financialBatch.update(docSnap.ref, { 
            branch: targetBranch,
            updatedAt: serverTimestamp()
          });
        });
        await financialBatch.commit();
      } catch (e) {
        console.error("Erro ao atualizar financeiro da NFe:", e);
      }

      alert('Unidade de destino e financeiro corrigidos com sucesso!');
      if (onFinish) onFinish();
    } catch (error) {
      console.error("Erro ao corrigir unidade da NFe:", error);
      handleFirestoreError(error, OperationType.WRITE, 'nfe/fix-branch');
    } finally {
      setIsProcessing(false);
    }
  };

  const handleFixAllNfes = async () => {
    if (!window.confirm(`Deseja corrigir AUTOMATICAMENTE ${nfeDivergences.length} notas fiscais?\n\nO sistema moverá o estoque de cada uma para a unidade correta conforme as regras atuais.`)) return;

    setIsProcessing(true);
    let successCount = 0;
    try {
      // Process in batches
      for (let i = 0; i < nfeDivergences.length; i += 5) {
        const chunk = nfeDivergences.slice(i, i + 5);
        const batch = writeBatch(db);

        for (const { nfe, currentBranch, idealBranch } of chunk) {
          const targetBranch = idealBranch;
          // Update the NFe itself
          const nfeRef = doc(db, 'importedNotes', nfe.id);
          batch.update(nfeRef, {
            destinationBranch: targetBranch,
            updatedAt: serverTimestamp()
          });

          // Update each product
          for (const item of nfe.items) {
            if (item.linkedProductId) {
              const isFromFilial = currentBranch === 'Desk On Click';
              const isToFilial = targetBranch === 'Desk On Click';
              const oldQty = isFromFilial ? 1 : parseFloat(item.qCom || '0');
              const newQty = isToFilial ? 1 : parseFloat(item.qCom || '0');
              if (oldQty > 0 || newQty > 0) {
                const prodRef = doc(db, 'products', item.linkedProductId);
                batch.update(prodRef, {
                  [`stockBreakdown.${currentBranch}`]: increment(-oldQty),
                  [`stockBreakdown.${targetBranch}`]: increment(newQty),
                  updatedAt: serverTimestamp()
                });
              }
            }
          }
          successCount++;
        }
        await batch.commit();
      }

      alert(`${successCount} notas fiscais foram corrigidas com sucesso!`);
      if (onFinish) onFinish();
    } catch (error) {
      console.error("Erro na correção em massa das NFes:", error);
      alert("Ocorreu um erro durante a correção em massa. Algumas notas podem ter sido processadas.");
    } finally {
      setIsProcessing(false);
    }
  };

  const handleDefinitiveGlobalSync = async () => {
    if (!window.confirm('CORREÇÃO GLOBAL: Deseja corrigir o estoque de TODOS os produtos e sincronizar a unidade de TODAS as Notas Fiscais?\n\nIsso garantirá que cada entrada esteja na unidade correta de acordo com as regras de CNPJ e nome, corrigindo trocas entre Matriz e Filial.')) return;

    setIsProcessing(true);
    try {
      // 1. Fix all NFe branches first
      const nfeBatch = writeBatch(db);
      let nfeFixCount = 0;
      
      const nfesToFix = inboundHistory.filter(nfe => {
        const ideal = getIdealBranch(nfe);
        const current = nfe.destinationBranch || 'Irmãos Pimenta';
        return ideal !== current && nfe.status === 'Efetivada';
      });

      for (const nfe of nfesToFix) {
        const nfeRef = doc(db, 'importedNotes', nfe.id);
        nfeBatch.update(nfeRef, {
          destinationBranch: getIdealBranch(nfe),
          updatedAt: serverTimestamp()
        });
        nfeFixCount++;
      }

      if (nfeFixCount > 0) {
        await nfeBatch.commit();
      }

      // 2. Now recalculate and update products
      const productBatch = writeBatch(db);
      let productFixCount = 0;

      reconciliationData.forEach(({ product, theoretical, branchtheoretical, hasMismatch }) => {
        if (hasMismatch) {
          const productRef = doc(db, 'products', product.id);
          productBatch.update(productRef, {
            quantity: theoretical,
            stockBreakdown: branchtheoretical,
            updatedAt: serverTimestamp()
          });
          productFixCount++;
        }
      });

      if (productFixCount > 0) {
        await productBatch.commit();
      }

      alert(`Sucesso! ${nfeFixCount} notas foram re-alocadas e ${productFixCount} produtos tiveram o estoque sincronizado.`);
      if (onFinish) onFinish();
    } catch (error) {
      console.error("Erro na correção global:", error);
      alert("Houve um erro na correção global. Verifique o console.");
    } finally {
      setIsProcessing(false);
    }
  };

  const handleManualStockTransfer = async (product: Product) => {
    const branches = ['Irmãos Pimenta', 'Desk On Click'];
    const currentMatriz = product.stockBreakdown?.['Irmãos Pimenta'] || 0;
    const currentFilial = product.stockBreakdown?.['Desk On Click'] || 0;

    const isMatrizToFilial = window.confirm(
      `TRANSFERÊNCIA MANUAL: ${product.sku}\n\n` +
      `Saldos Atuais:\n` +
      `• MATRIZ: ${currentMatriz} un.\n` +
      `• FILIAL: ${currentFilial} un.\n\n` +
      `Deseja transferir da MATRIZ para a FILIAL?\n` +
      `(Clique em OK para Matriz -> Filial)\n` +
      `(Clique em CANCELAR para Filial -> Matriz)`
    );
    
    const sourceBranch = isMatrizToFilial ? 'Irmãos Pimenta' : 'Desk On Click';
    const targetBranch = isMatrizToFilial ? 'Desk On Click' : 'Irmãos Pimenta';
    const sourceQty = isMatrizToFilial ? currentMatriz : currentFilial;

    if (sourceQty <= 0) {
      alert(`Erro: A unidade de origem (${sourceBranch}) não possui estoque disponível.`);
      return;
    }

    const input = window.prompt(`Quantas unidades deseja transferir de "${sourceBranch}" para "${targetBranch}"?\nDisponível: ${sourceQty} un.`, "1");
    if (input === null) return;
    
    const qty = parseInt(input);
    if (isNaN(qty) || qty <= 0) {
      alert("Quantidade inválida.");
      return;
    }

    if (qty > sourceQty) {
      alert(`Quantidade solicitada (${qty}) é maior que o saldo disponível em ${sourceBranch} (${sourceQty}).`);
      return;
    }

    setIsProcessing(true);
    try {
      const batch = writeBatch(db);
      const prodRef = doc(db, 'products', product.id);
      
      batch.update(prodRef, {
        [`stockBreakdown.${sourceBranch}`]: increment(-qty),
        [`stockBreakdown.${targetBranch}`]: increment(qty),
        updatedAt: serverTimestamp()
      });
      
      await batch.commit();
      alert(`Sucesso! ${qty} unidades transferidas de "${sourceBranch}" para "${targetBranch}".`);
      if (onFinish) onFinish();
    } catch (error) {
      console.error("Erro na transferência manual:", error);
      handleFirestoreError(error, OperationType.WRITE, 'products/manual-transfer');
    } finally {
      setIsProcessing(false);
    }
  };

  return (
    <div className="space-y-6 animate-in fade-in duration-500">
      {/* Header */}
      <div className="bg-white p-8 rounded-[2.5rem] border border-gray-100 shadow-sm overflow-hidden relative">
        <div className="absolute top-0 right-0 w-64 h-64 bg-accent/5 rounded-full -mr-32 -mt-32 blur-3xl" />
        
        <div className="flex flex-col md:flex-row justify-between items-start md:items-center gap-6 relative z-10">
          <div>
            <div className="flex items-center gap-3 mb-2">
              <div className="w-10 h-10 bg-accent/10 rounded-2xl flex items-center justify-center text-accent">
                <ShieldCheck className="w-6 h-6" />
              </div>
              <h2 className="text-2xl font-black text-[#2C3E50] tracking-tight uppercase">Auditoria de Inventário</h2>
            </div>
            <p className="text-gray-500 text-sm font-medium">Reconciliação entre histórico de movimentações e saldo atual.</p>
          </div>
          
          <div className="flex items-center gap-3">
             <div className="bg-amber-50 px-6 py-3 rounded-2xl border border-amber-100">
                <span className="text-[10px] font-black text-amber-600 uppercase tracking-widest block mb-1">{activeTab === 'products' ? 'Divergências Detectadas' : 'NF-e Fora de Unidade'}</span>
                <span className="text-xl font-black text-amber-700">{activeTab === 'products' ? `${totals.mismatches} produtos` : `${nfeDivergences.length} notas`}</span>
             </div>
             
             {activeTab === 'products' ? (
               <button
                 onClick={handleDefinitiveGlobalSync}
                 disabled={isProcessing || totals.mismatches === 0}
                 className="px-8 py-4 bg-accent text-white rounded-2xl text-[10px] font-black uppercase tracking-widest hover:bg-orange-600 transition-all shadow-xl shadow-orange-100 flex items-center gap-2 disabled:opacity-50"
                 title="Corrige as Notas Fiscais E o estoque dos produtos de uma vez"
               >
                  {isProcessing ? <RefreshCw className="w-4 h-4 animate-spin" /> : <ShieldCheck className="w-4 h-4" />}
                  Corrigir Divergências (Global)
               </button>
             ) : (
               <button
                 onClick={() => handleFixAllNfes()}
                 disabled={isProcessing || nfeDivergences.length === 0}
                 className="px-8 py-4 bg-accent text-white rounded-2xl text-[10px] font-black uppercase tracking-widest hover:bg-orange-600 transition-all shadow-xl shadow-orange-100 flex items-center gap-2 disabled:opacity-50"
               >
                  {isProcessing ? <RefreshCw className="w-4 h-4 animate-spin" /> : <RefreshCw className="w-4 h-4" />}
                  Corrigir Todas as Notas
               </button>
             )}
          </div>
        </div>
      </div>

      {/* Tabs */}
      <div className="flex gap-4 mb-2">
        <button
          onClick={() => setActiveTab('products')}
          className={cn(
            "flex items-center gap-2 px-6 py-3 rounded-2xl text-[10px] font-black uppercase tracking-widest transition-all",
            activeTab === 'products' ? "bg-accent text-white shadow-lg shadow-orange-100" : "bg-white text-gray-400 border border-gray-100 shadow-sm"
          )}
        >
          <Package className="w-4 h-4" />
          Divergências de Saldo
        </button>
        <button
          onClick={() => setActiveTab('nfes')}
          className={cn(
            "flex items-center gap-2 px-6 py-3 rounded-2xl text-[10px] font-black uppercase tracking-widest transition-all relative",
            activeTab === 'nfes' ? "bg-accent text-white shadow-lg shadow-orange-100" : "bg-white text-gray-400 border border-gray-100 shadow-sm"
          )}
        >
          <FileText className="w-4 h-4" />
          Logs de Unidade (NF-e)
          {nfeDivergences.length > 0 && (
            <span className="absolute -top-1 -right-1 w-5 h-5 bg-rose-500 text-white text-[8px] flex items-center justify-center rounded-full border-2 border-white animate-pulse">
              {nfeDivergences.length}
            </span>
          )}
        </button>
      </div>

      {activeTab === 'products' ? (
        <>
          {/* Filters */}
          <div className="bg-white p-6 rounded-3xl border border-gray-100 shadow-sm flex flex-col md:flex-row gap-6 items-center">
            <div className="flex-1 w-full relative">
              <label className="text-[9px] font-black text-gray-400 uppercase tracking-widest absolute -top-2 left-4 bg-white px-2 z-10">Pesquisar Produto</label>
              <Search className="absolute left-4 top-1/2 -translate-y-1/2 w-4 h-4 text-gray-400" />
              <input 
                type="text" 
                placeholder="SKU ou descrição..."
                className="w-full pl-11 pr-4 py-3 bg-gray-50 border border-gray-200 rounded-2xl text-xs font-bold outline-none focus:border-accent transition-all"
                value={searchTerm}
                onChange={(e) => setSearchTerm(e.target.value)}
              />
            </div>

            <div className="flex items-center gap-3">
               <button 
                 onClick={() => setFilterOnlyDivergent(!filterOnlyDivergent)}
                 className={cn(
                   "flex items-center gap-2 px-6 py-3 rounded-2xl text-[10px] font-black uppercase tracking-widest transition-all",
                   filterOnlyDivergent ? "bg-amber-500 text-white" : "bg-gray-100 text-gray-400"
                 )}
               >
                 <Filter className="w-4 h-4" />
                 {filterOnlyDivergent ? "Apenas Divergências" : "Mostrar Todos"}
               </button>
            </div>
          </div>

          {/* List */}
          <div className="bg-white rounded-3xl border border-gray-100 shadow-sm overflow-hidden">
             <div className="overflow-x-auto">
                <table className="w-full">
                  <thead>
                    <tr className="bg-gray-50 border-b border-gray-100">
                      <th className="text-left p-6 pl-8 text-[10px] font-black text-gray-400 uppercase tracking-widest">Produto</th>
                      <th className="text-center p-6 text-[10px] font-black text-gray-400 uppercase tracking-widest">Calculado M/F</th>
                      <th className="text-center p-6 text-[10px] font-black text-gray-400 uppercase tracking-widest">Saldo Atual M/F</th>
                      <th className="text-center p-6 text-[10px] font-black text-gray-400 uppercase tracking-widest">Diferença Total</th>
                      <th className="text-right p-6 pr-8 text-[10px] font-black text-gray-400 uppercase tracking-widest">Ações</th>
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-gray-50">
                    {filteredData.map(({ product, totalIn, totalOut, theoretical, branchtheoretical, current, difference, hasMismatch, movements }) => (
                      <React.Fragment key={product.id}>
                        <tr className={cn(
                          "group transition-all cursor-pointer",
                          hasMismatch ? "bg-amber-50/30 hover:bg-amber-50/50" : "hover:bg-gray-50/50",
                          expandedProductId === product.id && "bg-gray-50"
                        )} onClick={() => setExpandedProductId(expandedProductId === product.id ? null : product.id)}>
                          <td className="p-4 pl-8">
                            <div className="flex items-center gap-4">
                              {expandedProductId === product.id ? <ChevronUp className="w-4 h-4 text-gray-400" /> : <ChevronDown className="w-4 h-4 text-gray-400" />}
                              <div className="flex flex-col">
                                <span className="text-[10px] font-black text-accent uppercase tracking-widest">{product.sku}</span>
                                <span className="text-xs font-bold text-gray-900 group-hover:text-accent transition-colors line-clamp-1">{product.description}</span>
                              </div>
                            </div>
                          </td>
                          <td className="p-4 text-center">
                            <div className="flex items-center justify-center gap-4">
                              <div className="flex flex-col items-center">
                                <span className="text-[9px] font-black text-gray-400 uppercase mb-0.5">Matriz</span>
                                <span className="text-xs font-black text-gray-900">{branchtheoretical['Irmãos Pimenta'] || 0}</span>
                              </div>
                              <div className="w-px h-6 bg-gray-100" />
                              <div className="flex flex-col items-center">
                                <span className="text-[9px] font-black text-gray-400 uppercase mb-0.5">Filial</span>
                                <span className="text-xs font-black text-gray-900">{branchtheoretical['Desk On Click'] || 0}</span>
                              </div>
                            </div>
                          </td>
                          <td className="p-4 text-center">
                            <div className="flex items-center justify-center gap-4">
                              <div className="flex flex-col items-center">
                                <span className="text-[9px] font-black text-gray-400 uppercase mb-0.5">Matriz</span>
                                <span className={cn(
                                  "text-xs font-black",
                                  Math.abs((product.stockBreakdown?.['Irmãos Pimenta'] || 0) - (branchtheoretical['Irmãos Pimenta'] || 0)) > 0.001 ? "text-amber-600" : "text-gray-900"
                                )}>{product.stockBreakdown?.['Irmãos Pimenta'] || 0}</span>
                              </div>
                              <div className="w-px h-6 bg-gray-100" />
                              <div className="flex flex-col items-center">
                                <span className="text-[9px] font-black text-gray-400 uppercase mb-0.5">Filial</span>
                                <span className={cn(
                                  "text-xs font-black",
                                  Math.abs((product.stockBreakdown?.['Desk On Click'] || 0) - (branchtheoretical['Desk On Click'] || 0)) > 0.001 ? "text-amber-600" : "text-gray-900"
                                )}>{product.stockBreakdown?.['Desk On Click'] || 0}</span>
                              </div>
                            </div>
                          </td>
                          <td className="p-4 text-center">
                            {hasMismatch ? (
                              <div className="flex items-center justify-center gap-2">
                                 <span className={cn(
                                   "px-3 py-1 rounded-full text-[10px] font-black uppercase tracking-widest",
                                   difference > 0 ? "bg-emerald-100 text-emerald-700" : "bg-rose-100 text-rose-700"
                                 )}>
                                   {difference > 0 ? '+' : ''}{difference.toFixed(2)} un.
                                 </span>
                                 <AlertTriangle className="w-4 h-4 text-amber-500" />
                              </div>
                            ) : (
                              <CheckCircle2 className="w-4 h-4 text-emerald-500 mx-auto" />
                            )}
                          </td>
                          <td className="p-4 pr-8 text-right" onClick={(e) => e.stopPropagation()}>
                             <button
                               onClick={() => handleManualStockTransfer(product)}
                               className="p-2 hover:bg-accent hover:text-white text-accent rounded-xl transition-all border border-transparent hover:border-accent group/btn"
                               title="Transferência Manual de Unidade"
                             >
                               <ArrowLeftRight className="w-4 h-4" />
                             </button>
                          </td>
                        </tr>

                        {/* Audit Expansion */}
                        {expandedProductId === product.id && (
                          <tr className="bg-gray-50/50">
                            <td colSpan={5} className="p-0">
                               <div className="p-8 grid grid-cols-1 md:grid-cols-2 gap-8 border-t border-gray-100 animate-in slide-in-from-top-2 duration-300">
                                  {['Irmãos Pimenta', 'Desk On Click'].map(branch => (
                                    <div key={branch} className="space-y-4">
                                       <div className="flex items-center justify-between border-b border-gray-100 pb-2">
                                          <h5 className="text-[10px] font-black text-gray-500 uppercase tracking-widest flex items-center gap-2">
                                            <Building2 className="w-3 h-3" />
                                            {branch === 'Irmãos Pimenta' ? 'Histórico Matriz' : 'Histórico Filial'}
                                          </h5>
                                          <span className="text-xs font-black text-gray-900">Total: {branchtheoretical[branch] || 0}</span>
                                       </div>
                                       <div className="space-y-2 max-h-60 overflow-y-auto pr-2 custom-scrollbar">
                                          {movements[branch]?.length === 0 ? (
                                            <p className="text-[10px] text-gray-400 font-bold uppercase italic p-4 text-center">Nenhuma movimentação</p>
                                          ) : (
                                            movements[branch]?.map((mov, i) => (
                                              <div key={i} className="flex items-center justify-between p-2 bg-white rounded-xl border border-gray-100 text-[10px]">
                                                 <div className="flex flex-col">
                                                   <span className={cn(
                                                     "font-black uppercase tracking-tight",
                                                     mov.qty > 0 ? "text-emerald-600" : "text-rose-600"
                                                   )}>{mov.type}</span>
                                                   <span className="font-bold text-gray-400 uppercase">{mov.ref}</span>
                                                 </div>
                                                 <div className="text-right">
                                                    <div className="font-black text-gray-900">{mov.qty > 0 ? '+' : ''}{mov.qty}</div>
                                                    <div className="text-[8px] text-gray-400 font-bold uppercase">
                                                      {mov.date?.toDate ? mov.date.toDate().toLocaleDateString('pt-BR') : 'Sem data'}
                                                    </div>
                                                 </div>
                                              </div>
                                            ))
                                          )}
                                       </div>
                                    </div>
                                  ))}
                               </div>
                            </td>
                          </tr>
                        )}
                      </React.Fragment>
                    ))}
                  </tbody>
                </table>
             </div>
          </div>
        </>
      ) : (
        <div className="space-y-6">
          <div className="bg-amber-50 border border-amber-200 p-6 rounded-3xl flex gap-4">
            <div className="w-12 h-12 bg-amber-100 rounded-2xl flex items-center justify-center text-amber-600 flex-shrink-0">
              <AlertCircle className="w-6 h-6" />
            </div>
            <div>
              <h4 className="text-sm font-black text-amber-800 uppercase tracking-tight mb-1">Notas Fiscais em Unidades Divergentes</h4>
              <p className="text-xs text-amber-700 font-medium leading-relaxed">
                As notas fiscais abaixo foram registradas em uma unidade (Matriz/Filial), mas de acordo com as novas regras de CNPJ e Nomes, 
                elas pertencem a outra unidade. Corrija-as para que o estoque seja movido automaticamente.
              </p>
            </div>
          </div>

          <div className="bg-white rounded-3xl border border-gray-100 shadow-sm overflow-hidden">
             <div className="overflow-x-auto">
                <table className="w-full">
                  <thead>
                    <tr className="bg-gray-50 border-b border-gray-100">
                      <th className="text-left p-6 pl-8 text-[10px] font-black text-gray-400 uppercase tracking-widest">Nota / Fornecedor</th>
                      <th className="text-center p-6 text-[10px] font-black text-gray-400 uppercase tracking-widest">Unidade Atual</th>
                      <th className="text-center p-6 text-[10px] font-black text-gray-400 uppercase tracking-widest">Unidade Correta</th>
                      <th className="text-right p-6 pr-8 text-[10px] font-black text-gray-400 uppercase tracking-widest">Ação</th>
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-gray-50">
                    {nfeDivergences.length === 0 ? (
                      <tr>
                        <td colSpan={4} className="p-20 text-center">
                          <div className="flex flex-col items-center gap-3">
                            <div className="w-16 h-16 bg-emerald-50 rounded-full flex items-center justify-center text-emerald-500">
                              <CheckCircle2 className="w-8 h-8" />
                            </div>
                            <p className="text-xs font-black text-gray-400 uppercase tracking-widest">Nenhuma nota fora de unidade encontrada!</p>
                          </div>
                        </td>
                      </tr>
                    ) : (
                      nfeDivergences.map(({ nfe, currentBranch, idealBranch }) => (
                        <tr key={nfe.id} className="hover:bg-gray-50/50 transition-all group">
                          <td className="p-6 pl-8">
                            <div className="flex flex-col">
                              <span className="text-sm font-black text-gray-900 group-hover:text-accent transition-colors">NF {nfe.nNF}</span>
                              <span className="text-[10px] font-black text-gray-400 uppercase tracking-widest truncate max-w-[200px]">{nfe.emit?.xNome || 'N/A'}</span>
                            </div>
                          </td>
                          <td className="p-6 text-center">
                            <span className="px-3 py-1 bg-gray-100 text-gray-500 rounded-full text-[10px] font-black uppercase">
                              {currentBranch}
                            </span>
                          </td>
                          <td className="p-6 text-center">
                            <div className="flex items-center justify-center gap-2">
                               <ArrowRight className="w-3 h-3 text-gray-300" />
                               <span className={cn(
                                 "px-3 py-1 rounded-full text-[10px] font-black uppercase tracking-widest",
                                 idealBranch === 'Desk On Click' ? "bg-blue-100 text-blue-700" : "bg-emerald-100 text-emerald-700"
                               )}>
                                 {idealBranch}
                               </span>
                            </div>
                          </td>
                          <td className="p-6 pr-8 text-right">
                             <button
                               onClick={() => handleFixNfeBranch(nfe, currentBranch, idealBranch)}
                               disabled={isProcessing}
                               className="px-4 py-2 bg-amber-50 text-amber-600 rounded-xl text-[10px] font-black uppercase tracking-widest hover:bg-amber-500 hover:text-white transition-all border border-amber-200 flex items-center gap-2 ml-auto shadow-sm"
                             >
                               <RefreshCw className={cn("w-3 h-3", isProcessing && "animate-spin")} />
                               Mover Estoque
                             </button>
                          </td>
                        </tr>
                      ))
                    )}
                  </tbody>
                </table>
             </div>
          </div>
        </div>
      )}
    </div>
  );
};
