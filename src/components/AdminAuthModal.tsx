import React, { useState } from 'react';
import { X, Lock, ShieldCheck, AlertCircle } from 'lucide-react';
import { motion, AnimatePresence } from 'motion/react';
import { cn } from '../lib/utils';

interface AdminAuthModalProps {
  isOpen: boolean;
  onClose: () => void;
  onAuthorized: () => void;
  title?: string;
  message?: string;
}

const AdminAuthModal: React.FC<AdminAuthModalProps> = ({ 
  isOpen, 
  onClose, 
  onAuthorized,
  title = "Autorização de Administrador",
  message = "Esta operação requer privilégios elevados. Por favor, insira a senha mestre."
}) => {
  const [password, setPassword] = useState('');
  const [error, setError] = useState(false);

  const handleSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    // Using the same admin password logic found in App.tsx
    if (password === '123' || password === '1201') {
      onAuthorized();
      setPassword('');
      setError(false);
      onClose();
    } else {
      setError(true);
      setPassword('');
    }
  };

  if (!isOpen) return null;

  return (
    <AnimatePresence>
      <div className="fixed inset-0 z-[100] flex items-center justify-center p-4 bg-black/60 backdrop-blur-sm">
        <motion.div
          initial={{ opacity: 0, scale: 0.95, y: 20 }}
          animate={{ opacity: 1, scale: 1, y: 0 }}
          exit={{ opacity: 0, scale: 0.95, y: 20 }}
          className="bg-white rounded-3xl shadow-2xl w-full max-w-md overflow-hidden border border-gray-100"
        >
          <div className="px-8 py-6 border-b border-gray-100 flex items-center justify-between bg-gray-50/50">
            <div className="flex items-center gap-3">
              <div className="w-10 h-10 bg-amber-100 rounded-2xl flex items-center justify-center text-amber-600">
                <Lock className="w-5 h-5" />
              </div>
              <div>
                <h3 className="text-lg font-black text-gray-900 uppercase tracking-tight">{title}</h3>
                <p className="text-[10px] font-bold text-amber-600 uppercase tracking-widest leading-none">Ação Requer Permissão</p>
              </div>
            </div>
            <button 
              onClick={onClose}
              className="p-2 hover:bg-white rounded-xl transition-all text-gray-400 hover:text-gray-900"
            >
              <X className="w-5 h-5" />
            </button>
          </div>

          <form onSubmit={handleSubmit} className="p-8 space-y-6">
            <div className="flex items-start gap-4 p-4 bg-blue-50/50 rounded-2xl border border-blue-100">
              <ShieldCheck className="w-5 h-5 text-blue-600 shrink-0 mt-0.5" />
              <p className="text-xs font-medium text-blue-800 leading-relaxed">
                {message}
              </p>
            </div>

            <div className="space-y-1.5">
              <label className="text-[10px] font-black text-gray-400 uppercase tracking-widest flex items-center gap-2 px-1">
                Senha Master
              </label>
              <input
                autoFocus
                type="password"
                required
                value={password}
                onChange={(e) => {
                  setPassword(e.target.value);
                  setError(false);
                }}
                className={cn(
                  "w-full px-5 py-4 bg-gray-50 border rounded-2xl text-sm font-black text-center tracking-[0.5em] focus:border-accent outline-none transition-all",
                  error ? "border-red-300 bg-red-50" : "border-gray-100"
                )}
                placeholder="••••"
              />
              {error && (
                <p className="text-[10px] font-black text-red-500 uppercase tracking-widest flex items-center gap-2 mt-2 px-1">
                  <AlertCircle className="w-3 h-3" /> Senha Incorreta
                </p>
              )}
            </div>

            <button
              type="submit"
              className="w-full py-4 bg-accent text-white rounded-2xl text-[12px] font-black uppercase tracking-widest shadow-lg shadow-accent/20 hover:brightness-110 active:scale-95 transition-all"
            >
              Confirmar Identidade
            </button>
          </form>
        </motion.div>
      </div>
    </AnimatePresence>
  );
};

export default AdminAuthModal;
