import React, { useState, useEffect, useMemo } from 'react';
import { X, Plus, Trash2, Search, Calculator, Calendar, User, CreditCard, Tag, Building2, Package, ArrowRightLeft, TrendingDown } from 'lucide-react';
import { motion, AnimatePresence } from 'motion/react';
import { Product, Sale, SaleInput, SaleItem } from '../types';
import { cn } from '../lib/utils';
import { getProductStockForBranch } from '../utils/nfeUtils';
import { doc, onSnapshot } from 'firebase/firestore';
import { db } from '../lib/firebase';
import AdminAuthModal from './AdminAuthModal';

interface SaleModalProps {
  isOpen: boolean;
  onClose: () => void;
  onSubmit: (data: SaleInput) => void;
  products: Product[];
  getProductPrice: (p: Product) => number;
}

const PAYMENT_METHODS = [
  'Dinheiro',
  'Pix',
  'Cartão de Crédito',
  'Cartão de Débito',
  'Boleto Bancário',
  'Transferência',
  'Mercado Livre',
  'Crédito na Loja',
  'Outros'
];

const COST_CENTERS = [
  'Vendas Diretas',
  'Marketplace',
  'Oficina',
  'Geral'
];

export default function SaleModal({ isOpen, onClose, onSubmit, products, getProductPrice }: SaleModalProps) {
  const [saleOrigin, setSaleOrigin] = useState<'balcao' | 'ml'>('balcao');
  const [mlFields, setMlFields] = useState({
    mlSaleId: '',
    deliveryDate: '',
    complaintOpen: false,
    inMediation: false
  });

  const [branches, setBranches] = useState<{id: string, name: string}[]>([
    { id: 'matriz', name: 'Irmãos Pimenta' },
    { id: 'filial', name: 'Desk On Click' }
  ]);

  const [formData, setFormData] = useState<Omit<SaleInput, 'items'>>({
    date: new Date().toISOString().split('T')[0],
    customer: '',
    seller: '',
    branch: 'Irmãos Pimenta',
    paymentMethod: PAYMENT_METHODS[0],
    costCenter: COST_CENTERS[0],
    dueDate: new Date().toISOString().split('T')[0],
    subtotal: 0,
    discount: 0,
    total: 0,
    status: 'Vendido',
  });

  const [items, setItems] = useState<SaleItem[]>([]);
  const [searchTerm, setSearchTerm] = useState('');
  const [isProductPickerOpen, setIsProductPickerOpen] = useState<{ isOpen: boolean, index: number | null }>({ isOpen: false, index: null });
  const [isAdminAuthOpen, setIsAdminAuthOpen] = useState(false);
  const [stockOptionsModal, setStockOptionsModal] = useState<{
    isOpen: boolean;
    pendingSale: SaleInput;
    itemsWithIssues: Array<{
      sku: string;
      description: string;
      currentBranch: string;
      currentStock: number;
      otherBranch: string;
      otherStock: number;
      requestedQty: number;
      hasOtherStock: boolean;
    }>;
  } | null>(null);

  // Load configs from Firestore
  useEffect(() => {
    const unsub = onSnapshot(doc(db, 'configs', 'branches'), (docSnap) => {
      if (docSnap.exists()) {
        const data = docSnap.data();
        if (data.list) {
          setBranches(data.list);
          if (data.list.length > 0 && !formData.branch) {
            setFormData(prev => ({ ...prev, branch: data.list[0].name }));
          }
        }
      }
    }, (error) => {
      console.warn("SaleModal branch configurations snapshot error:", error);
    });
    return () => unsub();
  }, []);

  // Initialize with one empty item
  useEffect(() => {
    if (isOpen && items.length === 0) {
      addItem();
    }
  }, [isOpen]);

  // Update status based on ML fields if origin is ML
  useEffect(() => {
    if (saleOrigin === 'ml' && formData.status !== 'Orçamento') {
      let status: Sale['status'] = 'Em trânsito';
      if (mlFields.complaintOpen || mlFields.inMediation) {
        status = 'Em mediação';
      } else if (mlFields.deliveryDate) {
        status = 'Concluída';
      }
      setFormData(prev => ({ ...prev, status }));
    }
  }, [saleOrigin, mlFields, formData.status]);

  const addItem = () => {
    const newItem: SaleItem = {
      productId: '',
      sku: '',
      description: '',
      quantity: 1,
      unitPrice: 0,
      totalPrice: 0
    };
    setItems([...items, newItem]);
  };

  const removeItem = (index: number) => {
    const newItems = items.filter((_, i) => i !== index);
    setItems(newItems.length > 0 ? newItems : []);
    if (newItems.length === 0) addItem();
  };

  const updateItem = (index: number, field: keyof SaleItem, value: any) => {
    const newItems = [...items];
    newItems[index] = { ...newItems[index], [field]: value };
    
    if (field === 'quantity' || field === 'unitPrice') {
      newItems[index].totalPrice = (newItems[index].quantity * newItems[index].unitPrice);
    }
    
    setItems(newItems);
  };

  const handleSelectProduct = (product: Product, index: number) => {
    const newItems = [...items];
    const price = getProductPrice(product);
    newItems[index] = {
      ...newItems[index],
      productId: product.id,
      sku: product.sku,
      description: product.description,
      unitPrice: price || 0,
      totalPrice: (newItems[index].quantity * (price || 0))
    };
    setItems(newItems);
    setIsProductPickerOpen({ isOpen: false, index: null });
  };

  const totals = useMemo(() => {
    const subtotal = items.reduce((acc, item) => acc + item.totalPrice, 0);
    const total = subtotal - formData.discount;
    return { subtotal, total: total > 0 ? total : 0 };
  }, [items, formData.discount]);

  useEffect(() => {
    setFormData(prev => ({ ...prev, subtotal: totals.subtotal, total: totals.total }));
  }, [totals]);

  // Sync due date with sale date for non-credit/special payment methods
  useEffect(() => {
    const editableDueMethods = ['Cartão de Crédito', 'Mercado Livre', 'Crédito na Loja'];
    if (!editableDueMethods.includes(formData.paymentMethod)) {
      setFormData(prev => ({ ...prev, dueDate: formData.date }));
    }
  }, [formData.date, formData.paymentMethod]);

  const handleSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    if (items.some(item => !item.productId)) {
      alert('Por favor, selecione os produtos de todos os itens.');
      return;
    }

    const saleData: SaleInput = { 
      ...formData, 
      status: formData.total === 0 ? 'Cancelado' : formData.status,
      items, 
      mlSaleId: saleOrigin === 'ml' ? mlFields.mlSaleId : '',
      mlDeliveryDate: saleOrigin === 'ml' ? mlFields.deliveryDate : '',
      mlComplaintOpen: saleOrigin === 'ml' ? mlFields.complaintOpen : false,
      mlInMediation: saleOrigin === 'ml' ? mlFields.inMediation : false
    };

    if (formData.status === 'Orçamento') {
      onSubmit(saleData);
      return;
    }

    // New Stock Verification Logic
    const saleBranch = formData.branch;
    const itemsWithIssues: any[] = [];
    
    items.forEach(item => {
      let product = products.find(p => p.id === item.productId);
      if (!product && item.sku) {
        product = products.find(p => p.sku && p.sku.toUpperCase().trim() === item.sku.toUpperCase().trim());
      }
      if (!product) return;

      const currentBranchStock = getProductStockForBranch(product, saleBranch, null);
      if (currentBranchStock < item.quantity) {
        const otherBranch = branches.find(b => b.name !== saleBranch);
        const otherBranchStock = otherBranch ? getProductStockForBranch(product, otherBranch.name, null) : 0;
        
        itemsWithIssues.push({
          sku: item.sku,
          description: item.description,
          currentBranch: saleBranch,
          currentStock: currentBranchStock,
          otherBranch: otherBranch?.name || 'N/A',
          otherStock: otherBranchStock,
          requestedQty: item.quantity,
          hasOtherStock: otherBranchStock >= item.quantity
        });
      }
    });

    if (itemsWithIssues.length > 0) {
      setStockOptionsModal({
        isOpen: true,
        pendingSale: saleData,
        itemsWithIssues
      });
      return;
    }

    onSubmit(saleData);
  };

  const filteredProducts = useMemo(() => {
    return products.filter(p => {
      const searchTerms = searchTerm.toLowerCase().split(' ').filter(term => term.length > 0);
      return searchTerms.every(term => {
        const inSku = p.sku.toLowerCase().includes(term);
        const inDesc = p.description.toLowerCase().includes(term);
        const inAddr = p.address?.toLowerCase().includes(term);
        const inRelated = p.skuRelated?.toLowerCase().includes(term);
        const inCompatibility = p.compatibility?.some(c => 
          c.manufacturer.toLowerCase().includes(term) ||
          c.model.toLowerCase().includes(term) ||
          c.startYear.toLowerCase().includes(term) ||
          c.endYear.toLowerCase().includes(term)
        );
        return inSku || inDesc || inAddr || inRelated || inCompatibility;
      });
    });
  }, [products, searchTerm]);

  if (!isOpen) return null;

  return (
    <AnimatePresence>
      <div className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-black/60 backdrop-blur-sm overflow-y-auto font-sans">
        <motion.div
          initial={{ opacity: 0, y: 20 }}
          animate={{ opacity: 1, y: 0 }}
          exit={{ opacity: 0, y: 20 }}
          className="bg-white rounded-2xl shadow-2xl w-full max-w-5xl overflow-hidden border border-gray-200 my-4 relative flex flex-col max-h-[90vh]"
        >
          {/* Header */}
          <div className="px-6 py-4 border-b border-gray-100 flex items-center justify-between bg-gray-50/80 sticky top-0 z-10">
            <div className="flex items-center gap-3">
              <div className="w-10 h-10 bg-accent/10 rounded-xl flex items-center justify-center">
                <Calculator className="w-6 h-6 text-accent" />
              </div>
              <div>
                <h3 className="text-lg font-black text-[#2C3E50] tracking-tight uppercase">
                  {formData.status === 'Orçamento' ? 'Novo Orçamento' : 'Registrar Nova Venda'}
                </h3>
                <p className="text-[10px] font-bold text-gray-400 uppercase tracking-widest">Preencha os dados da transação</p>
              </div>
            </div>
            <button onClick={onClose} className="p-2 hover:bg-gray-200 rounded-xl transition-all text-gray-500">
              <X className="w-6 h-6" />
            </button>
          </div>

          <form onSubmit={handleSubmit} className="overflow-y-auto custom-scrollbar flex-1">
            <div className="p-8 space-y-8">
              {/* Seção Origem da Venda */}
              <div className="space-y-4">
                <label className="text-[10px] font-black text-gray-400 uppercase tracking-widest flex items-center gap-2">
                  Origem da Venda
                </label>
                <div className="flex gap-4 p-1 bg-gray-100 rounded-2xl w-fit">
                  <button
                    type="button"
                    onClick={() => {
                      setSaleOrigin('balcao');
                      setFormData(prev => ({ ...prev, paymentMethod: PAYMENT_METHODS[0], costCenter: COST_CENTERS[0] }));
                    }}
                    className={cn(
                      "px-8 py-2.5 rounded-xl text-[10px] font-black uppercase tracking-widest transition-all",
                      saleOrigin === 'balcao' ? "bg-white text-accent shadow-sm" : "text-gray-400 hover:text-gray-600"
                    )}
                  >
                    Balcão
                  </button>
                  <button
                    type="button"
                    onClick={() => {
                      setSaleOrigin('ml');
                      setFormData(prev => ({ ...prev, paymentMethod: 'Mercado Livre', costCenter: 'Marketplace' }));
                    }}
                    className={cn(
                      "px-8 py-2.5 rounded-xl text-[10px] font-black uppercase tracking-widest transition-all",
                      saleOrigin === 'ml' ? "bg-white text-yellow-600 shadow-sm" : "text-gray-400 hover:text-gray-600"
                    )}
                  >
                    Mercado Livre
                  </button>
                </div>
              </div>

              {/* Seção Tipo de Documento */}
              <div className="flex gap-4 p-1 bg-gray-100 rounded-2xl w-fit">
                <button
                  type="button"
                  onClick={() => setFormData({ ...formData, status: 'Vendido' })}
                  className={cn(
                    "px-8 py-2.5 rounded-xl text-[10px] font-black uppercase tracking-widest transition-all",
                    formData.status === 'Vendido' ? "bg-white text-accent shadow-sm" : "text-gray-400 hover:text-gray-600"
                  )}
                >
                  Venda
                </button>
                <button
                  type="button"
                  onClick={() => setFormData({ ...formData, status: 'Orçamento' })}
                  className={cn(
                    "px-8 py-2.5 rounded-xl text-[10px] font-black uppercase tracking-widest transition-all",
                    formData.status === 'Orçamento' ? "bg-white text-amber-600 shadow-sm" : "text-gray-400 hover:text-gray-600"
                  )}
                >
                  Orçamento
                </button>
              </div>

              {/* Seção Mercado Livre (Condicional) */}
              {saleOrigin === 'ml' && (
                <div className="p-6 bg-yellow-50 rounded-2xl border border-yellow-100 space-y-6">
                  <div className="flex items-center gap-2">
                    <Tag className="w-4 h-4 text-yellow-600" />
                    <h4 className="text-[10px] font-black text-yellow-700 uppercase tracking-widest">Informações Mercado Livre</h4>
                  </div>
                  
                  <div className="grid grid-cols-1 md:grid-cols-4 gap-6">
                    <div className="space-y-1.5 md:col-span-1">
                      <label className="text-[10px] font-black text-yellow-600 uppercase tracking-widest">ML Sale ID</label>
                      <input
                        type="text"
                        value={mlFields.mlSaleId}
                        onChange={(e) => setMlFields({ ...mlFields, mlSaleId: e.target.value })}
                        className="w-full px-4 py-2.5 bg-white border border-yellow-200 rounded-lg focus:border-yellow-500 outline-none transition-all text-sm font-bold"
                        placeholder="Ex: 2000012841625141"
                      />
                    </div>
                    <div className="space-y-1.5 md:col-span-1">
                      <label className="text-[10px] font-black text-yellow-600 uppercase tracking-widest">Data de Entrega</label>
                      <input
                        type="date"
                        value={mlFields.deliveryDate}
                        onChange={(e) => setMlFields({ ...mlFields, deliveryDate: e.target.value })}
                        className="w-full px-4 py-2.5 bg-white border border-yellow-200 rounded-lg focus:border-yellow-500 outline-none transition-all text-sm font-bold"
                      />
                    </div>
                    <div className="md:col-span-2 flex items-center gap-6 pt-4">
                      <label className="flex items-center gap-3 cursor-pointer group">
                        <input
                          type="checkbox"
                          checked={mlFields.complaintOpen}
                          onChange={(e) => setMlFields({ ...mlFields, complaintOpen: e.target.checked })}
                          className="w-5 h-5 rounded border-yellow-200 text-yellow-500 focus:ring-yellow-500"
                        />
                        <span className="text-[10px] font-black text-yellow-700 uppercase tracking-widest group-hover:text-yellow-600">Reclamação Aberta</span>
                      </label>
                      <label className="flex items-center gap-3 cursor-pointer group">
                        <input
                          type="checkbox"
                          checked={mlFields.inMediation}
                          onChange={(e) => setMlFields({ ...mlFields, inMediation: e.target.checked })}
                          className="w-5 h-5 rounded border-yellow-200 text-yellow-500 focus:ring-yellow-500"
                        />
                        <span className="text-[10px] font-black text-yellow-700 uppercase tracking-widest group-hover:text-yellow-600">Em Mediação</span>
                      </label>
                    </div>
                  </div>
                </div>
              )}

              {/* Seção Dados Gerais */}
              <div className="grid grid-cols-1 md:grid-cols-4 gap-6">
                <div className="space-y-1.5 md:col-span-1">
                  <label className="text-[10px] font-black text-gray-400 uppercase tracking-widest flex items-center gap-2">
                    <Calendar className="w-3 h-3" /> Data da Venda
                  </label>
                  <input
                    required
                    type="date"
                    value={formData.date}
                    onChange={(e) => setFormData({ ...formData, date: e.target.value })}
                    className="w-full px-4 py-2.5 bg-gray-50 border border-gray-200 rounded-lg focus:border-accent outline-none transition-all text-sm font-bold"
                  />
                </div>
                <div className="space-y-1.5 md:col-span-1">
                  <label className="text-[10px] font-black text-gray-400 uppercase tracking-widest flex items-center gap-2">
                    <User className="w-3 h-3" /> Cliente
                  </label>
                  <input
                    required
                    type="text"
                    value={formData.customer}
                    onChange={(e) => setFormData({ ...formData, customer: e.target.value.toUpperCase() })}
                    className="w-full px-4 py-2.5 bg-gray-50 border border-gray-200 rounded-lg focus:border-accent outline-none transition-all text-sm font-bold"
                    placeholder="NOME DO CLIENTE"
                  />
                </div>
                <div className="space-y-1.5 md:col-span-1">
                  <label className="text-[10px] font-black text-gray-400 uppercase tracking-widest flex items-center gap-2">
                    <Building2 className="w-3 h-3" /> Filial / Unidade
                  </label>
                  <select
                    required
                    value={formData.branch}
                    onChange={(e) => setFormData({ ...formData, branch: e.target.value })}
                    className="w-full px-4 py-2.5 bg-gray-50 border border-gray-200 rounded-lg focus:border-accent outline-none text-xs font-bold uppercase transition-all"
                  >
                    {branches.map(b => <option key={b.id} value={b.name}>{b.name}</option>)}
                  </select>
                </div>
                <div className="space-y-1.5 md:col-span-1">
                  <label className="text-[10px] font-black text-gray-400 uppercase tracking-widest flex items-center gap-2">
                    Vendedor
                  </label>
                  <input
                    required
                    type="text"
                    value={formData.seller}
                    onChange={(e) => setFormData({ ...formData, seller: e.target.value.toUpperCase() })}
                    className="w-full px-4 py-2.5 bg-gray-50 border border-gray-200 rounded-lg focus:border-accent outline-none transition-all text-sm font-bold"
                    placeholder="NOME DO VENDEDOR"
                  />
                </div>
              </div>

              {/* Seção Itens da Venda */}
              <div className="space-y-4">
                <div className="flex items-center justify-between">
                  <div className="flex items-center gap-2">
                    <div className="w-1 h-4 bg-accent rounded-full" />
                    <h4 className="text-[10px] font-black text-[#2C3E50] uppercase tracking-widest">Produtos / Itens</h4>
                  </div>
                  <button
                    type="button"
                    onClick={addItem}
                    className="flex items-center gap-2 px-3 py-1.5 bg-accent/10 text-accent rounded-lg hover:bg-accent hover:text-white transition-all text-[10px] font-black uppercase tracking-widest"
                  >
                    <Plus className="w-3.5 h-3.5" /> Adicionar Mais Produtos
                  </button>
                </div>

                <div className="overflow-x-auto border border-gray-100 rounded-xl shadow-sm">
                  <table className="w-full text-left border-collapse min-w-[800px]">
                    <thead className="bg-gray-50 text-[10px] font-black text-gray-400 uppercase tracking-widest border-b border-gray-100">
                      <tr>
                        <th className="px-4 py-3 w-32 text-center">Produto</th>
                        <th className="px-4 py-3 w-20 text-center">Estoque</th>
                        <th className="px-4 py-3 w-20 text-center">Qtd</th>
                        <th className="px-4 py-3 w-28 text-center">Valor Un.</th>
                        <th className="px-4 py-3 w-32 text-right">Total</th>
                        <th className="px-4 py-3 w-12"></th>
                      </tr>
                    </thead>
                    <tbody className="divide-y divide-gray-50 bg-white">
                      {items.map((item, idx) => {
                        const selectedProd = products.find(p => p.id === item.productId);
                        return (
                          <tr key={idx} className="hover:bg-gray-50/50 transition-colors">
                            <td className="px-4 py-3 w-32">
                              <button
                                type="button"
                                onClick={() => setIsProductPickerOpen({ isOpen: true, index: idx })}
                                className={cn(
                                  "w-full text-left px-2 py-1.5 border rounded-lg transition-all text-[10px] font-bold flex items-center justify-between gap-1 overflow-hidden",
                                  item.productId ? "border-green-100 bg-green-50/30 text-gray-700" : "border-gray-200 bg-white text-gray-400"
                                )}
                              >
                                <span className="truncate">
                                  {item.productId ? `${item.sku} - ${item.description}` : "Selecionar..."}
                                </span>
                                <Search className="w-3.5 h-3.5 shrink-0" />
                              </button>
                            </td>
                            <td className="px-4 py-3">
                              <div className="text-[10px] font-black text-gray-500 bg-gray-100 px-2 py-1.5 rounded-lg text-center">
                                {selectedProd ? selectedProd.quantity : '---'}
                              </div>
                            </td>
                            <td className="px-4 py-3">
                              <input
                                type="number"
                                min="1"
                                value={item.quantity}
                                onChange={(e) => updateItem(idx, 'quantity', parseInt(e.target.value) || 0)}
                                className="w-full px-2 py-1.5 border border-gray-200 rounded-lg outline-none focus:border-accent text-xs font-bold text-center"
                              />
                            </td>
                            <td className="px-4 py-3">
                              <input
                                type="number"
                                step="0.01"
                                value={item.unitPrice || 0}
                                onChange={(e) => updateItem(idx, 'unitPrice', parseFloat(e.target.value) || 0)}
                                className="w-full px-2 py-1.5 border border-gray-200 rounded-lg outline-none focus:border-accent text-xs font-bold text-center text-gray-900"
                              />
                            </td>
                            <td className="px-4 py-3 text-right">
                              <div className="text-xs font-black text-gray-900">
                                R$ {(item.totalPrice || 0).toLocaleString('pt-BR', { minimumFractionDigits: 2 })}
                              </div>
                            </td>
                            <td className="px-4 py-3 text-center">
                              <button
                                type="button"
                                onClick={() => removeItem(idx)}
                                className="p-1.5 text-gray-300 hover:text-red-500 hover:bg-red-50 rounded-lg transition-all"
                              >
                                <Trash2 className="w-3.5 h-3.5" />
                              </button>
                            </td>
                          </tr>
                        );
                      })}
                    </tbody>
                  </table>
                </div>
              </div>

              {/* Seção Pagamento e Vencimento */}
              <div className="grid grid-cols-1 md:grid-cols-3 gap-8 pt-8 border-t border-gray-100">
                <div className="space-y-6">
                  <div className="space-y-1.5">
                    <label className="text-[10px] font-black text-gray-400 uppercase tracking-widest flex items-center gap-2">
                      <CreditCard className="w-3 h-3" /> Método de Pagamento
                    </label>
                    <select
                      value={formData.paymentMethod}
                      onChange={(e) => setFormData({ ...formData, paymentMethod: e.target.value })}
                      className="w-full px-4 py-2.5 bg-gray-50 border border-gray-200 rounded-lg focus:border-accent outline-none text-xs font-bold uppercase transition-all"
                    >
                      {PAYMENT_METHODS.map(m => <option key={m} value={m}>{m}</option>)}
                    </select>
                  </div>
                  <div className="space-y-1.5">
                    <label className="text-[10px] font-black text-gray-400 uppercase tracking-widest flex items-center gap-2">
                       Centro de Custo
                    </label>
                    <select
                      value={formData.costCenter}
                      onChange={(e) => setFormData({ ...formData, costCenter: e.target.value })}
                      className="w-full px-4 py-2.5 bg-gray-50 border border-gray-200 rounded-lg focus:border-accent outline-none text-xs font-bold uppercase transition-all"
                    >
                      {COST_CENTERS.map(c => <option key={c} value={c}>{c}</option>)}
                    </select>
                  </div>
                </div>

                <div className="space-y-6">
                  <div className="space-y-1.5">
                    <label className="text-[10px] font-black text-gray-400 uppercase tracking-widest flex items-center gap-2">
                      Data de Vencimento
                    </label>
                    <input
                      type="date"
                      value={formData.dueDate}
                      onChange={(e) => setFormData({ ...formData, dueDate: e.target.value })}
                      disabled={!['Cartão de Crédito', 'Mercado Livre', 'Crédito na Loja'].includes(formData.paymentMethod)}
                      className={cn(
                        "w-full px-4 py-2.5 border rounded-lg focus:border-accent outline-none transition-all text-sm font-bold",
                        !['Cartão de Crédito', 'Mercado Livre', 'Crédito na Loja'].includes(formData.paymentMethod) 
                          ? "bg-gray-100 text-gray-400 cursor-not-allowed border-gray-100" 
                          : "bg-gray-50 border-gray-200"
                      )}
                    />
                  </div>
                  <div className="space-y-1.5">
                    <label className="text-[10px] font-black text-gray-400 uppercase tracking-widest">
                      Desconto Total (R$)
                    </label>
                    <input
                      type="number"
                      step="0.01"
                      min="0"
                      value={formData.discount}
                      onChange={(e) => setFormData({ ...formData, discount: parseFloat(e.target.value) || 0 })}
                      className="w-full px-4 py-2.5 bg-gray-50 border border-gray-200 rounded-lg focus:border-accent outline-none transition-all text-sm font-bold"
                    />
                  </div>
                </div>

                <div className="bg-[#f8f9fa] p-8 rounded-2xl border border-gray-100 flex flex-col justify-center space-y-4 shadow-inner">
                  <div className="flex justify-between items-center text-gray-400">
                    <span className="text-[10px] font-black uppercase tracking-widest">Subtotal</span>
                    <span className="text-sm font-bold">R$ {formData.subtotal.toLocaleString('pt-BR', { minimumFractionDigits: 2 })}</span>
                  </div>
                  <div className="flex justify-between items-center text-red-400">
                    <span className="text-[10px] font-black uppercase tracking-widest">Desconto</span>
                    <span className="text-sm font-bold">- R$ {formData.discount.toLocaleString('pt-BR', { minimumFractionDigits: 2 })}</span>
                  </div>
                  <div className="pt-4 border-t border-gray-200 flex justify-between items-center text-accent">
                    <span className="text-xs font-black uppercase tracking-widest">Valor Total</span>
                    <span className="text-2xl font-black">R$ {formData.total.toLocaleString('pt-BR', { minimumFractionDigits: 2 })}</span>
                  </div>
                </div>
              </div>
            </div>
          </form>

          {/* Footer */}
          <div className="px-8 py-6 border-t border-gray-100 flex gap-4 bg-gray-50/50">
            <button
              type="button"
              onClick={onClose}
              className="flex-1 px-4 py-4 bg-white border border-gray-200 text-gray-500 rounded-xl text-[12px] font-black uppercase tracking-widest hover:bg-gray-50 transition-all shadow-sm"
            >
              Cancelar Operação
            </button>
            <button
              type="button"
              onClick={handleSubmit}
              className={cn(
                "flex-[2] px-4 py-4 text-white rounded-xl text-[12px] font-black uppercase tracking-widest transition-all shadow-lg flex items-center justify-center gap-3 active:scale-[0.98]",
                formData.status === 'Orçamento' ? "bg-amber-500 hover:bg-amber-600 shadow-amber-500/20" : "bg-accent hover:bg-blue-700 shadow-accent/20"
              )}
            >
              {formData.status === 'Orçamento' ? 'Salvar Orçamento' : 'Finalizar e Emitir Venda'}
            </button>
          </div>
          <AnimatePresence>
            {isProductPickerOpen.isOpen && (
              <motion.div
                initial={{ opacity: 0, scale: 0.95 }}
                animate={{ opacity: 1, scale: 1 }}
                exit={{ opacity: 0, scale: 0.95 }}
                className="absolute inset-8 bg-white border border-gray-200 rounded-2xl shadow-2xl z-[70] flex flex-col overflow-hidden"
              >
                <div className="px-6 py-4 border-b border-gray-100 flex items-center justify-between bg-gray-50/50">
                  <h4 className="text-xs font-black text-[#2C3E50] uppercase tracking-widest">Selecionar Produto</h4>
                  <button 
                    type="button" 
                    onClick={() => setIsProductPickerOpen({ isOpen: false, index: null })}
                    className="p-2 hover:bg-gray-200 rounded-xl transition-all text-gray-400"
                  >
                    <X className="w-5 h-5" />
                  </button>
                </div>
                
                <div className="p-6 bg-white border-b border-gray-50 space-y-4">
                  <div className="relative">
                    <Search className="absolute left-4 top-1/2 -translate-y-1/2 w-4 h-4 text-gray-400" />
                    <input 
                      autoFocus
                      type="text"
                      placeholder="Buscar por SKU ou Descrição..."
                      value={searchTerm}
                      onChange={(e) => setSearchTerm(e.target.value)}
                      className="w-full pl-12 pr-4 py-3.5 bg-gray-50 border border-gray-200 rounded-xl text-sm font-bold outline-none focus:border-accent transition-all"
                    />
                  </div>
                  <div className="bg-amber-50 border border-amber-100 p-3 rounded-lg flex items-center gap-2">
                    <Tag className="w-4 h-4 text-amber-500" />
                    <span className="text-[10px] font-black text-amber-700 uppercase tracking-widest">Dica: Use SKUs parciais para buscas rápidas.</span>
                  </div>
                </div>

                <div className="flex-1 overflow-y-auto p-6 grid grid-cols-1 md:grid-cols-2 gap-4 custom-scrollbar">
                  {filteredProducts.length === 0 ? (
                    <div className="col-span-full h-full flex flex-col items-center justify-center text-gray-300 gap-4">
                      <Search className="w-16 h-16 opacity-10" />
                      <span className="font-black uppercase tracking-widest text-xs">Produto não encontrado</span>
                    </div>
                  ) : (
                    filteredProducts.map((p) => (
                      <button
                        key={p.id}
                        type="button"
                        onClick={() => handleSelectProduct(p, isProductPickerOpen.index!)}
                        className="group flex items-start gap-4 p-4 bg-gray-50 border border-gray-100 rounded-xl hover:border-accent hover:bg-white transition-all text-left"
                      >
                        <div className="w-16 h-16 bg-white rounded-lg border border-gray-100 overflow-hidden shrink-0 flex items-center justify-center">
                          {p.imageUrl ? (
                            <img src={p.imageUrl} alt={p.sku} className="w-full h-full object-cover group-hover:scale-110 transition-all" referrerPolicy="no-referrer" />
                          ) : (
                            <Search className="w-6 h-6 text-gray-200" />
                          )}
                        </div>
                        <div className="flex-1 min-w-0">
                          <p className="text-xs font-black text-accent uppercase tracking-widest mb-0.5">{p.sku}</p>
                          <p className="text-sm font-bold text-gray-700 truncate mb-1">{p.description}</p>
                          <div className="flex gap-4">
                            <span className="text-[10px] font-black text-gray-400 uppercase tracking-widest">Estoque: <span className="text-gray-600">{p.quantity}</span></span>
                            <span className="text-[10px] font-black text-gray-400 uppercase tracking-widest">Preço: <span className="text-green-600">R$ {getProductPrice(p).toLocaleString('pt-BR', { minimumFractionDigits: 2 })}</span></span>
                          </div>
                        </div>
                      </button>
                    ))
                  )}
                </div>
              </motion.div>
            )}
          </AnimatePresence>

          {/* Stock Options Modal */}
          <AnimatePresence>
            {stockOptionsModal?.isOpen && (
              <div className="fixed inset-0 z-[100] flex items-center justify-center p-4 bg-black/60 backdrop-blur-sm shadow-2xl">
                <motion.div
                  initial={{ opacity: 0, scale: 0.9 }}
                  animate={{ opacity: 1, scale: 1 }}
                  exit={{ opacity: 0, scale: 0.9 }}
                  className="bg-white rounded-2xl p-8 max-w-xl w-full shadow-2xl border border-rose-100"
                >
                  <div className="flex items-center gap-4 mb-6">
                    <div className="w-12 h-12 bg-rose-50 rounded-2xl flex items-center justify-center">
                      <Package className="w-6 h-6 text-rose-600" />
                    </div>
                    <div>
                      <h4 className="text-lg font-black text-gray-900 tracking-tight uppercase">Estoque Insuficiente</h4>
                      <p className="text-[10px] font-black text-rose-600 uppercase tracking-widest">Selecione como deseja proceder</p>
                    </div>
                  </div>

                  <div className="space-y-4 mb-8 max-h-[40vh] overflow-y-auto pr-2 custom-scrollbar">
                    {stockOptionsModal.itemsWithIssues.map((w, i) => (
                      <div key={i} className="p-4 bg-gray-50 rounded-xl border border-gray-100">
                        <div className="flex justify-between items-start mb-2">
                          <div>
                            <p className="text-[10px] font-black text-accent uppercase tracking-widest leading-none mb-1">{w.sku}</p>
                            <p className="text-sm font-bold text-gray-700">{w.description}</p>
                          </div>
                          <span className="px-2 py-1 bg-white border border-rose-100 rounded text-[9px] font-black text-rose-500 uppercase">
                            Faltam: {w.requestedQty - w.currentStock} un
                          </span>
                        </div>
                        
                        <div className="grid grid-cols-2 gap-3 mt-4">
                          <div className="bg-white p-2.5 rounded-lg border border-gray-100">
                            <p className="text-[8px] font-black text-gray-400 uppercase tracking-widest mb-1">{w.currentBranch}</p>
                            <p className="text-xs font-black text-rose-500">{w.currentStock} UN DISPONÍVEL</p>
                          </div>
                          <div className={cn(
                            "p-2.5 rounded-lg border",
                            w.hasOtherStock ? "bg-emerald-50/30 border-emerald-100" : "bg-white border-gray-100 opacity-60"
                          )}>
                            <p className="text-[8px] font-black text-gray-400 uppercase tracking-widest mb-1">{w.otherBranch}</p>
                            <p className={cn(
                              "text-xs font-black",
                              w.hasOtherStock ? "text-emerald-600" : "text-gray-400"
                            )}>{w.otherStock} UN DISPONÍVEL</p>
                          </div>
                        </div>
                      </div>
                    ))}
                  </div>

                  <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
                    <button
                      type="button"
                      disabled={!stockOptionsModal.itemsWithIssues.every(item => item.hasOtherStock)}
                      onClick={() => {
                        const updatedItems = stockOptionsModal.pendingSale.items.map(item => {
                          const issue = stockOptionsModal.itemsWithIssues.find(i => i.sku === item.sku);
                          if (issue && issue.hasOtherStock) {
                            return { ...item, sourceBranch: issue.otherBranch };
                          }
                          return item;
                        });
                        onSubmit({ ...stockOptionsModal.pendingSale, items: updatedItems });
                        setStockOptionsModal(null);
                      }}
                      className={cn(
                        "flex flex-col items-center justify-center gap-2 p-6 rounded-2xl border-2 transition-all group font-sans relative",
                        stockOptionsModal.itemsWithIssues.every(item => item.hasOtherStock)
                          ? "border-emerald-500 bg-emerald-50 hover:bg-emerald-100"
                          : "border-gray-100 bg-gray-50 opacity-40 cursor-not-allowed"
                      )}
                    >
                      <div className="w-10 h-10 bg-white rounded-xl flex items-center justify-center shadow-sm text-emerald-600 group-hover:scale-110 transition-transform">
                        <ArrowRightLeft className="w-5 h-5" />
                      </div>
                      <div className="text-center">
                        <p className="text-[12px] font-black text-emerald-700 uppercase tracking-widest leading-none mb-1">Confirmar Transferência</p>
                        <p className="text-[9px] font-bold text-emerald-600/70 uppercase tracking-widest">Usar estoque da outra empresa</p>
                      </div>
                      {!stockOptionsModal.itemsWithIssues.every(item => item.hasOtherStock) && (
                        <div className="absolute inset-0 flex items-center justify-center bg-gray-50/80 rounded-2xl">
                           <span className="text-[8px] font-black text-gray-400 uppercase tracking-widest bg-white border px-2 py-1 rounded shadow-sm">Indisponível em outras filiais</span>
                        </div>
                      )}
                    </button>

                    <button
                      type="button"
                      onClick={() => setIsAdminAuthOpen(true)}
                      className="flex flex-col items-center justify-center gap-2 p-6 bg-rose-50 border-2 border-rose-500 rounded-2xl hover:bg-rose-100 transition-all group font-sans"
                    >
                      <div className="w-10 h-10 bg-white rounded-xl flex items-center justify-center shadow-sm text-rose-600 group-hover:scale-110 transition-transform">
                        <TrendingDown className="w-5 h-5" />
                      </div>
                      <div className="text-center">
                        <p className="text-[12px] font-black text-rose-700 uppercase tracking-widest leading-none mb-1">Estoque Negativo</p>
                        <p className="text-[9px] font-bold text-rose-600/70 uppercase tracking-widest">Requer Senha Administrador</p>
                      </div>
                    </button>
                  </div>

                  <button
                    type="button"
                    onClick={() => setStockOptionsModal(null)}
                    className="w-full mt-6 py-4 bg-white border border-gray-200 text-gray-500 rounded-xl text-[10px] font-black uppercase tracking-widest hover:bg-gray-50 transition-all font-sans"
                  >
                    Voltar e Corrigir
                  </button>
                </motion.div>
              </div>
            )}
          </AnimatePresence>

          {/* Admin Auth Modal for Negative Stock */}
          <AdminAuthModal 
            isOpen={isAdminAuthOpen}
            onClose={() => setIsAdminAuthOpen(false)}
            onAuthorized={() => {
              if (stockOptionsModal) {
                onSubmit(stockOptionsModal.pendingSale);
                setStockOptionsModal(null);
              }
              setIsAdminAuthOpen(false);
            }}
            title="Liberação de Estoque Negativo"
            message="Atenção: Você está autorizando uma venda com estoque insuficiente. Isso deixará o saldo negativo na filial selecionada."
          />
        </motion.div>
      </div>
    </AnimatePresence>
  );
}
