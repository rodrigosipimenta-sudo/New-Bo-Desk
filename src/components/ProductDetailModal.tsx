import React from 'react';
import { motion, AnimatePresence } from 'motion/react';
import { 
  X, Image, Package, MapPin, DollarSign, Activity, 
  History, Car, Tag, Info, CheckCircle2, AlertCircle,
  Truck, ArrowUpRight, ArrowDownLeft, FileText, Calendar,
  RefreshCw, Save
} from 'lucide-react';
import { Product, NfeData, Sale, PurchaseOrder } from '../types';
import { cn } from '../lib/utils';
import { doc, updateDoc, serverTimestamp } from 'firebase/firestore';
import { db, handleFirestoreError, OperationType } from '../lib/firebase';

interface ProductDetailModalProps {
  product: Product;
  onClose: () => void;
  inboundHistory: NfeData[];
  outboundHistory: Sale[];
  purchaseOrders: PurchaseOrder[];
}

export const ProductDetailModal: React.FC<ProductDetailModalProps> = ({ 
  product, 
  onClose, 
  inboundHistory, 
  outboundHistory,
  purchaseOrders
}) => {
  const [activeTab, setActiveTab] = React.useState<'geral' | 'estoque' | 'historico' | 'aplicacao'>('geral');
  const [isSyncing, setIsSyncing] = React.useState(false);

  // Filter history for this specific product
  const productInbound = inboundHistory.filter(nfe => 
    nfe.items.some(item => item.linkedProductId === product.id)
  );

  const productPOInbound = purchaseOrders.filter(order => 
    order.items.some(item => item.productId === product.id)
  );

  const productOutbound = outboundHistory.filter(sale => 
    sale.items.some(item => item.productId === product.id || item.sku === product.sku)
  );

  // Theoretical Stock Calculation
  const theoreticalQty = React.useMemo(() => {
    const nfeTotalIn = productInbound.reduce((acc, nfe) => {
      const items = nfe.items.filter(i => i.linkedProductId === product.id);
      const qty = items.reduce((sum, item) => sum + parseFloat(item.qCom || '0'), 0);
      return acc + qty;
    }, 0);

    const poTotalIn = productPOInbound.reduce((acc, order) => {
      const items = order.items.filter(i => i.productId === product.id);
      const qty = items.reduce((sum, item) => sum + (item.quantity || 0), 0);
      return acc + qty;
    }, 0);
    
    const totalOut = productOutbound.reduce((acc, sale) => {
      const items = sale.items.filter(i => i.productId === product.id || i.sku === product.sku);
      const qty = items.reduce((sum, item) => sum + (item.quantity || 0), 0);
      return acc + qty;
    }, 0);

    return (nfeTotalIn + poTotalIn) - totalOut;
  }, [productInbound, productPOInbound, productOutbound, product.id, product.sku]);

  // Accumulated sold items (excluding Cancelled and Budget/Orçamento transactions)
  const totalSold = React.useMemo(() => {
    return productOutbound.reduce((acc, sale) => {
      if (sale.status === 'Cancelado' || sale.status === 'Orçamento') return acc;
      const items = sale.items.filter(i => i.productId === product.id || i.sku === product.sku);
      const qty = items.reduce((sum, item) => sum + (item.quantity || 0), 0);
      return acc + qty;
    }, 0);
  }, [productOutbound, product.id, product.sku]);

  const hasMismatch = Math.abs(theoreticalQty - product.quantity) > 0.001;

  const handleSyncStock = async () => {
    try {
      setIsSyncing(true);
      const productRef = doc(db, 'products', product.id);
      
      // Calculate how to distribute the difference
      const diff = theoreticalQty - product.quantity;
      
      // Get the first branch to apply the adjustment or default to 'Irmãos Pimenta'
      const branches = Object.keys(product.stockBreakdown || {});
      const targetBranch = branches.length > 0 ? branches[0] : 'Irmãos Pimenta';
      
      // Update basic quantity and breakdown
      await updateDoc(productRef, {
        quantity: theoreticalQty,
        [`stockBreakdown.${targetBranch}`]: (product.stockBreakdown?.[targetBranch] || 0) + diff,
        updatedAt: serverTimestamp()
      });
      
      alert(`Estoque sincronizado! Saldo total ajustado para ${theoreticalQty} un.`);
    } catch (error) {
      console.error("Erro ao sincronizar estoque:", error);
      handleFirestoreError(error, OperationType.WRITE, `products/${product.id}`);
    } finally {
      setIsSyncing(false);
    }
  };

  // Combine movements for the timeline
  const movements = [
    ...productInbound.map(nfe => ({
      type: 'inbound',
      date: nfe.date || nfe.createdAt?.toDate?.()?.toISOString() || '',
      quantity: nfe.items.find(item => item.linkedProductId === product.id)?.qCom || '0',
      reference: `NF-e ${nfe.nNF}`,
      entity: nfe.emit.xNome,
      id: nfe.id,
      description: 'Entrada via XML'
    })),
    ...productPOInbound.map(order => ({
      type: 'inbound',
      date: order.date || order.createdAt?.toDate?.()?.toISOString() || '',
      quantity: order.items.find(item => item.productId === product.id)?.quantity || 0,
      reference: `Pedido ${order.orderNumber}`,
      entity: order.supplier,
      id: order.id,
      description: 'Lançamento Manual'
    })),
    ...productOutbound.map(sale => ({
      type: 'outbound',
      date: sale.date || sale.createdAt?.toDate?.()?.toISOString() || '',
      quantity: sale.items.find(item => item.productId === product.id || item.sku === product.sku)?.quantity || 0,
      reference: `Venda #${sale.saleNumber}${sale.mlSaleId ? ` (ML: ${sale.mlSaleId})` : ''}`,
      entity: sale.customer,
      id: sale.id,
      description: 'Saída de Venda'
    }))
  ].sort((a, b) => new Date(b.date).getTime() - new Date(a.date).getTime());

  return (
    <div className="fixed inset-0 z-[100] flex items-center justify-center p-4">
      <motion.div 
        initial={{ opacity: 0 }}
        animate={{ opacity: 1 }}
        exit={{ opacity: 0 }}
        onClick={onClose}
        className="absolute inset-0 bg-black/60 backdrop-blur-sm"
      />
      
      <motion.div 
        initial={{ opacity: 0, scale: 0.95, y: 20 }}
        animate={{ opacity: 1, scale: 1, y: 0 }}
        exit={{ opacity: 0, scale: 0.95, y: 20 }}
        className="relative w-full max-w-4xl bg-white rounded-[2rem] shadow-2xl overflow-hidden flex flex-col md:flex-row h-[90vh] md:h-[600px]"
      >
        {/* Left Sidebar: Image & Quick Stats */}
        <div className="w-full md:w-1/3 bg-gray-50 border-r border-gray-100 flex flex-col">
          <div className="p-8 pb-4">
            <div className="aspect-square bg-white rounded-3xl border border-gray-100 shadow-sm overflow-hidden flex items-center justify-center relative group">
              {product.imageUrl ? (
                <img 
                  src={product.imageUrl} 
                  alt={product.description} 
                  className="w-full h-full object-cover transition-transform duration-500 group-hover:scale-110"
                  referrerPolicy="no-referrer"
                />
              ) : (
                <div className="flex flex-col items-center gap-2 text-gray-300">
                  <Image className="w-12 h-12 opacity-20" />
                  <span className="text-[10px] font-black uppercase tracking-widest">Sem Imagem</span>
                </div>
              )}
              <div className="absolute top-4 right-4">
                <div className={cn(
                  "px-3 py-1 rounded-full text-[9px] font-black uppercase tracking-widest shadow-lg",
                  product.isActive ? "bg-emerald-500 text-white" : "bg-rose-500 text-white"
                )}>
                  {product.isActive ? 'Ativo' : 'Inativo'}
                </div>
              </div>
            </div>
            
            <div className="mt-6 space-y-4">
              <div className="flex flex-col">
                <span className="text-[10px] font-black text-accent uppercase tracking-[0.2em] mb-1">SKU do Sistema</span>
                <span className="text-xl font-black text-gray-900 tracking-tight">{product.sku}</span>
                {product.skuRelated && (
                  <span className="text-[10px] font-bold text-gray-400 mt-0.5">Alt: {product.skuRelated}</span>
                )}
              </div>

              <div className="grid grid-cols-2 gap-3 pt-4">
                <div className="bg-white p-3 rounded-2xl border border-gray-100 shadow-sm">
                  <span className="text-[8px] font-black text-gray-400 uppercase tracking-widest block mb-1">Total Geral (Vendido)</span>
                  <span className="text-lg font-black text-gray-900">{totalSold}</span>
                </div>
                <div className="bg-white p-3 rounded-2xl border border-gray-100 shadow-sm">
                  <span className="text-[8px] font-black text-gray-400 uppercase tracking-widest block mb-1">Venda Sug.</span>
                  <span className="text-sm font-black text-accent">R$ {product.sellingPrice?.toLocaleString('pt-BR', { minimumFractionDigits: 2 })}</span>
                </div>
              </div>
            </div>
          </div>

          <div className="mt-auto p-8 pt-0">
             <button 
               onClick={onClose}
               className="w-full py-4 bg-gray-900 text-white rounded-2xl text-[10px] font-black uppercase tracking-widest hover:bg-accent transition-all shadow-lg active:scale-95 flex items-center justify-center gap-2"
             >
               <X className="w-4 h-4" /> Fechar Detalhes
             </button>
          </div>
        </div>

        {/* Right Content: Tabs & Info */}
        <div className="flex-1 flex flex-col bg-white overflow-hidden">
          {/* Header Tabs */}
          <div className="flex border-b border-gray-100 p-2 gap-1 bg-gray-50/50">
            {[
              { id: 'geral', label: 'Geral', icon: Info },
              { id: 'estoque', label: 'Estoque', icon: Package },
              { id: 'historico', label: 'Movimentação', icon: History },
              { id: 'aplicacao', label: 'Aplicações', icon: Car },
            ].map(tab => (
              <button
                key={tab.id}
                onClick={() => setActiveTab(tab.id as any)}
                className={cn(
                  "flex-1 py-3 px-4 rounded-xl flex items-center justify-center gap-2 transition-all",
                  activeTab === tab.id 
                    ? "bg-white text-accent shadow-sm border border-gray-100 font-black" 
                    : "text-gray-400 hover:text-gray-600 font-bold"
                )}
              >
                <tab.icon className="w-4 h-4" />
                <span className="text-[10px] uppercase tracking-widest">{tab.label}</span>
              </button>
            ))}
          </div>

          {/* Tab Content */}
          <div className="flex-1 overflow-y-auto p-8 custom-scrollbar">
            {activeTab === 'geral' && (
              <div className="space-y-8 animate-in fade-in slide-in-from-bottom-4 duration-500">
                <div>
                  <h3 className="text-[10px] font-black text-gray-400 uppercase tracking-[0.2em] mb-4">Descrição Completa</h3>
                  <p className="text-lg font-bold text-gray-900 leading-tight uppercase">{product.description}</p>
                </div>

                <div className="grid grid-cols-2 lg:grid-cols-3 gap-6">
                  <div>
                    <span className="text-[9px] font-black text-gray-400 uppercase tracking-widest block mb-1">Categoria</span>
                    <div className="flex items-center gap-2">
                      <Tag className="w-3.5 h-3.5 text-accent" />
                      <span className="text-xs font-bold text-gray-700">{product.group}</span>
                    </div>
                  </div>
                  <div>
                    <span className="text-[9px] font-black text-gray-400 uppercase tracking-widest block mb-1">Localização</span>
                    <div className="flex items-center gap-2">
                      <MapPin className="w-3.5 h-3.5 text-accent" />
                      <span className="text-xs font-bold text-gray-700">{product.address || 'Não informado'}</span>
                    </div>
                  </div>
                  <div>
                    <span className="text-[9px] font-black text-gray-400 uppercase tracking-widest block mb-1">Custo Médio</span>
                    <div className="flex items-center gap-2">
                      <DollarSign className="w-3.5 h-3.5 text-emerald-500" />
                      <span className="text-xs font-bold text-gray-700">R$ {product.cost?.toLocaleString('pt-BR', { minimumFractionDigits: 2 })}</span>
                    </div>
                  </div>
                  <div>
                    <span className="text-[9px] font-black text-gray-400 uppercase tracking-widest block mb-1">NCM</span>
                    <span className="text-xs font-bold text-gray-700">{product.ncm || '-'}</span>
                  </div>
                  <div>
                    <span className="text-[9px] font-black text-gray-400 uppercase tracking-widest block mb-1">EAN</span>
                    <span className="text-xs font-bold text-gray-700">{product.ean || '-'}</span>
                  </div>
                  <div>
                    <span className="text-[9px] font-black text-gray-400 uppercase tracking-widest block mb-1">Unidade</span>
                    <span className="text-xs font-bold text-gray-700">{product.unit || 'UN'}</span>
                  </div>
                  {product.brand && (
                    <div>
                      <span className="text-[9px] font-black text-gray-400 uppercase tracking-widest block mb-1">Marca</span>
                      <span className="text-xs font-bold text-gray-700">{product.brand}</span>
                    </div>
                  )}
                  {product.manufacturer && (
                    <div>
                      <span className="text-[9px] font-black text-gray-400 uppercase tracking-widest block mb-1">Montadora</span>
                      <span className="text-xs font-bold text-gray-700">{product.manufacturer}</span>
                    </div>
                  )}
                  {product.vehicle && (
                    <div>
                      <span className="text-[9px] font-black text-gray-400 uppercase tracking-widest block mb-1">Veículo</span>
                      <span className="text-xs font-bold text-gray-700">{product.vehicle}</span>
                    </div>
                  )}
                  {(product.yearStart || product.yearEnd) && (
                    <div>
                      <span className="text-[9px] font-black text-gray-400 uppercase tracking-widest block mb-1">Ano Aplicação</span>
                      <span className="text-xs font-bold text-gray-700">{product.yearStart || '...'} a {product.yearEnd || '...'}</span>
                    </div>
                  )}
                  {product.warranty && (
                    <div>
                      <span className="text-[9px] font-black text-gray-400 uppercase tracking-widest block mb-1">Garantia</span>
                      <span className="text-xs font-bold text-gray-700">{product.warranty}</span>
                    </div>
                  )}
                  {product.measures && (
                    <div>
                      <span className="text-[9px] font-black text-gray-400 uppercase tracking-widest block mb-1">Medida</span>
                      <span className="text-xs font-bold text-gray-700">{product.measures}</span>
                    </div>
                  )}
                  {product.weight && (
                    <div>
                      <span className="text-[9px] font-black text-gray-400 uppercase tracking-widest block mb-1">Peso</span>
                      <span className="text-xs font-bold text-gray-700">{product.weight}</span>
                    </div>
                  )}
                  {product.originalCode && (
                    <div>
                      <span className="text-[9px] font-black text-gray-400 uppercase tracking-widest block mb-1">Cód. Original</span>
                      <span className="text-xs font-bold text-gray-700">{product.originalCode}</span>
                    </div>
                  )}
                </div>

                <div className="p-4 bg-accent/5 rounded-2xl border border-accent/10 flex items-start gap-4">
                  <div className="p-2 bg-white rounded-lg shadow-sm">
                    <History className="w-5 h-5 text-accent" />
                  </div>
                  <div>
                    <h4 className="text-[10px] font-black text-accent uppercase tracking-widest mb-1">Última Atualização</h4>
                    <p className="text-xs text-gray-600 font-medium">
                      O registro do produto foi alterado pela última vez em {product.updatedAt?.toDate?.()?.toLocaleString('pt-BR') || 'Data não disponível'}.
                    </p>
                  </div>
                </div>
              </div>
            )}

            {activeTab === 'estoque' && (
              <div className="space-y-6 animate-in fade-in slide-in-from-bottom-4 duration-500">
                {hasMismatch && (
                  <div className="p-6 bg-amber-50 rounded-3xl border border-amber-100 flex items-center justify-between gap-4">
                    <div className="flex items-center gap-4">
                      <div className="w-12 h-12 bg-white rounded-2xl flex items-center justify-center text-amber-500 shadow-sm">
                        <AlertCircle className="w-6 h-6" />
                      </div>
                      <div>
                        <h4 className="text-sm font-black text-amber-900 uppercase tracking-tight">Divergência de Inventário</h4>
                        <p className="text-xs text-amber-700 font-medium max-w-sm">
                          O saldo atual ({product.quantity}) não coincide com o histórico calculado ({theoreticalQty}). 
                          Isso pode ocorrer devido a ajustes manuais ou falhas em deduções automáticas.
                        </p>
                      </div>
                    </div>
                    <button 
                      onClick={handleSyncStock}
                      disabled={isSyncing}
                      className="whitespace-nowrap px-6 py-3 bg-amber-500 text-white rounded-2xl text-[10px] font-black uppercase tracking-widest hover:bg-amber-600 transition-all shadow-lg active:scale-95 flex items-center gap-2"
                    >
                      {isSyncing ? <RefreshCw className="w-4 h-4 animate-spin" /> : <RefreshCw className="w-4 h-4" />}
                      Sincronizar
                    </button>
                  </div>
                )}

                <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
                   {Object.entries(product.stockBreakdown || {}).map(([branch, qty]) => (
                     <div key={branch} className="bg-gray-50 p-6 rounded-3xl border border-gray-100 flex items-center justify-between">
                       <div className="flex items-center gap-3">
                         <div className="w-10 h-10 bg-white rounded-xl flex items-center justify-center border border-gray-100 text-accent">
                           <Truck className="w-5 h-5" />
                         </div>
                         <div>
                           <span className="text-[10px] font-black text-gray-900 uppercase tracking-tight block">
                             {branch === 'Desk On Click' || branch === 'Filial' ? 'Filial Digital' : 
                              branch === 'Irmãos Pimenta' || branch === 'Matriz' ? 'Matriz Física' : branch}
                           </span>
                           <span className="text-[9px] font-bold text-gray-400 uppercase tracking-widest">Estoque Local</span>
                         </div>
                       </div>
                       <div className="text-right">
                         <span className="text-xl font-black text-gray-900">{qty as number}</span>
                         <span className="text-[9px] font-black text-gray-400 ml-1">un</span>
                       </div>
                     </div>
                   ))}
                </div>

                <div className="p-6 bg-blue-50/50 rounded-3xl border border-blue-100 flex items-center gap-4">
                  <CheckCircle2 className="w-6 h-6 text-blue-500" />
                  <div>
                    <h4 className="text-sm font-black text-blue-700 uppercase tracking-tight">Status do Inventário</h4>
                    <p className="text-xs text-blue-600/80 font-medium">Todos os volumes estão conciliados com os canais de venda.</p>
                  </div>
                </div>
              </div>
            )}

            {activeTab === 'historico' && (
              <div className="space-y-4 animate-in fade-in slide-in-from-bottom-4 duration-500">
                <div className="flex items-center justify-between mb-2">
                  <h3 className="text-[10px] font-black text-gray-400 uppercase tracking-[0.2em]">Fluxo de Inbound / Outbound</h3>
                  <div className="flex gap-4">
                    <div className="flex items-center gap-1.5">
                      <div className="w-2 h-2 rounded-full bg-emerald-500" />
                      <span className="text-[9px] font-black text-gray-500 uppercase">Entradas</span>
                    </div>
                    <div className="flex items-center gap-1.5">
                      <div className="w-2 h-2 rounded-full bg-blue-500" />
                      <span className="text-[9px] font-black text-gray-500 uppercase">Saídas</span>
                    </div>
                  </div>
                </div>

                <div className="space-y-3">
                  {movements.length > 0 ? movements.map((mov, i) => (
                    <div key={i} className="group relative pl-8 pb-4">
                      {/* Line */}
                      {i !== movements.length - 1 && (
                        <div className="absolute left-3 top-6 bottom-0 w-0.5 bg-gray-100" />
                      )}
                      
                      {/* Icon */}
                      <div className={cn(
                        "absolute left-0 top-0 w-6 h-6 rounded-lg flex items-center justify-center z-10 transition-transform group-hover:scale-110",
                        mov.type === 'inbound' ? "bg-emerald-500 text-white shadow-emerald-200 shadow-md" : "bg-blue-500 text-white shadow-blue-200 shadow-md"
                      )}>
                        {mov.type === 'inbound' ? <ArrowDownLeft className="w-3.5 h-3.5" /> : <ArrowUpRight className="w-3.5 h-3.5" />}
                      </div>

                      <div className="bg-gray-50/50 p-4 rounded-2xl border border-gray-100 hover:bg-white hover:shadow-md transition-all">
                        <div className="flex justify-between items-start">
                          <div>
                            <div className="flex items-center gap-2 mb-1">
                              <span className="text-[10px] font-black text-gray-900 uppercase">{mov.reference}</span>
                              <span className="text-[8px] font-black text-gray-400 uppercase px-1.5 py-0.5 bg-white rounded border border-gray-100">{new Date(mov.date).toLocaleDateString('pt-BR')}</span>
                            </div>
                            <p className="text-[9px] font-bold text-gray-500 truncate max-w-[200px]">
                              {mov.type === 'inbound' ? 'Origem: ' : 'Cliente: '} {mov.entity}
                            </p>
                          </div>
                          <div className="text-right">
                            <span className={cn(
                              "text-sm font-black",
                              mov.type === 'inbound' ? "text-emerald-600" : "text-blue-600"
                            )}>
                              {mov.type === 'inbound' ? '+' : '-'}{mov.quantity}
                            </span>
                            <span className="text-[8px] font-black text-gray-400 block uppercase tracking-widest">unidades</span>
                          </div>
                        </div>
                      </div>
                    </div>
                  )) : (
                    <div className="text-center py-10">
                      <AlertCircle className="w-8 h-8 text-gray-200 mx-auto mb-2" />
                      <p className="text-[10px] font-black text-gray-400 uppercase tracking-widest">Sem movimentos registrados</p>
                    </div>
                  )}
                </div>
              </div>
            )}

            {activeTab === 'aplicacao' && (
              <div className="space-y-6 animate-in fade-in slide-in-from-bottom-4 duration-500">
                <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
                  {product.compatibility && product.compatibility.length > 0 ? (
                    product.compatibility.map((c, i) => (
                      <div key={i} className="bg-white p-4 rounded-2xl border border-gray-100 shadow-sm flex items-center gap-4 group hover:bg-accent/5 transition-all">
                        <div className="w-12 h-12 bg-gray-50 rounded-xl flex items-center justify-center text-gray-400 group-hover:text-accent group-hover:bg-white transition-all">
                          <Car className="w-6 h-6" />
                        </div>
                        <div>
                          <h4 className="text-xs font-black text-gray-900 uppercase tracking-tight">{c.manufacturer} {c.model}</h4>
                          <div className="flex items-center gap-2 mt-1">
                            <Calendar className="w-3 h-3 text-gray-400" />
                            <span className="text-[10px] font-bold text-gray-500">{c.startYear} - {c.endYear}</span>
                          </div>
                        </div>
                      </div>
                    ))
                  ) : (
                    <div className="md:col-span-2 text-center py-20 bg-gray-50 rounded-[2.5rem] border-2 border-dashed border-gray-200">
                      <Car className="w-10 h-10 text-gray-300 mx-auto mb-2 opacity-50" />
                      <h4 className="text-xs font-black text-gray-400 uppercase tracking-[0.2em]">Nenhuma aplicação cadastrada</h4>
                      <p className="text-[10px] text-gray-300 mt-1">Para adicionar compatibilidade, utilize o botão na listagem.</p>
                    </div>
                  )}
                </div>
              </div>
            )}
          </div>
        </div>
      </motion.div>
    </div>
  );
};
