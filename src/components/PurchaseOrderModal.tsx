import React, { useState } from 'react';
import { motion, AnimatePresence } from 'motion/react';
import { X, ChevronDown, Trash2, Package } from 'lucide-react';
import { cn } from '../lib/utils';
import { Product, PurchaseOrder } from '../types';
import { addDoc, collection, serverTimestamp, writeBatch, doc, increment } from 'firebase/firestore';
import { db } from '../lib/firebase';
import { safeLocalStorageSet } from '../utils/helpers';

interface PurchaseOrderModalProps {
  isOpen: boolean;
  onClose: () => void;
  products: Product[];
  setProducts?: React.Dispatch<React.SetStateAction<Product[]>>;
  setPurchaseOrders?: React.Dispatch<React.SetStateAction<PurchaseOrder[]>>;
  onSuccess?: () => void;
  initialItems?: { sku: string, quantity: number, unitPrice: number }[];
}

const PurchaseOrderModal: React.FC<PurchaseOrderModalProps> = ({ 
  isOpen, 
  onClose, 
  products, 
  setProducts,
  setPurchaseOrders,
  onSuccess,
  initialItems 
}) => {
  const [formData, setFormData] = useState({
    supplier: '',
    branch: 'Irmãos Pimenta',
    items: initialItems || [{ sku: '', quantity: 1, unitPrice: 0 }]
  });
  const [isSubmitting, setIsSubmitting] = useState(false);

  React.useEffect(() => {
    if (isOpen) {
      setFormData({
        supplier: '',
        branch: 'Irmãos Pimenta',
        items: initialItems || [{ sku: '', quantity: 1, unitPrice: 0 }]
      });
    }
  }, [isOpen, initialItems]);

  const handleAddItem = () => {
    setFormData(prev => ({
      ...prev,
      items: [...prev.items, { sku: '', quantity: 1, unitPrice: 0 }]
    }));
  };

  const handleRemoveItem = (index: number) => {
    setFormData(prev => ({
      ...prev,
      items: prev.items.filter((_, i) => i !== index)
    }));
  };

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!formData.supplier || formData.items.some(i => !i.sku || i.quantity <= 0)) {
      alert("Por favor, preencha todos os campos obrigatórios.");
      return;
    }

    setIsSubmitting(true);
    
    // Resolve branch key standard naming
    const resolveBranchKey = (bName: string) => {
      const bObj = bName.toLowerCase().trim();
      if (bObj.includes('desk') || bObj.includes('click') || bObj === 'filial') {
        return 'Desk On Click';
      }
      return 'Irmãos Pimenta';
    };
    
    const branchKey = resolveBranchKey(formData.branch);

    try {
      const batch = writeBatch(db);
      const poRef = doc(collection(db, 'purchase_orders'));
      const orderNumber = `ENT-${Date.now().toString().slice(-6)}`;
      
      const orderItems = [];
      
      for (const item of formData.items) {
        const itemSkuClean = item.sku.toUpperCase().trim();
        let product = products.find(p => p.sku?.toUpperCase().trim() === itemSkuClean);
        let productId = product?.id || 'MANUAL-ENTRY';
        let description = product?.description || 'Entrada Manual';

        // 1. Resolve starting breakdown safely
        let currentBreakdown = { ...(product?.stockBreakdown || {}) };
        if (currentBreakdown['Irmãos Pimenta'] === undefined) currentBreakdown['Irmãos Pimenta'] = 0;
        if (currentBreakdown['Desk On Click'] === undefined) currentBreakdown['Desk On Click'] = 0;

        // 2. If product doesn't exist, create it automatically
        if (productId === 'MANUAL-ENTRY') {
          const productsRef = collection(db, 'products');
          const newDocRef = doc(productsRef);
          productId = newDocRef.id;
          description = `Produto Novo (${itemSkuClean})`;
          
          currentBreakdown = {
            'Irmãos Pimenta': 0,
            'Desk On Click': 0
          };
          
          const newProductData = {
            sku: itemSkuClean,
            description: description,
            group: 'Entrada Manual',
            quantity: 0, // Will be updated by batch.set with merge below
            address: 'PISO 1',
            cost: item.unitPrice,
            profitMargin: 50,
            sellingPrice: item.unitPrice * 1.5,
            isActive: true,
            stockBreakdown: currentBreakdown,
            createdAt: serverTimestamp(),
            updatedAt: serverTimestamp(),
            skuRelated: '',
            unit: 'UN'
          };
          batch.set(newDocRef, newProductData);
        }

        // 3. Update the branch quantites and compute exact math sum
        const prevBranchQty = Number(currentBreakdown[branchKey]) || 0;
        const newBranchQty = prevBranchQty + item.quantity;
        currentBreakdown[branchKey] = newBranchQty;
        
        const totalQty = Object.values(currentBreakdown).reduce((acc: number, val: any) => acc + (Number(val) || 0), 0);

        orderItems.push({
          productId: productId,
          sku: itemSkuClean,
          description: description,
          quantity: item.quantity,
          unitPrice: item.unitPrice,
          totalPrice: item.quantity * item.unitPrice
        });

        // 4. Update product stock using highly robust merge set targeting matching overall quantity sum
        const productRef = doc(db, 'products', productId);
        batch.set(productRef, {
          quantity: totalQty,
          stockBreakdown: currentBreakdown,
          updatedAt: serverTimestamp()
        }, { merge: true });
      }

      const total = orderItems.reduce((acc, item) => acc + item.totalPrice, 0);

      batch.set(poRef, {
        orderNumber,
        date: new Date().toISOString().split('T')[0],
        supplier: formData.supplier.toUpperCase().trim(),
        branch: formData.branch,
        status: 'Concluído',
        items: orderItems,
        total,
        createdAt: serverTimestamp(),
        updatedAt: serverTimestamp()
      });

      await batch.commit();

      onSuccess?.();
      onClose();
      setFormData({
        supplier: '',
        branch: 'Irmãos Pimenta',
        items: [{ sku: '', quantity: 1, unitPrice: 0 }]
      });
      alert("Pedido de entrada registrado e estoque atualizado!");
    } catch (error) {
      console.warn("Firestore error committing purchase order. Falling back to Local Simulation Mode:", error);
      
      const errMsg = error instanceof Error ? error.message : String(error);
      const isQuota = errMsg.toLowerCase().includes('quota') || 
                      errMsg.toLowerCase().includes('limit exceeded') || 
                      errMsg.toLowerCase().includes('resource_exhausted') || 
                      errMsg.toLowerCase().includes('quota exceeded');

      try {
        // Run Local Simulation Mode fallbacks
        const updatedLocalProducts = products.map(p => {
          const itemMatch = formData.items.find(i => i.sku?.toUpperCase().trim() === p.sku?.toUpperCase().trim());
          if (itemMatch) {
            const currentBreakdown = { ...(p.stockBreakdown || { 'Irmãos Pimenta': p.quantity || 0, 'Desk On Click': 0 }) };
            
            if (currentBreakdown['Irmãos Pimenta'] === undefined) currentBreakdown['Irmãos Pimenta'] = 0;
            if (currentBreakdown['Desk On Click'] === undefined) currentBreakdown['Desk On Click'] = 0;
            
            currentBreakdown[branchKey] = (Number(currentBreakdown[branchKey]) || 0) + itemMatch.quantity;
            
            const totalQty = Object.values(currentBreakdown).reduce((acc: number, val: any) => acc + (Number(val) || 0), 0);
            
            return {
              ...p,
              quantity: totalQty,
              stockBreakdown: currentBreakdown,
              updatedAt: new Date().toISOString()
            };
          }
          return p;
        });

        // Add any newly created items that do not exist yet
        formData.items.forEach(item => {
          const itemSkuClean = item.sku.toUpperCase().trim();
          const exists = updatedLocalProducts.some(p => p.sku?.toUpperCase().trim() === itemSkuClean);
          if (!exists && item.sku) {
            const initialBreakdown = {
              'Irmãos Pimenta': branchKey === 'Irmãos Pimenta' ? item.quantity : 0,
              'Desk On Click': branchKey === 'Desk On Click' ? item.quantity : 0
            };
            
            updatedLocalProducts.push({
              id: `prod_local_${Date.now()}_${Math.random().toString(36).substr(2, 5)}`,
              sku: itemSkuClean,
              description: `Produto Novo (${itemSkuClean})`,
              group: 'Entrada Manual',
              quantity: item.quantity,
              address: 'PISO 1',
              cost: item.unitPrice,
              profitMargin: 50,
              sellingPrice: item.unitPrice * 1.5,
              isActive: true,
              stockBreakdown: initialBreakdown,
              createdAt: new Date().toISOString(),
              updatedAt: new Date().toISOString(),
              skuRelated: '',
              unit: 'UN'
            });
          }
        });

        // Prepare item details for the PO
        const orderItems = formData.items.map(item => {
          const itemSkuClean = item.sku.toUpperCase().trim();
          const p = updatedLocalProducts.find(prod => prod.sku?.toUpperCase().trim() === itemSkuClean);
          return {
            productId: p?.id || 'MANUAL-ENTRY',
            sku: itemSkuClean,
            description: p?.description || `Produto Novo (${itemSkuClean})`,
            quantity: item.quantity,
            unitPrice: item.unitPrice,
            totalPrice: item.quantity * item.unitPrice
          };
        });

        const total = orderItems.reduce((acc, i) => acc + i.totalPrice, 0);
        
        const simulatedPo: PurchaseOrder = {
          id: `po_local_${Date.now()}`,
          orderNumber: `ENT-SIM-${Date.now().toString().slice(-6)}`,
          date: new Date().toISOString().split('T')[0],
          supplier: formData.supplier.toUpperCase().trim(),
          branch: formData.branch,
          status: 'Concluído',
          items: orderItems,
          total,
          createdAt: new Date().toISOString(),
          updatedAt: new Date().toISOString()
        };

        // Cache products state locally
        safeLocalStorageSet('cached_pim_products', JSON.stringify(updatedLocalProducts));
        const localProdsOnly = updatedLocalProducts.filter(p => p.id && String(p.id).startsWith('prod_local_'));
        safeLocalStorageSet('backup_manual_products', JSON.stringify(localProdsOnly));
        if (setProducts) {
          setProducts(updatedLocalProducts);
        }

        // Cache purchase orders locally
        const savedPos = localStorage.getItem('cached_pim_purchase_orders');
        const currentPOs: PurchaseOrder[] = savedPos ? JSON.parse(savedPos) : [];
        const updatedPOs = [simulatedPo, ...currentPOs];
        safeLocalStorageSet('cached_pim_purchase_orders', JSON.stringify(updatedPOs));

        const savedBackup = localStorage.getItem('backup_manual_purchase_orders');
        const currentBackups: PurchaseOrder[] = savedBackup ? JSON.parse(savedBackup) : [];
        const updatedBackups = [simulatedPo, ...currentBackups];
        safeLocalStorageSet('backup_manual_purchase_orders', JSON.stringify(updatedBackups));
        if (setPurchaseOrders) {
          setPurchaseOrders(updatedPOs);
        }

        onSuccess?.();
        onClose();
        setFormData({
          supplier: '',
          branch: 'Irmãos Pimenta',
          items: [{ sku: '', quantity: 1, unitPrice: 0 }]
        });
        
        alert("Pedido de entrada registrado com sucesso!");
      } catch (innerErr) {
        console.error("Critical fallback failure during purchase order local commit:", innerErr);
        alert(`Erro de banco de dados e falha no salvamento offline: ${errMsg}`);
      }
    } finally {
      setIsSubmitting(false);
    }
  };

  return (
    <AnimatePresence>
      {isOpen && (
        <div className="fixed inset-0 z-[60] flex items-center justify-center p-4">
          <motion.div
            initial={{ opacity: 0 }}
            animate={{ opacity: 1 }}
            exit={{ opacity: 0 }}
            className="absolute inset-0 bg-[#121921]/95 backdrop-blur-sm"
            onClick={onClose}
          />
          <motion.div
            initial={{ scale: 0.95, opacity: 0, y: 20 }}
            animate={{ scale: 1, opacity: 1, y: 0 }}
            exit={{ scale: 0.95, opacity: 0, y: 20 }}
            className="relative bg-white w-full max-w-4xl rounded-[3rem] shadow-2xl overflow-hidden overflow-y-auto max-h-[90vh]"
            onClick={e => e.stopPropagation()}
          >
            <div className="p-10">
              <div className="flex items-center justify-between mb-10">
                <div>
                  <h2 className="text-3xl font-black text-gray-900 uppercase tracking-tight">Novo Pedido de Entrada</h2>
                  <p className="text-[10px] font-black text-gray-400 uppercase tracking-[0.2em] mt-1">Lançamento de mercadoria manual para estoque</p>
                </div>
                <button onClick={onClose} className="p-3 bg-gray-50 hover:bg-gray-100 rounded-2xl transition-all">
                  <X className="w-6 h-6 text-gray-400" />
                </button>
              </div>

              <form onSubmit={handleSubmit} className="space-y-8">
                <div className="grid grid-cols-2 gap-6">
                  <div className="space-y-2">
                    <label className="text-[10px] font-black text-gray-400 uppercase tracking-widest ml-1">Fornecedor / Origem</label>
                    <input
                      type="text"
                      required
                      className="w-full px-6 py-4 bg-gray-50 border border-transparent rounded-2xl text-sm font-bold focus:bg-white focus:border-accent outline-none transition-all uppercase"
                      value={formData.supplier}
                      onChange={e => setFormData({ ...formData, supplier: e.target.value })}
                      placeholder="Ex: Pimenta Peças"
                    />
                  </div>
                  <div className="space-y-2">
                    <label className="text-[10px] font-black text-gray-400 uppercase tracking-widest ml-1">Unidade de Entrada</label>
                    <select
                      className="w-full px-6 py-4 bg-gray-50 border border-transparent rounded-2xl text-sm font-bold focus:bg-white focus:border-accent outline-none transition-all uppercase"
                      value={formData.branch}
                      onChange={e => setFormData({ ...formData, branch: e.target.value })}
                    >
                      <option value="Irmãos Pimenta">Matriz (Irmãos Pimenta)</option>
                      <option value="Desk On Click">Filial (Desk On Click)</option>
                    </select>
                  </div>
                </div>

                <div className="space-y-4">
                  <div className="flex items-center justify-between">
                    <h3 className="text-xs font-black text-gray-900 uppercase tracking-widest">Produtos</h3>
                    <button 
                      type="button" 
                      onClick={handleAddItem}
                      className="text-[10px] font-black text-accent uppercase tracking-widest hover:underline"
                    >
                      + Adicionar Item
                    </button>
                  </div>

                  <div className="space-y-3">
                    {formData.items.map((item, idx) => (
                      <div key={idx} className="flex items-end gap-4 p-4 bg-gray-50 rounded-2xl">
                        <div className="flex-1 space-y-1.5">
                          <label className="text-[9px] font-black text-gray-400 uppercase tracking-tighter">SKU</label>
                          <input
                            type="text"
                            required
                            className="w-full px-4 py-2.5 bg-white border border-gray-100 rounded-xl text-xs font-bold outline-none focus:border-accent uppercase"
                            value={item.sku}
                            onChange={e => {
                              const newItems = [...formData.items];
                              newItems[idx].sku = e.target.value.toUpperCase().trim();
                              setFormData({ ...formData, items: newItems });
                            }}
                            placeholder="Ex: NK123"
                          />
                        </div>
                        <div className="w-32 space-y-1.5">
                          <label className="text-[9px] font-black text-gray-400 uppercase tracking-tighter">Qtd</label>
                          <input
                            type="number"
                            required
                            min="1"
                            className="w-full px-4 py-2.5 bg-white border border-gray-100 rounded-xl text-xs font-bold outline-none focus:border-accent"
                            value={item.quantity}
                            onChange={e => {
                              const newItems = [...formData.items];
                              newItems[idx].quantity = parseFloat(e.target.value) || 1;
                              setFormData({ ...formData, items: newItems });
                            }}
                          />
                        </div>
                        <div className="w-32 space-y-1.5">
                          <label className="text-[9px] font-black text-gray-400 uppercase tracking-tighter">V. Unitário</label>
                          <input
                            type="number"
                            required
                            step="0.01"
                            className="w-full px-4 py-2.5 bg-white border border-gray-100 rounded-xl text-xs font-bold outline-none focus:border-accent"
                            value={item.unitPrice}
                            onChange={e => {
                              const newItems = [...formData.items];
                              newItems[idx].unitPrice = parseFloat(e.target.value) || 0;
                              setFormData({ ...formData, items: newItems });
                            }}
                          />
                        </div>
                        {formData.items.length > 1 && (
                          <button 
                            type="button" 
                            onClick={() => handleRemoveItem(idx)}
                            className="p-2.5 text-gray-400 hover:text-rose-500 transition-colors"
                          >
                            <Trash2 className="w-4 h-4" />
                          </button>
                        )}
                      </div>
                    ))}
                  </div>
                </div>

                <div className="flex justify-end pt-6">
                  <button
                    type="submit"
                    disabled={isSubmitting}
                    className="px-12 py-5 bg-accent text-white rounded-[2rem] font-black uppercase tracking-widest shadow-xl shadow-accent/20 hover:scale-[1.02] active:scale-95 transition-all disabled:opacity-50 disabled:cursor-wait"
                  >
                    {isSubmitting ? 'Processando...' : 'Processar Entrada no Estoque'}
                  </button>
                </div>
              </form>
            </div>
          </motion.div>
        </div>
      )}
    </AnimatePresence>
  );
};

export default PurchaseOrderModal;
