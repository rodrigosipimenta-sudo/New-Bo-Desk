import React, { useState } from 'react';
import { 
  X, 
  RotateCcw, 
  AlertTriangle,
  FileText,
  DollarSign
} from 'lucide-react';
import { Sale } from '../types';
import { cn } from '../lib/utils';
import { motion, AnimatePresence } from 'motion/react';

interface ReturnModalProps {
  sale: Sale;
  isOpen: boolean;
  onClose: () => void;
  onConfirm: (occurrence: string, cost: number) => void;
  loading?: boolean;
}

const ReturnModal: React.FC<ReturnModalProps> = ({ sale, isOpen, onClose, onConfirm, loading }) => {
  const [occurrence, setOccurrence] = useState('');
  const [hasCost, setHasCost] = useState(false);
  const [cost, setCost] = useState(0);

  if (!isOpen) return null;

  return (
    <AnimatePresence>
      <motion.div 
        initial={{ opacity: 0 }}
        animate={{ opacity: 1 }}
        exit={{ opacity: 0 }}
        className="fixed inset-0 bg-black/60 backdrop-blur-sm z-[60] flex items-center justify-center p-4"
      >
        <motion.div 
          initial={{ scale: 0.95, opacity: 0, y: 20 }}
          animate={{ scale: 1, opacity: 1, y: 0 }}
          exit={{ scale: 0.95, opacity: 0, y: 20 }}
          className="bg-white w-full max-w-lg rounded-[2.5rem] shadow-2xl overflow-hidden"
        >
          {/* Header */}
          <div className="px-8 py-6 border-b border-gray-100 flex items-center justify-between bg-amber-50/50">
            <div className="flex items-center gap-3">
              <div className="w-10 h-10 bg-amber-100 rounded-2xl flex items-center justify-center text-amber-600">
                <RotateCcw className="w-5 h-5" />
              </div>
              <div>
                <h3 className="text-lg font-black text-gray-900 uppercase tracking-tight">Processar Devolução</h3>
                <p className="text-[10px] font-bold text-amber-600 uppercase tracking-widest">
                  Venda #{(sale.saleNumber || 0).toString().padStart(4, '0')}
                </p>
              </div>
            </div>
            <button 
              type="button"
              onClick={onClose}
              className="p-2 hover:bg-white rounded-xl transition-all text-gray-400 hover:text-gray-900"
            >
              <X className="w-5 h-5" />
            </button>
          </div>

          <div className="p-8 space-y-6">
            {/* Warning Box */}
            <div className="p-5 bg-red-50 border border-red-100 rounded-3xl flex gap-4">
              <AlertTriangle className="w-5 h-5 text-red-500 shrink-0 mt-1" />
              <div className="space-y-1">
                <p className="text-xs font-black text-red-800 uppercase tracking-tight">Ação Irreversível</p>
                <p className="text-[11px] font-medium text-red-600 leading-relaxed">
                  Esta ação irá anular a venda nos registros financeiros e retornar os itens ao estoque automaticamente.
                </p>
              </div>
            </div>

            {/* Form Fields */}
            <div className="space-y-4">
              <div className="space-y-1.5">
                <label className="text-[10px] font-black text-gray-400 uppercase tracking-widest flex items-center gap-2">
                  <FileText className="w-3 h-3" /> Descrição da Ocorrência
                </label>
                <textarea 
                  required
                  value={occurrence}
                  onChange={(e) => setOccurrence(e.target.value)}
                  placeholder="Descreva o motivo da devolução..."
                  className="w-full px-5 py-4 bg-gray-50 border border-gray-100 rounded-2xl text-sm font-medium focus:border-accent outline-none transition-all min-h-[120px] resize-none"
                />
              </div>

              <div className="flex items-center gap-3 p-4 bg-gray-50 rounded-2xl border border-gray-100">
                <input 
                  type="checkbox"
                  id="hasCost"
                  checked={hasCost}
                  onChange={(e) => setHasCost(e.target.checked)}
                  className="w-4 h-4 rounded text-accent focus:ring-accent"
                />
                <label htmlFor="hasCost" className="text-xs font-black text-gray-700 uppercase tracking-tight cursor-pointer">
                  Houve custo nesta devolução?
                </label>
              </div>

              {hasCost && (
                <motion.div 
                  initial={{ height: 0, opacity: 0 }}
                  animate={{ height: 'auto', opacity: 1 }}
                  className="space-y-1.5"
                >
                  <label className="text-[10px] font-black text-gray-400 uppercase tracking-widest flex items-center gap-2">
                    <DollarSign className="w-3 h-3" /> Valor do Custo (R$)
                  </label>
                  <input 
                    type="number"
                    step="0.01"
                    value={cost}
                    onChange={(e) => setCost(Number(e.target.value))}
                    className="w-full px-5 py-4 bg-gray-50 border border-gray-100 rounded-2xl text-sm font-bold focus:border-accent outline-none transition-all"
                    placeholder="0,00"
                  />
                  <p className="text-[9px] font-bold text-gray-400 italic mt-1">
                    * Este valor será contabilizado como custo operacional.
                  </p>
                </motion.div>
              )}
            </div>
          </div>

          {/* Footer */}
          <div className="px-8 py-6 bg-gray-50 border-t border-gray-100 flex items-center justify-end gap-4">
            <button 
              type="button"
              onClick={onClose}
              className="px-6 py-3 text-[10px] font-black text-gray-400 uppercase tracking-widest hover:text-gray-900 transition-all"
            >
              Cancelar
            </button>
            <button 
              type="button"
              onClick={() => onConfirm(occurrence, hasCost ? cost : 0)}
              disabled={loading || !occurrence}
              className="px-8 py-4 bg-accent text-white rounded-2xl text-[10px] font-black uppercase tracking-widest shadow-lg shadow-accent/20 hover:brightness-110 active:scale-95 transition-all flex items-center gap-2 disabled:opacity-50 disabled:grayscale disabled:cursor-not-allowed"
            >
              {loading ? (
                <>
                  <div className="w-3 h-3 border-2 border-white/30 border-t-white rounded-full animate-spin" />
                  Processando...
                </>
              ) : (
                <>
                  <RotateCcw className="w-4 h-4" />
                  Confirmar Devolução
                </>
              )}
            </button>
          </div>
        </motion.div>
      </motion.div>
    </AnimatePresence>
  );
};

export default ReturnModal;
