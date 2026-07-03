import React, { useState } from 'react';
import { motion, AnimatePresence } from 'motion/react';
import { X, AlertTriangle, Trash2, ShieldAlert, CheckSquare, Square } from 'lucide-react';
import { cn } from '../lib/utils';

interface SystemWipeModalProps {
  isOpen: boolean;
  onClose: () => void;
  onConfirm: (options: WipeOptions) => Promise<void>;
  isLoading: boolean;
}

export interface WipeOptions {
  products: boolean;
  notes: boolean;
  sales: boolean;
  purchaseOrders: boolean;
  registrations: boolean; // Customers, Suppliers, Vehicles
  financial: boolean;
  photos: boolean;
  transfers: boolean;
  mappings: boolean;
  settings: boolean;
  users: boolean;
  reports: boolean;
}

const SystemWipeModal: React.FC<SystemWipeModalProps> = ({ isOpen, onClose, onConfirm, isLoading }) => {
  const [options, setOptions] = useState<WipeOptions>({
    products: false,
    notes: false,
    sales: false,
    purchaseOrders: false,
    registrations: false,
    financial: false,
    photos: false,
    transfers: false,
    mappings: false,
    settings: false,
    users: false,
    reports: false
  });

  const toggleAll = () => {
    const currentState = Object.values(options).every(v => v);
    const newState = !currentState;
    setOptions({
      products: newState,
      notes: newState,
      sales: newState,
      purchaseOrders: newState,
      registrations: newState,
      financial: newState,
      photos: newState,
      transfers: newState,
      mappings: newState,
      settings: newState,
      users: newState,
      reports: newState
    });
  };

  const toggleOption = (key: keyof WipeOptions) => {
    setOptions(prev => ({ ...prev, [key]: !prev[key] }));
  };

  const hasSelection = Object.values(options).some(v => v);
  const allSelected = Object.values(options).every(v => v);

  return (
    <AnimatePresence>
      {isOpen && (
        <div className="fixed inset-0 z-[150] flex items-center justify-center p-4 bg-black/80 backdrop-blur-md">
          <motion.div
            initial={{ opacity: 0, scale: 0.9, y: 20 }}
            animate={{ opacity: 1, scale: 1, y: 0 }}
            exit={{ opacity: 0, scale: 0.9, y: 20 }}
            className="bg-white rounded-[3rem] shadow-2xl w-full max-w-xl overflow-hidden border-4 border-red-500"
          >
            <div className="p-8 bg-red-600 flex items-center justify-between">
              <div className="flex items-center gap-4">
                <div className="w-12 h-12 bg-white rounded-2xl flex items-center justify-center shadow-inner text-red-600">
                  <ShieldAlert className="w-8 h-8" />
                </div>
                <div>
                  <h3 className="text-xl font-black text-white uppercase tracking-tight">LIMPEZA DE SISTEMA</h3>
                  <p className="text-[10px] font-bold text-red-100 uppercase tracking-widest mt-0.5">Selecione os módulos para zerar</p>
                </div>
              </div>
              <button 
                onClick={onClose}
                className="p-2 bg-white/10 text-white hover:bg-white/20 rounded-full transition-all"
              >
                <X className="w-5 h-5" />
              </button>
            </div>

            <div className="p-10 space-y-8">
              <div className="bg-red-50 p-6 rounded-3xl border border-red-100 flex items-start gap-4">
                <AlertTriangle className="w-6 h-6 text-red-600 shrink-0 mt-1" />
                <p className="text-[11px] text-red-700/80 font-bold uppercase tracking-wider leading-relaxed">
                  Esta ação é <span className="text-red-600 font-black underline">definitiva</span>. Todos os dados das áreas selecionadas serão apagados para sempre.
                </p>
              </div>

              <div className="flex items-center justify-between px-2">
                <button
                  onClick={toggleAll}
                  className={cn(
                    "flex items-center gap-2 group transition-all",
                    allSelected ? "text-red-600" : "text-gray-400 hover:text-gray-600"
                  )}
                >
                  {allSelected ? <CheckSquare className="w-5 h-5" /> : <Square className="w-5 h-5" />}
                  <span className="text-[10px] font-black uppercase tracking-widest">Selecionar Tudo (Zerar 100%)</span>
                </button>
              </div>

              <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
                {[
                  { id: 'products', label: 'Estoque de Produtos' },
                  { id: 'notes', label: 'Notas de Entrada (NF-e)' },
                  { id: 'sales', label: 'Histórico de Vendas' },
                  { id: 'purchaseOrders', label: 'Pedidos de Entrada' },
                  { id: 'registrations', label: 'Cadastros (Cli/For/Vei)' },
                  { id: 'financial', label: 'Financeiro (Pagar/Receber)' },
                  { id: 'photos', label: 'Fotos dos Produtos' },
                  { id: 'transfers', label: 'Transferências Filiais' },
                  { id: 'reports', label: 'Relatórios e Auditoria' },
                  { id: 'mappings', label: 'Mapeamentos Marketplace' },
                  { id: 'settings', label: 'Configurações e Listas' },
                  { id: 'users', label: 'Usuários e Permissões' },
                ].map((item) => (
                  <button
                    key={item.id}
                    onClick={() => toggleOption(item.id as keyof WipeOptions)}
                    className={cn(
                      "flex items-center gap-3 p-4 rounded-2xl border-2 transition-all text-left",
                      options[item.id as keyof WipeOptions] 
                        ? "bg-red-50 border-red-200 text-red-700 ring-4 ring-red-50" 
                        : "bg-gray-50 border-gray-100 text-gray-500 hover:border-gray-200"
                    )}
                  >
                    {options[item.id as keyof WipeOptions] ? (
                      <CheckSquare className="w-5 h-5 " />
                    ) : (
                      <Square className="w-5 h-5" />
                    )}
                    <span className="text-[10px] font-black uppercase tracking-widest">{item.label}</span>
                  </button>
                ))}
              </div>

              <div className="flex gap-4 font-bold">
                <button
                  type="button"
                  onClick={onClose}
                  className="flex-1 py-5 bg-gray-100 text-gray-400 rounded-2xl text-[10px] font-black uppercase tracking-[0.2em] hover:bg-gray-200 transition-all active:scale-95"
                >
                  Cancelar
                </button>
                <button
                  onClick={() => hasSelection && onConfirm(options)}
                  disabled={isLoading || !hasSelection}
                  className={cn(
                    "flex-[1.5] py-5 rounded-2xl text-[10px] font-black uppercase tracking-[0.2em] transition-all flex items-center justify-center gap-3 disabled:opacity-30",
                    hasSelection ? "bg-red-600 text-white shadow-xl shadow-red-200 hover:bg-red-700 active:scale-95" : "bg-gray-200 text-gray-400"
                  )}
                >
                  {isLoading ? (
                    <div className="w-4 h-4 border-2 border-white/30 border-t-white rounded-full animate-spin" />
                  ) : (
                    <Trash2 className="w-4 h-4" />
                  )}
                  {isLoading ? 'Limpando...' : 'Zerar Selecionados'}
                </button>
              </div>
            </div>
          </motion.div>
        </div>
      )}
    </AnimatePresence>
  );
};

export default SystemWipeModal;
