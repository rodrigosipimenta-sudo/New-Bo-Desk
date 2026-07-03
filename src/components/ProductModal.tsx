import React, { useState, useEffect } from 'react';
import { X, Filter, Image as ImageIcon, Search, Plus, Trash2, Barcode, AlertCircle } from 'lucide-react';
import { motion, AnimatePresence } from 'motion/react';
import { Product, ProductInput, ProductPhoto } from '../types';
import { cn } from '../lib/utils';
import { doc, onSnapshot } from 'firebase/firestore';
import { db } from '../lib/firebase';

interface ProductModalProps {
  isOpen: boolean;
  onClose: () => void;
  onSubmit: (data: ProductInput) => void;
  initialData?: Product | null;
  title: string;
  availablePhotos: ProductPhoto[];
  existingProducts: Product[];
  accumulatedSales?: number;
  categories?: string[];
  onAddCategory?: (newCat: string) => Promise<void> | void;
  onRemoveCategory?: (catToRemove: string) => Promise<void> | void;
}

const CATEGORIES = [
  'Motor',
  'Suspensão',
  'Freios',
  'Elétrica',
  'Transmissão',
  'Carroceria',
  'Interior',
  'Outros'
];

export default function ProductModal({ 
  isOpen, 
  onClose, 
  onSubmit, 
  initialData, 
  title, 
  availablePhotos, 
  existingProducts, 
  accumulatedSales = 0,
  categories,
  onAddCategory,
  onRemoveCategory
}: ProductModalProps) {
  const modalCategories = categories && categories.length > 0 ? categories : CATEGORIES;
  const [isCategoryManagerOpen, setIsCategoryManagerOpen] = useState(false);
  const [newCategoryInput, setNewCategoryInput] = useState('');

  const [formData, setFormData] = useState<ProductInput>({
    sku: '',
    skuRelated: '',
    ean: '',
    description: '',
    group: modalCategories[0],
    quantity: 0,
    address: '',
    cost: 0,
    profitMargin: 0,
    sellingPrice: 0,
    unit: 'UN',
    isActive: true,
    imageUrl: '',
    brand: '',
    manufacturer: '',
    vehicle: '',
    yearStart: '',
    yearEnd: '',
    measures: '',
    weight: '',
    warranty: '',
    originalCode: '',
    imageName: '',
    stockBreakdown: {
      'Irmãos Pimenta': 0,
      'Desk On Click': 0
    }
  });

  const [branches, setBranches] = useState<{id: string, name: string}[]>([
    { id: 'matriz', name: 'Irmãos Pimenta' },
    { id: 'filial', name: 'Desk On Click' }
  ]);

  const [isPhotoPickerOpen, setIsPhotoPickerOpen] = useState(false);
  const [photoSearch, setPhotoSearch] = useState('');

  useEffect(() => {
    const unsub = onSnapshot(doc(db, 'configs', 'branches'), (docSnap) => {
      if (docSnap.exists()) {
        const data = docSnap.data();
        if (data.list) {
          setBranches(data.list);
          // Initialize stockBreakdown with any new branches if they don't exist in formData
          setFormData(prev => {
            const newBreakdown = { ...prev.stockBreakdown };
            data.list.forEach((b: any) => {
              if (newBreakdown[b.name] === undefined) {
                newBreakdown[b.name] = 0;
              }
            });
            return { ...prev, stockBreakdown: newBreakdown };
          });
        }
      }
    }, (error) => {
      console.warn("ProductModal branches config snapshot error (likely quota limit):", error);
    });
    return () => unsub();
  }, []);

  useEffect(() => {
    const defaultGroup = modalCategories && modalCategories.length > 0 ? modalCategories[0] : 'Motor';
    if (initialData) {
      setFormData({
        sku: initialData.sku || '',
        skuRelated: initialData.skuRelated || '',
        ean: initialData.ean || '',
        description: initialData.description || '',
        group: initialData.group || defaultGroup,
        quantity: initialData.quantity || 0,
        address: initialData.address || '',
        cost: initialData.cost || 0,
        profitMargin: initialData.profitMargin || 0,
        sellingPrice: initialData.sellingPrice || 0,
        unit: initialData.unit || 'UN',
        isActive: initialData.isActive !== undefined ? initialData.isActive : true,
        imageUrl: initialData.imageUrl || '',
        brand: initialData.brand || '',
        manufacturer: initialData.manufacturer || '',
        vehicle: initialData.vehicle || '',
        yearStart: initialData.yearStart || '',
        yearEnd: initialData.yearEnd || '',
        measures: initialData.measures || '',
        weight: initialData.weight || '',
        warranty: initialData.warranty || '',
        originalCode: initialData.originalCode || '',
        imageName: initialData.imageName || '',
        stockBreakdown: initialData.stockBreakdown || {
          'Irmãos Pimenta': 0,
          'Desk On Click': 0
        },
      });
    } else {
      setFormData({
        sku: '',
        skuRelated: '',
        ean: '',
        description: '',
        group: defaultGroup,
        quantity: 0,
        address: '',
        cost: 0,
        profitMargin: 0,
        sellingPrice: 0,
        unit: 'UN',
        isActive: true,
        imageUrl: '',
        brand: '',
        manufacturer: '',
        vehicle: '',
        yearStart: '',
        yearEnd: '',
        measures: '',
        weight: '',
        warranty: '',
        originalCode: '',
        imageName: '',
        stockBreakdown: {
          'Irmãos Pimenta': 0,
          'Desk On Click': 0
        },
      });
    }
  }, [initialData, isOpen, modalCategories]);

  // Sync total quantity with stock breakdown
  useEffect(() => {
    const total = Object.values(formData.stockBreakdown || {}).reduce((acc: number, val: any) => acc + (Number(val) || 0), 0);
    if (total !== formData.quantity) {
      setFormData(prev => ({ ...prev, quantity: total }));
    }
  }, [formData.stockBreakdown]);

  // Handle price calculation
  const updateFromMargin = (cost: number, margin: number) => {
    const price = Math.round(cost * (1 + margin / 100)); // Round price for clean values
    setFormData(prev => ({ 
      ...prev, 
      cost, 
      profitMargin: margin, 
      sellingPrice: price 
    }));
  };

  const updateFromPrice = (cost: number, price: number) => {
    const roundedPrice = Math.round(price); // Ensure manually typed price also follows the rule
    const margin = cost > 0 ? ((roundedPrice - cost) / cost) * 100 : 0;
    setFormData(prev => ({ 
      ...prev, 
      cost, 
      profitMargin: Number(margin.toFixed(2)), 
      sellingPrice: roundedPrice 
    }));
  };

  const handleAddCategory = async () => {
    const trimmed = newCategoryInput.trim();
    if (!trimmed) return;
    const capitalized = trimmed.split(' ').map(word => {
      if (word.length === 0) return '';
      return word.charAt(0).toUpperCase() + word.slice(1).toLowerCase();
    }).join(' ');

    if (modalCategories.includes(capitalized)) {
      alert('Grupo/Categoria já cadastrado.');
      return;
    }
    if (onAddCategory) {
      await onAddCategory(capitalized);
      setNewCategoryInput('');
    }
  };

  const handleRemoveCategory = async (catToRemove: string) => {
    const updated = modalCategories.filter(c => c !== catToRemove);
    if (onRemoveCategory) {
      await onRemoveCategory(catToRemove);
      if (formData.group === catToRemove) {
        setFormData(prev => ({ 
          ...prev, 
          group: updated[0] || '' 
        }));
      }
    }
  };

  const isDuplicateSku = formData.sku && existingProducts ? existingProducts.some(p => p.sku?.toUpperCase() === formData.sku.toUpperCase() && p.id !== initialData?.id) : false;

  const handleSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    if (isDuplicateSku) {
      alert(`ERRO CRÍTICO: O SKU "${formData.sku}" já existe no sistema. Não é permitido duplicar o SKU interno.`);
      return;
    }
    onSubmit(formData);
  };

  if (!isOpen) return null;

  return (
    <AnimatePresence>
      <div className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-black/50 backdrop-blur-sm overflow-y-auto font-sans">
        <motion.div
          initial={{ opacity: 0, scale: 0.95 }}
          animate={{ opacity: 1, scale: 1 }}
          exit={{ opacity: 0, scale: 0.95 }}
          className="bg-surface rounded-xl shadow-2xl w-full max-w-2xl max-h-[90vh] flex flex-col overflow-hidden border border-[#dee2e6] my-8 relative"
        >
          <div className="px-6 py-4 border-b border-[#dee2e6] flex items-center justify-between bg-[#f8f9fa] shrink-0">
            <h3 className="text-lg font-black text-[#2C3E50] tracking-tight uppercase forced-black-text">{title}</h3>
            <button
               id="close-modal-btn"
               type="button"
               onClick={onClose}
              className="p-2 hover:bg-gray-200 rounded-lg transition-colors text-gray-500"
            >
              <X className="w-5 h-5" />
            </button>
          </div>

          <form onSubmit={handleSubmit} className="p-8 space-y-6 flex-1 overflow-y-auto">
            {/* Seção Identificação */}
            <div className="space-y-4">
              <div className="flex items-center gap-2 mb-2">
                <div className="w-1 h-4 bg-accent rounded-full" />
                <h4 className="text-[10px] font-black text-[#2C3E50] uppercase tracking-widest">Identificação do Produto</h4>
              </div>

              <div className="grid grid-cols-2 gap-5">
                <div className="space-y-1.5">
                  <div className="flex justify-between items-center">
                    <label className="text-[10px] font-black text-gray-400 uppercase tracking-widest block">SKU Interno</label>
                    <span className="text-[8px] font-black text-accent uppercase tracking-widest">Obrigatório</span>
                  </div>
                  <input
                    required
                    type="text"
                    value={formData.sku}
                    onChange={(e) => setFormData({ ...formData, sku: e.target.value.toUpperCase().trim() })}
                    className={cn(
                      "w-full px-4 py-2.5 bg-white border border-[#ced4da] rounded focus:border-accent focus:ring-1 focus:ring-accent outline-none transition-all text-sm font-semibold text-gray-700",
                      isDuplicateSku && "border-rose-500 ring-1 ring-rose-500 bg-rose-50"
                    )}
                    placeholder="Ex: R66-1234"
                  />
                  {isDuplicateSku && (
                    <p className="text-[9px] font-black text-rose-500 uppercase tracking-tighter mt-1 animate-pulse">
                      ESTE SKU JÁ EXISTE NO SISTEMA E NÃO PODE SER DUPLICADO!
                    </p>
                  )}
                </div>
                <div className="space-y-1.5">
                  <label className="text-[10px] font-black text-gray-400 uppercase tracking-widest block">SKU Co-Relato</label>
                  <input
                    type="text"
                    value={formData.skuRelated}
                    onChange={(e) => setFormData({ ...formData, skuRelated: e.target.value.toUpperCase() })}
                    className="w-full px-4 py-2.5 bg-white border border-[#ced4da] rounded focus:border-accent focus:ring-1 focus:ring-accent outline-none transition-all text-sm font-semibold text-gray-700"
                    placeholder="Opcional"
                  />
                </div>
              </div>

              {/* Campo Código de Barras (EAN) */}
              <div className="space-y-1.5 p-3.5 bg-gray-50/80 rounded-xl border border-gray-200/50">
                <div className="flex justify-between items-center">
                  <label className="text-[10px] font-black text-gray-500 uppercase tracking-widest flex items-center gap-1.5">
                    <Barcode className="w-3.5 h-3.5 text-accent" />
                    Código de Barras (EAN)
                  </label>
                  <span className="text-[8px] font-bold text-gray-400 uppercase tracking-widest bg-gray-200/50 px-1.5 py-0.5 rounded">Manual ou via Leitor</span>
                </div>
                <input
                  type="text"
                  value={formData.ean || ''}
                  onChange={(e) => setFormData({ ...formData, ean: e.target.value.trim() })}
                  className="w-full px-4 py-2.5 bg-white border border-[#ced4da] rounded focus:border-accent focus:ring-1 focus:ring-accent outline-none transition-all text-sm font-semibold text-gray-700"
                  placeholder="Escaneie o código de barras ou digite aqui (ex: 7891234567890)"
                />
              </div>

              <div className="space-y-1.5">
                <div className="flex justify-between items-center">
                  <label className="text-[10px] font-black text-gray-400 uppercase tracking-widest block">Descrição Detalhada</label>
                  <span className="text-[8px] font-black text-accent uppercase tracking-widest">Obrigatório</span>
                </div>
                <input
                  required
                  type="text"
                  value={formData.description}
                  onChange={(e) => setFormData({ ...formData, description: e.target.value.toUpperCase() })}
                  className="w-full px-4 py-2.5 bg-white border border-[#ced4da] rounded focus:border-accent focus:ring-1 focus:ring-accent outline-none transition-all text-sm font-semibold text-gray-700"
                  placeholder="NOME DO PRODUTO"
                />
              </div>
            </div>

            {/* Seção Logística */}
            <div className="space-y-4 pt-4 border-t border-gray-50">
              <div className="flex items-center gap-2 mb-2">
                <div className="w-1 h-4 bg-accent rounded-full" />
                <h4 className="text-[10px] font-black text-[#2C3E50] uppercase tracking-widest">Estoque & Localização</h4>
              </div>

              <div className="grid grid-cols-2 gap-5">
                <div className="space-y-1.5">
                  <div className="flex justify-between items-center">
                    <div className="flex items-center gap-1.5">
                      <label className="text-[10px] font-black text-gray-400 uppercase tracking-widest block">Grupo / Categoria</label>
                      <button
                        type="button"
                        onClick={() => setIsCategoryManagerOpen(!isCategoryManagerOpen)}
                        className="text-[9px] font-black text-accent hover:text-[#ff8a3a] active:scale-95 transition-all uppercase tracking-widest ml-1 bg-accent/10 px-1.5 py-0.5 rounded cursor-pointer"
                      >
                        {isCategoryManagerOpen ? 'Fechar' : 'Gerenciar'}
                      </button>
                    </div>
                    <span className="text-[8px] font-black text-accent uppercase tracking-widest">Obrigatório</span>
                  </div>
                  <div className="relative">
                    <select
                      value={formData.group}
                      onChange={(e) => setFormData({ ...formData, group: e.target.value })}
                      className="w-full px-4 py-2.5 bg-white border border-[#ced4da] rounded focus:border-accent outline-none transition-all text-xs font-bold text-gray-600 uppercase appearance-none cursor-pointer"
                    >
                      {modalCategories.map(cat => (
                        <option key={cat} value={cat}>{cat}</option>
                      ))}
                    </select>
                    <div className="absolute right-3 top-1/2 -translate-y-1/2 pointer-events-none">
                      <Filter className="w-3 h-3 text-gray-400" />
                    </div>
                  </div>

                  <AnimatePresence>
                    {isCategoryManagerOpen && (
                      <motion.div
                        initial={{ opacity: 0, height: 0 }}
                        animate={{ opacity: 1, height: 'auto' }}
                        exit={{ opacity: 0, height: 0 }}
                        className="mt-2 p-3 bg-gray-50 border border-gray-200 rounded-lg space-y-3 overflow-hidden"
                      >
                        <div className="flex items-center gap-2">
                          <input
                            type="text"
                            placeholder="Nova categoria..."
                            value={newCategoryInput}
                            onChange={(e) => setNewCategoryInput(e.target.value)}
                            className="flex-1 px-3 py-2 bg-white border border-[#ced4da] rounded text-xs font-semibold text-gray-700 uppercase outline-none focus:border-accent"
                            onKeyDown={(e) => {
                              if (e.key === 'Enter') {
                                e.preventDefault();
                                handleAddCategory();
                              }
                            }}
                          />
                          <button
                            type="button"
                            onClick={handleAddCategory}
                            className="bg-accent hover:bg-[#ff8a3a] text-white p-2 rounded flex items-center justify-center transition-all cursor-pointer shadow-sm active:scale-95"
                            title="Adicionar Categoria"
                          >
                            <Plus className="w-4 h-4" />
                          </button>
                        </div>
                        
                        <div className="max-h-28 overflow-y-auto space-y-1 custom-scrollbar pr-1">
                          {modalCategories.map((cat) => (
                            <div key={cat} className="flex justify-between items-center bg-white p-1.5 px-2 rounded border border-gray-100">
                              <span className="text-xs text-gray-700 font-semibold uppercase">{cat}</span>
                              <button
                                type="button"
                                onClick={() => handleRemoveCategory(cat)}
                                className="text-gray-400 hover:text-rose-500 rounded p-1 transition-all"
                                title="Remover Categoria"
                              >
                                <Trash2 className="w-3.5 h-3.5" />
                              </button>
                            </div>
                          ))}
                        </div>
                      </motion.div>
                    )}
                  </AnimatePresence>
                </div>
                <div className="space-y-1.5">
                  <label className="text-[10px] font-black text-gray-400 uppercase tracking-widest block">Saldo Total</label>
                  <input
                    required
                    type="number"
                    min="0"
                    value={formData.quantity}
                    onChange={(e) => setFormData({ ...formData, quantity: parseInt(e.target.value) || 0 })}
                    className={cn(
                      "w-full px-4 py-2.5 bg-gray-50 border border-[#ced4da] rounded focus:border-accent focus:ring-1 focus:ring-accent outline-none transition-all text-sm font-semibold text-gray-700",
                      "cursor-not-allowed text-gray-400"
                    )}
                    readOnly
                    title="O saldo total é a soma do estoque da matiz e filial"
                  />
                </div>
                {initialData && (
                  <div className="space-y-1.5 p-3 bg-accent/5 rounded-lg border border-accent/10">
                    <label className="text-[9px] font-black text-accent uppercase tracking-[0.2em] block mb-1">Vendas Acumuladas</label>
                    <div className="text-xl font-black text-accent tracking-tight">
                      {accumulatedSales} <span className="text-[10px] font-bold uppercase ml-1">unidades vendidas</span>
                    </div>
                  </div>
                )}
                <div className="space-y-1.5">
                  <label className="text-[10px] font-black text-gray-400 uppercase tracking-widest block">Unidade (Venda)</label>
                  <input
                    type="text"
                    value={formData.unit}
                    onChange={(e) => setFormData({ ...formData, unit: e.target.value.toUpperCase() })}
                    className="w-full px-4 py-2.5 bg-white border border-[#ced4da] rounded focus:border-accent outline-none transition-all text-xs font-bold text-gray-600 uppercase"
                    placeholder="EX: UN, PC, LT"
                  />
                </div>
              </div>

              {/* Estoque Filiais Breakdown */}
              <div className="grid grid-cols-2 gap-5 p-4 bg-gray-50/50 rounded-lg border border-gray-100">
                {branches.map(branch => (
                  <div key={branch.id} className="space-y-1.5">
                    <div className="flex justify-between items-center">
                      <label className="text-[10px] font-black text-[#2C3E50] uppercase tracking-widest block">Estoque {branch.name}</label>
                      <span className="text-[8px] font-black text-accent uppercase tracking-widest">Obrigatório</span>
                    </div>
                    <input
                      required
                      type="number"
                      min="0"
                      value={formData.stockBreakdown?.[branch.name] || 0}
                      onChange={(e) => setFormData({ 
                        ...formData, 
                        stockBreakdown: { 
                          ...formData.stockBreakdown, 
                          [branch.name]: Math.max(0, parseInt(e.target.value) || 0)
                        } 
                      })}
                      className="w-full px-4 py-2.5 bg-white border border-[#ced4da] rounded focus:border-accent outline-none transition-all text-sm font-semibold text-gray-700"
                    />
                  </div>
                ))}
              </div>

              <div className="space-y-1.5">
                <label className="text-[10px] font-black text-gray-400 uppercase tracking-widest block">Endereço de Armazenagem</label>
                <input
                  type="text"
                  value={formData.address}
                  onChange={(e) => setFormData({ ...formData, address: e.target.value.toUpperCase() })}
                  className="w-full px-4 py-2.5 bg-white border border-[#ced4da] rounded focus:border-accent focus:ring-1 focus:ring-accent outline-none transition-all text-sm font-semibold text-gray-700"
                  placeholder="EX: CORREDOR A - PRATELEIRA 4"
                />
              </div>
            </div>

            {/* Seção Financeiro */}
            <div className="space-y-4 pt-4 border-t border-gray-50">
              <div className="flex items-center gap-2 mb-2">
                <div className="w-1 h-4 bg-accent rounded-full" />
                <h4 className="text-[10px] font-black text-[#2C3E50] uppercase tracking-widest">Informações Financeiras (Lucro & Preço)</h4>
              </div>

              <div className="grid grid-cols-3 gap-5 bg-[#f8f9fa] p-5 rounded-lg border border-gray-100 shadow-inner">
                <div className="space-y-1.5">
                  <label className="text-[10px] font-black text-gray-400 uppercase tracking-widest block">Preço Custo (R$)</label>
                  <input
                    type="number"
                    step="0.01"
                    min="0"
                    value={formData.cost}
                    onChange={(e) => updateFromMargin(parseFloat(e.target.value) || 0, formData.profitMargin)}
                    className="w-full px-4 py-2.5 bg-white border border-[#ced4da] rounded focus:border-accent focus:ring-1 focus:ring-accent outline-none transition-all text-sm font-semibold text-gray-700"
                  />
                </div>
                <div className="space-y-1.5">
                  <label className="text-[10px] font-black text-accent uppercase tracking-widest block">Lucro Padrão (%)</label>
                  <input
                    type="number"
                    step="0.1"
                    value={formData.profitMargin}
                    onChange={(e) => updateFromMargin(formData.cost, parseFloat(e.target.value) || 0)}
                    className="w-full px-4 py-2.5 bg-white border border-accent/30 rounded focus:border-accent focus:ring-2 focus:ring-accent outline-none transition-all text-sm font-black text-accent shadow-sm"
                  />
                </div>
                <div className="space-y-1.5">
                  <label className="text-[10px] font-black text-gray-400 uppercase tracking-widest block">Preço Venda (R$)</label>
                  <input
                    type="number"
                    step="0.01"
                    min="0"
                    value={formData.sellingPrice}
                    onChange={(e) => updateFromPrice(formData.cost, parseFloat(e.target.value) || 0)}
                    className="w-full px-4 py-2.5 bg-white border border-[#ced4da] rounded focus:border-accent focus:ring-1 focus:ring-accent outline-none transition-all text-sm font-semibold text-gray-700"
                  />
                </div>
              </div>
            </div>


            {/* Seção Veículo */}
            <div className="space-y-4 pt-4 border-t border-gray-50">
              <div className="flex items-center justify-between mb-4">
                <div className="flex items-center gap-2">
                  <div className="w-1 h-4 bg-accent rounded-full" />
                  <h4 className="text-[10px] font-black text-[#2C3E50] uppercase tracking-widest">Informações de Aplicação</h4>
                </div>
                {formData.compatibility && formData.compatibility.length > 0 && (
                  <div className="px-3 py-1 bg-blue-50 text-blue-600 rounded-full text-[9px] font-black uppercase tracking-tighter border border-blue-100">
                    {formData.compatibility.length} {formData.compatibility.length === 1 ? 'Veículo Vinculado' : 'Veículos Vinculados'}
                  </div>
                )}
              </div>

              <div className="p-5 bg-gray-50/50 rounded-2xl border border-gray-100 space-y-6">
                <div className="grid grid-cols-2 gap-5">
                  <div className="space-y-1.5">
                    <label className="text-[10px] font-black text-gray-400 uppercase tracking-widest block">Montadora</label>
                    <input
                      type="text"
                      value={formData.manufacturer}
                      onChange={(e) => setFormData({ ...formData, manufacturer: e.target.value.toUpperCase() })}
                      className="w-full px-4 py-2.5 bg-white border border-[#ced4da] rounded focus:border-accent outline-none text-sm font-semibold text-gray-700"
                      placeholder="Ex: FIAT, VW, CHEVROLET"
                    />
                  </div>
                  <div className="space-y-1.5">
                    <label className="text-[10px] font-black text-gray-400 uppercase tracking-widest block">Veículo</label>
                    <input
                      type="text"
                      value={formData.vehicle}
                      onChange={(e) => setFormData({ ...formData, vehicle: e.target.value.toUpperCase() })}
                      className="w-full px-4 py-2.5 bg-white border border-[#ced4da] rounded focus:border-accent outline-none text-sm font-semibold text-gray-700"
                      placeholder="Ex: PALIO, GOL, CORSA"
                    />
                  </div>
                </div>

                <div className="grid grid-cols-2 gap-5">
                  <div className="space-y-1.5">
                    <label className="text-[10px] font-black text-gray-400 uppercase tracking-widest block">Ano Início</label>
                    <input
                      type="text"
                      value={formData.yearStart}
                      onChange={(e) => setFormData({ ...formData, yearStart: e.target.value })}
                      className="w-full px-4 py-2.5 bg-white border border-[#ced4da] rounded focus:border-accent outline-none text-sm font-semibold text-gray-700"
                      placeholder="Ex: 2010"
                    />
                  </div>
                  <div className="space-y-1.5">
                    <label className="text-[10px] font-black text-gray-400 uppercase tracking-widest block">Ano Fim</label>
                    <input
                      type="text"
                      value={formData.yearEnd}
                      onChange={(e) => setFormData({ ...formData, yearEnd: e.target.value })}
                      className="w-full px-4 py-2.5 bg-white border border-[#ced4da] rounded focus:border-accent outline-none text-sm font-semibold text-gray-700"
                      placeholder="Ex: 2015"
                    />
                  </div>
                </div>

                <div className="grid grid-cols-2 gap-5">
                  <div className="space-y-1.5">
                    <label className="text-[10px] font-black text-gray-400 uppercase tracking-widest block">Marca</label>
                    <input
                      type="text"
                      value={formData.brand}
                      onChange={(e) => setFormData({ ...formData, brand: e.target.value.toUpperCase() })}
                      className="w-full px-4 py-2.5 bg-white border border-[#ced4da] rounded focus:border-accent outline-none text-sm font-semibold text-gray-700"
                      placeholder="Ex: COFAP, FRAS-LE"
                    />
                  </div>
                  <div className="space-y-1.5">
                    <label className="text-[10px] font-black text-gray-400 uppercase tracking-widest block">Código Original</label>
                    <input
                      type="text"
                      value={formData.originalCode}
                      onChange={(e) => setFormData({ ...formData, originalCode: e.target.value.toUpperCase() })}
                      className="w-full px-4 py-2.5 bg-white border border-[#ced4da] rounded focus:border-accent outline-none text-sm font-semibold text-gray-700"
                      placeholder="CÓDIGO DE FÁBRICA"
                    />
                  </div>
                </div>

                <div className="grid grid-cols-3 gap-5">
                  <div className="space-y-1.5">
                    <label className="text-[10px] font-black text-gray-400 uppercase tracking-widest block">Medida</label>
                    <input
                      type="text"
                      value={formData.measures}
                      onChange={(e) => setFormData({ ...formData, measures: e.target.value })}
                      className="w-full px-4 py-2.5 bg-white border border-[#ced4da] rounded focus:border-accent outline-none text-sm font-semibold text-gray-700"
                    />
                  </div>
                  <div className="space-y-1.5">
                    <label className="text-[10px] font-black text-gray-400 uppercase tracking-widest block">Peso</label>
                    <input
                      type="text"
                      value={formData.weight}
                      onChange={(e) => setFormData({ ...formData, weight: e.target.value })}
                      className="w-full px-4 py-2.5 bg-white border border-[#ced4da] rounded focus:border-accent outline-none text-sm font-semibold text-gray-700"
                    />
                  </div>
                  <div className="space-y-1.5">
                    <label className="text-[10px] font-black text-gray-400 uppercase tracking-widest block">Garantia</label>
                    <input
                      type="text"
                      value={formData.warranty}
                      onChange={(e) => setFormData({ ...formData, warranty: e.target.value.toUpperCase() })}
                      className="w-full px-4 py-2.5 bg-white border border-[#ced4da] rounded focus:border-accent outline-none text-sm font-semibold text-gray-700"
                      placeholder="Ex: 6 MESES"
                    />
                  </div>
                </div>
              </div>
            </div>

            <div className="space-y-1.5 ring-1 ring-accent/5 p-4 rounded-lg bg-accent/[0.01]">
              <label className="text-[10px] font-black text-gray-400 uppercase tracking-widest block mb-2">Imagem do Produto</label>
              
              <div className="flex items-center gap-4">
                <button
                  type="button"
                  onClick={() => setIsPhotoPickerOpen(true)}
                  className="flex-1 flex items-center justify-center gap-3 px-4 py-4 bg-white border-2 border-dashed border-[#ced4da] rounded-lg hover:border-accent hover:bg-accent/[0.02] transition-all group"
                >
                  <div className="w-12 h-12 bg-gray-50 rounded border border-gray-100 flex items-center justify-center overflow-hidden shrink-0">
                    {formData.imageUrl ? (
                      <img src={formData.imageUrl} className="w-full h-full object-cover" referrerPolicy="no-referrer" alt="Preview" />
                    ) : (
                      <ImageIcon className="w-6 h-6 text-gray-300" />
                    )}
                  </div>
                  <div className="text-left">
                    <p className="text-xs font-black text-[#2C3E50] uppercase tracking-widest">{formData.imageUrl ? 'Alterar Foto' : 'Vincular Foto'}</p>
                    <p className="text-[10px] text-gray-400 font-bold uppercase tracking-widest">Selecionar do Banco de Imagens</p>
                  </div>
                </button>
                
                {formData.imageUrl && (
                  <button 
                    type="button"
                    onClick={() => setFormData({ ...formData, imageUrl: '' })}
                    className="p-2 text-red-400 hover:text-red-600 hover:bg-red-50 rounded transition-all"
                    title="Remover Foto"
                  >
                    <X className="w-5 h-5" />
                  </button>
                )}
              </div>
              <p className="text-[9px] text-gray-400 italic mt-2">Dica: O sistema também vincula fotos automaticamente se o nome do arquivo for o SKU.</p>
            </div>

            <div className="pt-4 flex gap-3">
              <button
                id="cancel-modal-btn"
                type="button"
                onClick={onClose}
                className="flex-1 px-4 py-3 bg-white border border-[#dee2e6] text-gray-500 rounded text-[11px] font-black uppercase tracking-widest hover:bg-gray-50 transition-all shadow-sm"
              >
                Voltar
              </button>
              <button
                id="submit-modal-btn"
                type="submit"
                className="flex-1 px-4 py-3 bg-accent text-white rounded text-[11px] font-black uppercase tracking-widest hover:bg-blue-700 transition-all shadow-lg shadow-accent/20"
              >
                Gravar Registro
              </button>
            </div>
          </form>

          {/* Photo Picker Overlay */}
          <AnimatePresence>
            {isPhotoPickerOpen && (
              <motion.div
                initial={{ opacity: 0, y: 10 }}
                animate={{ opacity: 1, y: 0 }}
                exit={{ opacity: 0, y: 10 }}
                className="absolute inset-x-8 top-[100px] bottom-8 bg-white border border-[#dee2e6] rounded-xl shadow-2xl z-[60] flex flex-col overflow-hidden"
              >
                <div className="px-6 py-4 border-b border-gray-100 flex items-center justify-between bg-gray-50/50">
                  <h4 className="text-xs font-black text-[#2C3E50] uppercase tracking-widest">Banco de Imagens</h4>
                  <button 
                    type="button" 
                    onClick={() => setIsPhotoPickerOpen(false)}
                    className="p-1.5 hover:bg-gray-200 rounded-full transition-all text-gray-400"
                  >
                    <X className="w-4 h-4" />
                  </button>
                </div>
                
                <div className="p-4 bg-white border-b border-gray-50">
                  <div className="relative">
                    <Search className="absolute left-3 top-1/2 -translate-y-1/2 w-3.5 h-3.5 text-gray-400" />
                    <input 
                      type="text"
                      placeholder="Buscar por SKU ou Nome do Arquivo..."
                      value={photoSearch}
                      onChange={(e) => setPhotoSearch(e.target.value)}
                      className="w-full pl-9 pr-4 py-2.5 bg-gray-50 border border-gray-200 rounded-lg text-xs outline-none focus:border-accent transition-all"
                    />
                  </div>
                </div>

                <div className="flex-1 overflow-y-auto p-4 custom-scrollbar">
                  {availablePhotos.length === 0 ? (
                    <div className="h-full flex flex-col items-center justify-center text-gray-300 gap-2">
                      <ImageIcon className="w-10 h-10 opacity-20" />
                      <span className="text-[10px] font-black uppercase tracking-widest">Nenhuma foto no banco</span>
                    </div>
                  ) : (
                    <div className="grid grid-cols-3 gap-3">
                      {availablePhotos
                        .filter(p => p.sku.toLowerCase().includes(photoSearch.toLowerCase()) || p.fileName.toLowerCase().includes(photoSearch.toLowerCase()))
                        .map((photo) => (
                        <button
                          key={photo.id}
                          type="button"
                          onClick={() => {
                            setFormData({ ...formData, imageUrl: photo.url, sku: formData.sku || photo.sku });
                            setIsPhotoPickerOpen(false);
                          }}
                          className="group relative aspect-square bg-gray-50 border border-gray-100 rounded-lg overflow-hidden hover:border-accent hover:ring-2 hover:ring-accent/20 transition-all"
                        >
                          <img 
                            src={photo.url} 
                            alt={photo.sku} 
                            className="w-full h-full object-cover group-hover:scale-110 transition-transform duration-500"
                            referrerPolicy="no-referrer"
                          />
                          <div className="absolute inset-x-0 bottom-0 bg-black/60 p-1.5 opacity-0 group-hover:opacity-100 transition-opacity">
                            <p className="text-[8px] font-black text-white truncate uppercase">{photo.sku}</p>
                          </div>
                        </button>
                      ))}
                    </div>
                  )}
                </div>
              </motion.div>
            )}
          </AnimatePresence>
        </motion.div>
      </div>
    </AnimatePresence>
  );
}
