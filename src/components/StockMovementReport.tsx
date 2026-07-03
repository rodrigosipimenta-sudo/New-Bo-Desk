import React from 'react';
import { motion } from 'motion/react';
import { 
  ArrowDownLeft, ArrowUpRight, Search, Filter, 
  Calendar, FileText, User, ShoppingCart, 
  ChevronRight, ArrowRight, Download, Package, 
  AlertCircle, History, TrendingDown, TrendingUp,
  ArrowRightLeft
} from 'lucide-react';
import { Product, NfeData, Sale, PurchaseOrder, InterBranchTransaction } from '../types';
import { cn } from '../lib/utils';

interface StockMovementReportProps {
  products: Product[];
  inboundHistory: NfeData[];
  purchaseOrders: PurchaseOrder[];
  outboundHistory: Sale[];
  interBranchTransactions?: InterBranchTransaction[];
  onProductClick?: (product: Product) => void;
}

export const StockMovementReport: React.FC<StockMovementReportProps> = ({
  products,
  inboundHistory,
  purchaseOrders,
  outboundHistory,
  interBranchTransactions = [],
  onProductClick
}) => {
  const [searchTerm, setSearchTerm] = React.useState('');
  const [filterType, setFilterType] = React.useState<'all' | 'inbound' | 'outbound'>('all');
  const [dateRange, setDateRange] = React.useState<'today' | 'week' | 'month' | 'all'>('all');

  // Flatten all movements
  const allMovements = React.useMemo(() => {
    const nfeInbound = inboundHistory.flatMap(nfe => {
      const branchName = nfe.destinationBranch || 'Irmãos Pimenta';
      const isFilial = branchName === 'Desk On Click';
      return nfe.items.map(item => ({
        id: `nfe-${nfe.id}-${item.cProd}`,
        type: 'inbound',
        date: nfe.date || nfe.createdAt?.toDate?.()?.toISOString() || '',
        quantity: parseFloat(item.qCom || '0'),
        unitPrice: parseFloat(item.vUnCom || '0'),
        totalValue: parseFloat(item.vProd || '0') || (parseFloat(item.qCom || '0') * parseFloat(item.vUnCom || '0')),
        reference: `NF-e ${nfe.nNF}`,
        entity: nfe.emit.xNome,
        productSku: item.skuInterno || item.cProd,
        productName: item.xProd,
        productId: item.linkedProductId,
        link: nfe.id,
        origin: 'nfe'
      }));
    });

    const poInbound = purchaseOrders.flatMap(order => 
      order.items.map((item, idx) => {
        const normalizedBranch = order.branch === 'Filial' || order.branch === 'Desk On Click' ? 'Desk On Click' : 'Irmãos Pimenta';
        return {
          id: `po-${order.id}-${idx}`,
          type: 'inbound',
          date: order.date || (order.createdAt as any)?.toDate?.()?.toISOString() || '',
          quantity: item.quantity,
          unitPrice: item.unitPrice,
          totalValue: item.totalPrice,
          reference: `Entrada: ${order.orderNumber}`,
          entity: `${order.supplier} [${normalizedBranch}]`,
          productSku: item.sku,
          productName: item.description,
          productId: item.productId,
          link: order.id,
          origin: 'po'
        };
      })
    );

    const outbound = outboundHistory.flatMap(sale => 
      sale.items.map(item => {
        const saleBranch = (sale as any).branch === 'Filial' || (sale as any).branch === 'Desk On Click' ? 'Desk On Click' : 'Irmãos Pimenta';
        return {
          id: `out-${sale.id}-${item.productId}`,
          type: 'outbound',
          date: sale.date || (sale.createdAt as any)?.toDate?.()?.toISOString() || '',
          quantity: item.quantity,
          unitPrice: item.unitPrice,
          totalValue: item.totalPrice,
          reference: `Venda #${sale.saleNumber}${sale.mlSaleId ? ` (${sale.mlSaleId})` : ''}`,
          entity: `${sale.customer || 'Consumidor'} [${saleBranch}]`,
          productSku: item.sku,
          productName: item.description,
          productId: item.productId,
          link: sale.id,
          origin: 'sale',
          status: sale.status
        };
      })
    ).filter(mov => !['Cancelado', 'Devolvido', 'Orçamento'].includes(mov.status || ''));

    const transfers = interBranchTransactions.flatMap(t => {
      const movements = [];
      
      // Output movement (from)
      movements.push({
        id: `trans-out-${t.id}`,
        type: 'outbound',
        date: t.date || (t.createdAt as any)?.toDate?.()?.toISOString() || '',
        quantity: t.quantity,
        unitPrice: t.unitPrice,
        totalValue: t.totalValue,
        reference: `Transferência entre filiais`,
        entity: `Origem: ${t.fromBranch} → Destino: ${t.toBranch}`,
        productSku: t.productSku,
        productName: t.description,
        productId: t.productId,
        link: t.id,
        origin: 'transfer'
      });

      // Input movement (to)
      movements.push({
        id: `trans-in-${t.id}`,
        type: 'inbound',
        date: t.date || (t.createdAt as any)?.toDate?.()?.toISOString() || '',
        quantity: t.quantity,
        unitPrice: t.unitPrice,
        totalValue: t.totalValue,
        reference: `Transferência entre filiais`,
        entity: `Origem: ${t.fromBranch} → Destino: ${t.toBranch}`,
        productSku: t.productSku,
        productName: t.description,
        productId: t.productId,
        link: t.id,
        origin: 'transfer'
      });

      return movements;
    });

    return [...nfeInbound, ...poInbound, ...outbound, ...transfers]
      .sort((a, b) => {
        const dateA = new Date(a.date);
        const dateB = new Date(b.date);
        
        // If one date is invalid, push it to the end
        if (isNaN(dateA.getTime())) return 1;
        if (isNaN(dateB.getTime())) return -1;
        
        return dateB.getTime() - dateA.getTime();
      });
  }, [inboundHistory, purchaseOrders, outboundHistory, interBranchTransactions]);

  const filteredMovements = allMovements.filter(m => {
    const matchesSearch = 
      m.productName.toLowerCase().includes(searchTerm.toLowerCase()) ||
      m.productSku.toLowerCase().includes(searchTerm.toLowerCase()) ||
      m.reference.toLowerCase().includes(searchTerm.toLowerCase()) ||
      m.entity.toLowerCase().includes(searchTerm.toLowerCase());
    
    const matchesType = filterType === 'all' || m.type === filterType;
    
    // Date filter logic
    let matchesDate = true;
    if (dateRange !== 'all' && m.date) {
      const movDate = new Date(m.date);
      if (isNaN(movDate.getTime())) {
        matchesDate = false;
      } else {
        const now = new Date();
        if (dateRange === 'today') {
          matchesDate = 
            movDate.getDate() === now.getDate() &&
            movDate.getMonth() === now.getMonth() &&
            movDate.getFullYear() === now.getFullYear();
        } else if (dateRange === 'week') {
          const sevenDaysAgo = new Date();
          sevenDaysAgo.setDate(now.getDate() - 7);
          matchesDate = movDate >= sevenDaysAgo;
        } else if (dateRange === 'month') {
          const thirtyDaysAgo = new Date();
          thirtyDaysAgo.setDate(now.getDate() - 30);
          matchesDate = movDate >= thirtyDaysAgo;
        }
      }
    }

    return matchesSearch && matchesType && matchesDate;
  });

  const totals = React.useMemo(() => {
    return filteredMovements.reduce((acc, curr) => {
      if (curr.type === 'inbound') {
        acc.inboundQty += curr.quantity;
        acc.inboundValue += curr.totalValue;
      } else {
        acc.outboundQty += curr.quantity;
        acc.outboundValue += curr.totalValue;
      }
      return acc;
    }, { inboundQty: 0, inboundValue: 0, outboundQty: 0, outboundValue: 0 });
  }, [filteredMovements]);

  return (
    <div className="space-y-6">
      {/* Header Stats */}
      <div className="grid grid-cols-1 md:grid-cols-4 gap-4">
        <div className="bg-white p-6 rounded-3xl border border-gray-100 shadow-sm">
          <div className="flex items-center gap-3 mb-4">
            <div className="w-10 h-10 bg-emerald-50 rounded-xl flex items-center justify-center text-emerald-500">
              <TrendingUp className="w-5 h-5" />
            </div>
            <span className="text-[10px] font-black text-gray-400 uppercase tracking-widest">Total Entradas</span>
          </div>
          <p className="text-2xl font-black text-gray-900">{totals.inboundQty.toLocaleString()}</p>
          <p className="text-[10px] font-bold text-gray-400 uppercase mt-1">unidades recebidas</p>
        </div>

        <div className="bg-white p-6 rounded-3xl border border-gray-100 shadow-sm">
          <div className="flex items-center gap-3 mb-4">
            <div className="w-10 h-10 bg-blue-50 rounded-xl flex items-center justify-center text-blue-500">
              <TrendingDown className="w-5 h-5" />
            </div>
            <span className="text-[10px] font-black text-gray-400 uppercase tracking-widest">Total Saídas</span>
          </div>
          <p className="text-2xl font-black text-gray-900">{totals.outboundQty.toLocaleString()}</p>
          <p className="text-[10px] font-bold text-gray-400 uppercase mt-1">unidades vendidas</p>
        </div>

        <div className="bg-white p-6 rounded-3xl border border-gray-100 shadow-sm">
          <div className="flex items-center gap-3 mb-4">
            <div className="w-10 h-10 bg-emerald-50 rounded-xl flex items-center justify-center text-emerald-600">
              <History className="w-5 h-5" />
            </div>
            <span className="text-[10px] font-black text-gray-400 uppercase tracking-widest">Valor Entrada</span>
          </div>
          <p className="text-2xl font-black text-gray-900">R$ {totals.inboundValue.toLocaleString('pt-BR', { minimumFractionDigits: 2 })}</p>
          <p className="text-[10px] font-bold text-gray-400 uppercase mt-1">investimento total</p>
        </div>

        <div className="bg-white p-6 rounded-3xl border border-gray-100 shadow-sm">
          <div className="flex items-center gap-3 mb-4">
            <div className="w-10 h-10 bg-blue-50 rounded-xl flex items-center justify-center text-blue-600">
              <Package className="w-5 h-5" />
            </div>
            <span className="text-[10px] font-black text-gray-400 uppercase tracking-widest">Valor Saída</span>
          </div>
          <p className="text-2xl font-black text-gray-900">R$ {totals.outboundValue.toLocaleString('pt-BR', { minimumFractionDigits: 2 })}</p>
          <p className="text-[10px] font-bold text-gray-400 uppercase mt-1">faturamento total</p>
        </div>
      </div>

      {/* Filters */}
      <div className="bg-white p-6 rounded-3xl border border-gray-100 shadow-sm flex flex-col xl:flex-row gap-4 items-center">
        <div className="flex-1 w-full relative">
          <label className="text-[9px] font-black text-gray-400 uppercase tracking-widest absolute -top-2 left-4 bg-white px-2 z-10">Buscar Movimentação</label>
          <Search className="absolute left-4 top-1/2 -translate-y-1/2 w-4 h-4 text-gray-400" />
          <input 
            type="text" 
            placeholder="Produto, SKU, NF ou Cliente..."
            className="w-full pl-11 pr-4 py-3 bg-gray-50 border border-gray-200 rounded-2xl text-xs font-bold outline-none focus:ring-2 focus:ring-accent transition-all"
            value={searchTerm}
            onChange={(e) => setSearchTerm(e.target.value)}
          />
        </div>

        <div className="flex items-center gap-4 w-full xl:w-auto">
          <div className="flex bg-gray-100 p-1 rounded-2xl">
             <button 
               onClick={() => setFilterType('all')}
               className={cn(
                 "px-4 py-2 rounded-xl text-[10px] font-black uppercase tracking-widest transition-all",
                 filterType === 'all' ? "bg-white text-gray-900 shadow-sm" : "text-gray-400 hover:text-gray-600"
               )}
             >Todos</button>
             <button 
               onClick={() => setFilterType('inbound')}
               className={cn(
                 "px-4 py-2 rounded-xl text-[10px] font-black uppercase tracking-widest transition-all",
                 filterType === 'inbound' ? "bg-emerald-500 text-white shadow-md shadow-emerald-200" : "text-gray-400 hover:text-gray-600"
               )}
             >Entradas</button>
             <button 
               onClick={() => setFilterType('outbound')}
               className={cn(
                 "px-4 py-2 rounded-xl text-[10px] font-black uppercase tracking-widest transition-all",
                 filterType === 'outbound' ? "bg-blue-500 text-white shadow-md shadow-blue-200" : "text-gray-400 hover:text-gray-600"
               )}
             >Saídas</button>
          </div>

          <button className="flex items-center gap-2 px-6 py-3 bg-gray-900 text-white rounded-2xl text-[10px] font-black uppercase tracking-widest hover:bg-accent transition-all shadow-lg active:scale-95">
            <Download className="w-4 h-4" /> Exportar
          </button>
        </div>
      </div>

      {/* Movements List */}
      <div className="bg-white rounded-3xl border border-gray-100 shadow-sm overflow-hidden overflow-x-auto">
        <table className="w-full">
          <thead>
            <tr className="bg-gray-50 border-b border-gray-100">
              <th className="text-left p-4 pl-8 text-[10px] font-black text-gray-400 uppercase tracking-widest">Data</th>
              <th className="text-left p-4 text-[10px] font-black text-gray-400 uppercase tracking-widest">Produto</th>
              <th className="text-left p-4 text-[10px] font-black text-gray-400 uppercase tracking-widest">Referência</th>
              <th className="text-left p-4 text-[10px] font-black text-gray-400 uppercase tracking-widest">Origem/Destino</th>
              <th className="text-center p-4 text-[10px] font-black text-gray-400 uppercase tracking-widest">Qtd</th>
              <th className="text-right p-4 pr-8 text-[10px] font-black text-gray-400 uppercase tracking-widest">Valor</th>
            </tr>
          </thead>
          <tbody className="divide-y divide-gray-50">
            {filteredMovements.length > 0 ? filteredMovements.map((mov) => (
              <tr key={mov.id} className="hover:bg-gray-50/50 transition-colors group">
                <td className="p-4 pl-8">
                  <div className="flex flex-col">
                    <span className="text-xs font-black text-gray-900">{new Date(mov.date).toLocaleDateString('pt-BR')}</span>
                    <span className="text-[9px] font-bold text-gray-400">{new Date(mov.date).toLocaleTimeString('pt-BR', { hour: '2-digit', minute: '2-digit' })}</span>
                  </div>
                </td>
                <td className="p-4">
                  <div className="flex items-center gap-3">
                    <div className={cn(
                      "w-10 h-10 rounded-xl flex items-center justify-center transition-transform group-hover:scale-110",
                      mov.origin === 'transfer' ? "bg-purple-50 text-purple-600" :
                      mov.type === 'inbound' ? "bg-emerald-50 text-emerald-500" : "bg-blue-50 text-blue-500"
                    )}>
                      {mov.origin === 'transfer' ? <ArrowRightLeft className="w-5 h-5" /> :
                       mov.type === 'inbound' ? <ArrowDownLeft className="w-5 h-5" /> : <ArrowUpRight className="w-5 h-5" />}
                    </div>
                    <div 
                      className="flex flex-col cursor-pointer"
                      onClick={() => {
                        const product = products.find(p => p.id === mov.productId);
                        if (product && onProductClick) onProductClick(product);
                      }}
                    >
                      <span className="text-[9px] font-black text-gray-400 uppercase tracking-widest">{mov.productSku}</span>
                      <span className="text-xs font-bold text-gray-900 group-hover:text-accent transition-colors">{mov.productName}</span>
                    </div>
                  </div>
                </td>
                <td className="p-4">
                  <div className="flex items-center gap-2">
                    <FileText className="w-3.5 h-3.5 text-gray-400" />
                    <span className="text-[10px] font-black text-gray-600 uppercase tracking-tight">{mov.reference}</span>
                  </div>
                </td>
                <td className="p-4">
                  <div className="flex items-center gap-2">
                    <User className="w-3.5 h-3.5 text-gray-400" />
                    <span className="text-[10px] font-bold text-gray-600 uppercase">{mov.entity}</span>
                  </div>
                </td>
                <td className="p-4 text-center">
                  <span className={cn(
                    "px-3 py-1 rounded-full text-[10px] font-black uppercase tracking-widest",
                    mov.origin === 'transfer' ? "bg-purple-100 text-purple-700" :
                    mov.type === 'inbound' ? "bg-emerald-50 text-emerald-600" : "bg-blue-50 text-blue-600"
                  )}>
                    {mov.origin === 'transfer' ? '⇄' : mov.type === 'inbound' ? '+' : '-'}{mov.quantity}
                  </span>
                </td>
                <td className="p-4 pr-8 text-right">
                  <span className="text-xs font-black text-gray-900">R$ {mov.totalValue.toLocaleString('pt-BR', { minimumFractionDigits: 2 })}</span>
                </td>
              </tr>
            )) : (
              <tr>
                <td colSpan={6} className="p-20 text-center">
                  <div className="flex flex-col items-center gap-3 opacity-30">
                    <History className="w-12 h-12 text-gray-400" />
                    <p className="text-xs font-black uppercase tracking-[0.2em] text-gray-500">Nenhuma movimentação encontrada</p>
                  </div>
                </td>
              </tr>
            )}
          </tbody>
        </table>
      </div>
    </div>
  );
};
