import React, { useState } from 'react';
import { motion, AnimatePresence } from 'motion/react';
import { X, Plus, Trash2, Car, Calendar } from 'lucide-react';
import { Product, VehicleCompatibility } from '../types';
import { cn } from '../lib/utils';

interface VehicleCompatibilityModalProps {
  isOpen: boolean;
  onClose: () => void;
  product: Product | null;
  onSave: (productId: string, compatibility: VehicleCompatibility[]) => Promise<void>;
}

const VehicleCompatibilityModal: React.FC<VehicleCompatibilityModalProps> = ({
  isOpen,
  onClose,
  product,
  onSave
}) => {
  const [items, setItems] = useState<VehicleCompatibility[]>(product?.compatibility || []);
  const [isSaving, setIsSaving] = useState(false);
  const [showForm, setShowForm] = useState(false);
  const [newItem, setNewItem] = useState<VehicleCompatibility>({
    manufacturer: '',
    model: '',
    startYear: '',
    endYear: ''
  });

  // Reset items when product changes
  React.useEffect(() => {
    if (product) {
      setItems(product.compatibility || []);
      setShowForm(false);
    }
  }, [product]);

  const handleAddItem = () => {
    if (!newItem.manufacturer || !newItem.model || !newItem.startYear) return;
    setItems([...items, newItem]);
    setNewItem({
      manufacturer: '',
      model: '',
      startYear: '',
      endYear: ''
    });
    setShowForm(false);
  };

  const handleRemoveItem = (index: number) => {
    setItems(items.filter((_, i) => i !== index));
  };

  const handleSave = async () => {
    if (!product) return;
    try {
      setIsSaving(true);
      await onSave(product.id, items);
      onClose();
    } catch (error) {
      console.error('Error saving compatibility:', error);
    } finally {
      setIsSaving(false);
    }
  };

  return (
    <AnimatePresence>
      {isOpen && product && (
        <div className="fixed inset-0 z-[150] flex items-center justify-center p-4 bg-black/60 backdrop-blur-sm">
          <motion.div
            initial={{ opacity: 0, scale: 0.95, y: 20 }}
            animate={{ opacity: 1, scale: 1, y: 0 }}
            exit={{ opacity: 0, scale: 0.95, y: 20 }}
            className="bg-white rounded-[2.5rem] shadow-2xl w-full max-w-2xl overflow-hidden border border-gray-100 flex flex-col max-h-[90vh]"
          >
            {/* Header */}
            <div className="p-8 border-b border-gray-50 flex items-center justify-between bg-white sticky top-0 z-10">
              <div className="flex items-center gap-4">
                <div className="w-12 h-12 bg-blue-50 rounded-2xl flex items-center justify-center text-blue-500 shadow-lg shadow-blue-500/10">
                  <Car className="w-6 h-6" />
                </div>
                <div>
                  <h2 className="text-2xl font-black text-gray-900 uppercase tracking-tight italic">Compatibilidade</h2>
                  <p className="text-xs font-bold text-gray-400 uppercase tracking-widest">{product.sku} - {product.description}</p>
                </div>
              </div>
              <button
                onClick={onClose}
                className="p-3 hover:bg-gray-50 rounded-2xl transition-colors text-gray-400 hover:text-gray-900"
              >
                <X className="w-6 h-6" />
              </button>
            </div>

            <div className="p-8 overflow-y-auto space-y-8 flex-1">
              {/* List of items first */}
              <div className="space-y-4">
                <div className="flex items-center justify-between">
                  <h3 className="text-sm font-black text-gray-900 uppercase tracking-widest">Veículos Compatíveis</h3>
                  {!showForm && (
                     <button
                        onClick={() => setShowForm(true)}
                        className="flex items-center gap-2 px-4 py-2 bg-blue-50 text-blue-600 rounded-xl text-[10px] font-black uppercase tracking-widest hover:bg-blue-100 transition-all active:scale-95 border border-blue-100"
                      >
                        <Plus className="w-3.5 h-3.5" />
                        Nova Compatibilidade
                      </button>
                  )}
                </div>

                {items.length === 0 && !showForm ? (
                  <div className="p-12 text-center bg-gray-50 rounded-3xl border border-dashed border-gray-200 flex flex-col items-center gap-4">
                    <div className="w-16 h-16 bg-white rounded-2xl flex items-center justify-center text-gray-200">
                      <Car className="w-8 h-8" />
                    </div>
                    <div>
                      <p className="text-sm font-black text-gray-400 uppercase tracking-tight">Nenhuma compatibilidade registrada</p>
                      <p className="text-[10px] font-bold text-gray-300 uppercase tracking-widest mt-1">Clique para adicionar um veículo</p>
                    </div>
                  </div>
                ) : (
                  <div className="grid gap-3">
                    {items.map((item, index) => (
                      <div
                        key={index}
                        className="flex items-center justify-between p-4 bg-white border border-gray-100 rounded-2xl hover:border-blue-200 transition-all group"
                      >
                        <div className="flex items-center gap-4">
                          <div className="w-10 h-10 bg-gray-50 rounded-xl flex items-center justify-center text-gray-400 group-hover:bg-blue-50 group-hover:text-blue-500 transition-all">
                            <Car className="w-5 h-5" />
                          </div>
                          <div>
                            <p className="text-sm font-black text-gray-900 uppercase">{item.manufacturer} {item.model}</p>
                            <p className="text-[10px] font-bold text-gray-400 uppercase tracking-widest leading-none">
                              {item.startYear} — {item.endYear || 'Presente'}
                            </p>
                          </div>
                        </div>
                        <button
                          onClick={() => handleRemoveItem(index)}
                          className="p-2 text-gray-300 hover:text-red-500 hover:bg-red-50 rounded-lg transition-all"
                        >
                          <Trash2 className="w-4 h-4" />
                        </button>
                      </div>
                    ))}
                  </div>
                )}
              </div>

              {/* Form to add new item - now conditional */}
              <AnimatePresence>
                {showForm && (
                  <motion.div 
                    initial={{ opacity: 0, height: 0 }}
                    animate={{ opacity: 1, height: 'auto' }}
                    exit={{ opacity: 0, height: 0 }}
                    className="bg-gray-50 p-6 rounded-3xl border border-gray-100 space-y-4 overflow-hidden"
                  >
                    <div className="flex items-center justify-between">
                      <h3 className="text-sm font-black text-gray-900 uppercase tracking-widest flex items-center gap-2">
                        <Plus className="w-4 h-4 text-blue-500" />
                        Cadastrar Veículo
                      </h3>
                      <button 
                        onClick={() => setShowForm(false)}
                        className="p-2 hover:bg-gray-200 rounded-lg transition-all text-gray-400"
                      >
                        <X className="w-4 h-4" />
                      </button>
                    </div>
                    <div className="grid grid-cols-2 gap-4">
                      <div className="space-y-1.5">
                        <label className="text-[10px] font-black text-gray-400 uppercase tracking-widest ml-1">Montadora</label>
                        <input
                          type="text"
                          className="w-full px-4 py-3 bg-white border border-gray-200 rounded-xl text-sm font-bold focus:ring-2 focus:ring-blue-500/20 focus:border-blue-500 outline-none transition-all placeholder:text-gray-300"
                          placeholder="Ex: Toyota"
                          value={newItem.manufacturer}
                          onChange={(e) => setNewItem({ ...newItem, manufacturer: e.target.value.toUpperCase() })}
                        />
                      </div>
                      <div className="space-y-1.5">
                        <label className="text-[10px] font-black text-gray-400 uppercase tracking-widest ml-1">Veículo</label>
                        <input
                          type="text"
                          className="w-full px-4 py-3 bg-white border border-gray-200 rounded-xl text-sm font-bold focus:ring-2 focus:ring-blue-500/20 focus:border-blue-500 outline-none transition-all placeholder:text-gray-300"
                          placeholder="Ex: Corolla"
                          value={newItem.model}
                          onChange={(e) => setNewItem({ ...newItem, model: e.target.value.toUpperCase() })}
                        />
                      </div>
                      <div className="space-y-1.5">
                        <label className="text-[10px] font-black text-gray-400 uppercase tracking-widest ml-1">Ano Início</label>
                        <input
                          type="text"
                          className="w-full px-4 py-3 bg-white border border-gray-200 rounded-xl text-sm font-bold focus:ring-2 focus:ring-blue-500/20 focus:border-blue-500 outline-none transition-all placeholder:text-gray-300"
                          placeholder="Ex: 2014"
                          value={newItem.startYear}
                          onChange={(e) => setNewItem({ ...newItem, startYear: e.target.value })}
                        />
                      </div>
                      <div className="space-y-1.5">
                        <label className="text-[10px] font-black text-gray-400 uppercase tracking-widest ml-1">Ano Fim</label>
                        <input
                          type="text"
                          className="w-full px-4 py-3 bg-white border border-gray-200 rounded-xl text-sm font-bold focus:ring-2 focus:ring-blue-500/20 focus:border-blue-500 outline-none transition-all placeholder:text-gray-300"
                          placeholder="Ex: 2019 ou Atual"
                          value={newItem.endYear}
                          onChange={(e) => setNewItem({ ...newItem, endYear: e.target.value.toUpperCase() })}
                        />
                      </div>
                    </div>
                    <div className="flex gap-3">
                      <button
                        onClick={() => setShowForm(false)}
                        className="flex-1 py-3 bg-white border border-gray-200 text-gray-500 rounded-xl font-black uppercase text-[10px] tracking-widest hover:bg-gray-50 transition-all"
                      >
                        Cancelar
                      </button>
                      <button
                        onClick={handleAddItem}
                        disabled={!newItem.manufacturer || !newItem.model || !newItem.startYear}
                        className="flex-[2] py-3 bg-blue-600 text-white rounded-xl font-black uppercase text-[10px] tracking-widest hover:brightness-110 shadow-lg shadow-blue-500/20 transition-all disabled:opacity-50 disabled:cursor-not-allowed"
                      >
                        Vincular à Peça
                      </button>
                    </div>
                  </motion.div>
                )}
              </AnimatePresence>
            </div>

            {/* Footer */}
            <div className="p-8 border-t border-gray-50 bg-gray-50/50 sticky bottom-0">
              <div className="flex gap-4">
                <button
                  onClick={onClose}
                  className="flex-1 py-4 bg-white border border-gray-200 text-gray-500 rounded-2xl font-black uppercase text-[10px] tracking-widest hover:bg-gray-100 transition-all active:scale-95"
                >
                  Cancelar
                </button>
                <button
                  onClick={handleSave}
                  disabled={isSaving}
                  className="flex-[2] py-4 bg-blue-600 text-white rounded-2xl font-black uppercase text-[10px] tracking-widest shadow-xl shadow-blue-600/20 hover:brightness-110 transition-all active:scale-95 flex items-center justify-center gap-2"
                >
                  {isSaving ? (
                    <div className="w-4 h-4 border-2 border-white/30 border-t-white rounded-full animate-spin" />
                  ) : (
                    <Check className="w-4 h-4" />
                  )}
                  Salvar Compatibilidades
                </button>
              </div>
            </div>
          </motion.div>
        </div>
      )}
    </AnimatePresence>
  );
};

const Check = ({ className }: { className?: string }) => (
  <svg className={className} fill="none" stroke="currentColor" viewBox="0 0 24 24">
    <path strokeLinecap="round" strokeLinejoin="round" strokeWidth="3" d="M5 13l4 4L19 7" />
  </svg>
);

export default VehicleCompatibilityModal;
