import React, { useState, useEffect } from 'react';
import { 
  X, 
  FileText, 
  CheckCircle2, 
  AlertCircle
} from 'lucide-react';
import { Sale } from '../types';
import { motion, AnimatePresence } from 'motion/react';

interface OccurrenceModalProps {
  isOpen: boolean;
  sale: Sale | null;
  onClose: () => void;
  onConfirm: (occurrenceText: string) => void;
  loading?: boolean;
}

const OccurrenceModal: React.FC<OccurrenceModalProps> = ({ 
  isOpen, 
  sale, 
  onClose, 
  onConfirm, 
  loading 
}) => {
  const [text, setText] = useState('');

  useEffect(() => {
    if (sale) {
      setText(sale.occurrence || '');
    } else {
      setText('');
    }
  }, [sale, isOpen]);

  if (!isOpen || !sale) return null;

  return (
    <AnimatePresence>
      <motion.div 
        initial={{ opacity: 0 }}
        animate={{ opacity: 1 }}
        exit={{ opacity: 0 }}
        className="fixed inset-0 bg-black/60 backdrop-blur-sm z-[99] flex items-center justify-center p-4"
      >
        <motion.div 
          initial={{ scale: 0.95, opacity: 0, y: 20 }}
          animate={{ scale: 1, opacity: 1, y: 0 }}
          exit={{ scale: 0.95, opacity: 0, y: 20 }}
          className="bg-white w-full max-w-lg rounded-[2.5rem] shadow-2xl overflow-hidden border border-gray-100"
        >
          {/* Header */}
          <div className="px-8 py-6 border-b border-gray-100 flex items-center justify-between bg-purple-50/50">
            <div className="flex items-center gap-3">
              <div className="w-10 h-10 bg-purple-100 rounded-2xl flex items-center justify-center text-purple-600">
                <FileText className="w-5 h-5" />
              </div>
              <div>
                <h3 className="text-lg font-black text-gray-900 uppercase tracking-tight">Ocorrência da Venda</h3>
                <p className="text-[10px] font-bold text-purple-600 uppercase tracking-widest">
                  Venda #{(sale.saleNumber || 0).toString().padStart(4, '0')} • {sale.customer}
                </p>
              </div>
            </div>
            <button 
              type="button"
              onClick={onClose}
              className="p-2 hover:bg-white rounded-xl transition-all text-gray-400 hover:text-gray-900 border border-transparent hover:border-gray-100 shadow-sm"
            >
              <X className="w-5 h-5" />
            </button>
          </div>

          <div className="p-8 space-y-6">
            <div className="space-y-1.5">
              <label className="text-[10px] font-black text-gray-400 uppercase tracking-widest flex items-center gap-2">
                <FileText className="w-3 h-3" /> Relatório do Caso / Detalhes do ocorrido
              </label>
              <textarea 
                value={text}
                onChange={(e) => setText(e.target.value)}
                placeholder="Insira detalhes sobre qualquer problema, pendência, anotação ou caso especial desta venda..."
                className="w-full px-5 py-4 bg-gray-50 border border-gray-100 rounded-2xl text-sm font-medium focus:border-purple-500 focus:bg-white outline-none transition-all min-h-[140px] resize-none text-gray-900"
              />
              <p className="text-[9px] font-bold text-gray-400 uppercase tracking-wider mt-1 flex items-center gap-1">
                <AlertCircle className="w-3 h-3 text-purple-400" />
                Ao salvar, a venda receberá a cor roxa clara no painel para fácil rastreamento.
              </p>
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
              onClick={() => onConfirm(text)}
              disabled={loading}
              className="px-8 py-4 bg-purple-600 hover:bg-purple-700 text-white rounded-2xl text-[10px] font-black uppercase tracking-widest shadow-lg shadow-purple-600/20 active:scale-95 transition-all flex items-center gap-2 disabled:opacity-50 disabled:cursor-not-allowed"
            >
              {loading ? (
                <>
                  <div className="w-3 h-3 border-2 border-white/30 border-t-white rounded-full animate-spin" />
                  Salvando...
                </>
              ) : (
                <>
                  <CheckCircle2 className="w-4 h-4" />
                  Salvar Ocorrência
                </>
              )}
            </button>
          </div>
        </motion.div>
      </motion.div>
    </AnimatePresence>
  );
};

export default OccurrenceModal;
