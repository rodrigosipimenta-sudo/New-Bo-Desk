import React from 'react';
import { motion, AnimatePresence } from 'motion/react';
import { X, AlertTriangle, Trash2, ShieldAlert } from 'lucide-react';

interface ClearSalesModalProps {
  isOpen: boolean;
  onClose: () => void;
  onConfirm: () => Promise<void>;
  isLoading: boolean;
}

const ClearSalesModal: React.FC<ClearSalesModalProps> = ({ isOpen, onClose, onConfirm, isLoading }) => {
  return (
    <AnimatePresence>
      {isOpen && (
        <div className="fixed inset-0 z-[120] flex items-center justify-center p-4 bg-black/60 backdrop-blur-md">
          <motion.div
            initial={{ opacity: 0, scale: 0.9, y: 20 }}
            animate={{ opacity: 1, scale: 1, y: 0 }}
            exit={{ opacity: 0, scale: 0.9, y: 20 }}
            className="bg-white rounded-[2.5rem] shadow-2xl w-full max-w-lg overflow-hidden border-4 border-red-500"
          >
            <div className="p-8 bg-red-500 flex items-center justify-between">
              <div className="flex items-center gap-4">
                <div className="w-12 h-12 bg-white rounded-2xl flex items-center justify-center shadow-inner text-red-500">
                  <ShieldAlert className="w-8 h-8" />
                </div>
                <div>
                  <h3 className="text-xl font-black text-white uppercase tracking-tight">ATENÇÃO CRÍTICA</h3>
                  <p className="text-[10px] font-bold text-red-100 uppercase tracking-widest mt-0.5">Ação Irreversível Detectada</p>
                </div>
              </div>
              <button 
                onClick={onClose}
                className="p-2 bg-white/10 text-white hover:bg-white/20 rounded-full transition-all"
              >
                <X className="w-5 h-5" />
              </button>
            </div>

            <div className="p-8 space-y-6">
              <div className="bg-red-50 p-6 rounded-3xl border border-red-100 flex items-start gap-4">
                <div className="p-3 bg-white rounded-2xl shadow-sm text-red-600">
                  <AlertTriangle className="w-6 h-6" />
                </div>
                <div>
                  <h4 className="text-sm font-black text-red-900 uppercase tracking-tight mb-1">Deseja apagar o histórico?</h4>
                  <p className="text-[11px] text-red-700/70 font-bold uppercase tracking-wider leading-relaxed">
                    Ao confirmar, TODAS as vendas serão excluídas permanentemente do banco de dados. O relatório será zerado e não há como recuperar esses dados.
                  </p>
                </div>
              </div>

              <div className="flex gap-4 pt-4 font-bold">
                <button
                  type="button"
                  onClick={onClose}
                  className="flex-1 py-4 bg-gray-100 text-gray-500 rounded-2xl text-[10px] font-black uppercase tracking-[0.2em] hover:bg-gray-200 transition-all active:scale-95"
                >
                  Cancelar
                </button>
                <button
                  onClick={onConfirm}
                  disabled={isLoading}
                  className="flex-[2] py-4 bg-red-600 text-white rounded-2xl text-[10px] font-black uppercase tracking-[0.2em] shadow-xl shadow-red-200 hover:bg-red-700 active:scale-95 transition-all flex items-center justify-center gap-3 disabled:opacity-50"
                >
                  {isLoading ? (
                    <div className="w-4 h-4 border-2 border-white/30 border-t-white rounded-full animate-spin" />
                  ) : (
                    <Trash2 className="w-4 h-4" />
                  )}
                  {isLoading ? 'Excluindo...' : 'Sim, Excluir Tudo'}
                </button>
              </div>
            </div>
          </motion.div>
        </div>
      )}
    </AnimatePresence>
  );
};

export default ClearSalesModal;
