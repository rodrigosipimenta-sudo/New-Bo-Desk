import React, { useState } from 'react';
import { motion, AnimatePresence } from 'motion/react';
import { X, Save, Shield, Globe, ExternalLink, RefreshCw } from 'lucide-react';
import { cn } from '../lib/utils';

interface MlConfigModalProps {
  isOpen: boolean;
  onClose: () => void;
  config: any;
  onSave: (config: any) => Promise<void>;
}

const MlConfigModal: React.FC<MlConfigModalProps> = ({ isOpen, onClose, config, onSave }) => {
  const [formData, setFormData] = useState({
    sellerId: config?.sellerId || '',
    appId: config?.appId || '',
    clientSecret: config?.clientSecret || '',
    accessToken: config?.accessToken || '',
    refreshToken: config?.refreshToken || '',
    defaultBranch: config?.defaultBranch || 'Desk On Click',
  });

  const handleSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    onSave(formData);
  };

  return (
    <AnimatePresence>
      {isOpen && (
        <div className="fixed inset-0 z-[100] flex items-center justify-center p-4 bg-black/50 backdrop-blur-sm">
          <motion.div
            initial={{ opacity: 0, scale: 0.9, y: 20 }}
            animate={{ opacity: 1, scale: 1, y: 0 }}
            exit={{ opacity: 0, scale: 0.9, y: 20 }}
            className="bg-white rounded-[2.5rem] shadow-2xl w-full max-w-2xl overflow-hidden border border-gray-100"
          >
            <div className="p-8 bg-[#FFE600] flex items-center justify-between">
              <div className="flex items-center gap-4">
                <div className="w-12 h-12 bg-white rounded-2xl flex items-center justify-center shadow-inner">
                  <img 
                    src="https://http2.mlstatic.com/static/org-img/homes/mercado-libre-icon.png" 
                    alt="Mercado Livre" 
                    className="w-8 h-8 object-contain"
                  />
                </div>
                <div>
                  <h3 className="text-xl font-black text-gray-900 uppercase tracking-tight">CONFIGURAR MERCADO LIVRE</h3>
                  <p className="text-[10px] font-bold text-gray-600 uppercase tracking-widest mt-0.5">Sincronização de Vendas e Estoque</p>
                </div>
              </div>
              <button 
                onClick={onClose}
                className="p-2 bg-black/5 text-gray-900 hover:bg-black/10 rounded-full transition-all"
              >
                <X className="w-5 h-5" />
              </button>
            </div>

            <form onSubmit={handleSubmit} className="p-8 space-y-8">
              <div className="bg-blue-50 p-6 rounded-3xl border border-blue-100 flex items-start gap-4">
                <div className="p-3 bg-white rounded-2xl shadow-sm text-blue-600">
                  <Shield className="w-6 h-6" />
                </div>
                <div>
                  <h4 className="text-sm font-black text-blue-900 uppercase tracking-tight mb-1">Como conectar?</h4>
                  <p className="text-[11px] text-blue-700/70 font-bold uppercase tracking-wider leading-relaxed">
                    Você precisará criar uma aplicação no <a href="https://developers.mercadolivre.com.br" target="_blank" className="text-blue-900 underline hover:no-underline">Portal de Desenvolvedores</a> para obter seu App ID e Client Secret.
                  </p>
                </div>
              </div>

              <div className="grid grid-cols-1 md:grid-cols-2 gap-6">
                <div className="space-y-2">
                  <label className="text-[10px] font-black text-gray-400 uppercase tracking-widest ml-1">Seller ID / User ID</label>
                  <input
                    type="text"
                    required
                    className="w-full px-5 py-4 bg-gray-50 border border-gray-100 rounded-2xl text-sm font-bold focus:ring-2 focus:ring-[#FFE600]/20 focus:border-[#FFE600] outline-none transition-all"
                    placeholder="Seu ID de Vendedor"
                    value={formData.sellerId}
                    onChange={(e) => setFormData({ ...formData, sellerId: e.target.value })}
                  />
                </div>

                <div className="space-y-2">
                  <label className="text-[10px] font-black text-gray-400 uppercase tracking-widest ml-1">App ID</label>
                  <input
                    type="text"
                    className="w-full px-5 py-4 bg-gray-50 border border-gray-100 rounded-2xl text-sm font-bold focus:ring-2 focus:ring-[#FFE600]/20 focus:border-[#FFE600] outline-none transition-all"
                    placeholder="APP_ID do Mercado Livre"
                    value={formData.appId}
                    onChange={(e) => setFormData({ ...formData, appId: e.target.value })}
                  />
                </div>

                <div className="space-y-2">
                  <label className="text-[10px] font-black text-gray-400 uppercase tracking-widest ml-1">Access Token</label>
                  <div className="relative">
                    <input
                      type="password"
                      className="w-full px-5 py-4 bg-gray-50 border border-gray-100 rounded-2xl text-sm font-bold focus:ring-2 focus:ring-[#FFE600]/20 focus:border-[#FFE600] outline-none transition-all pr-12"
                      placeholder="APP-USR-..."
                      value={formData.accessToken}
                      onChange={(e) => setFormData({ ...formData, accessToken: e.target.value })}
                    />
                    <div className="absolute right-4 top-1/2 -translate-y-1/2 p-2 bg-white rounded-lg border border-gray-100 shadow-sm">
                      <RefreshCw className="w-3 h-3 text-gray-400" />
                    </div>
                  </div>
                </div>

                <div className="space-y-2">
                  <label className="text-[10px] font-black text-gray-400 uppercase tracking-widest ml-1">Refresh Token</label>
                  <input
                    type="password"
                    className="w-full px-5 py-4 bg-gray-50 border border-gray-100 rounded-2xl text-sm font-bold focus:ring-2 focus:ring-[#FFE600]/20 focus:border-[#FFE600] outline-none transition-all"
                    placeholder="TG-..."
                    value={formData.refreshToken}
                    onChange={(e) => setFormData({ ...formData, refreshToken: e.target.value })}
                  />
                </div>

                <div className="space-y-2">
                  <label className="text-[10px] font-black text-gray-400 uppercase tracking-widest ml-1">Unidade Padrão para Estoque</label>
                  <select
                    className="w-full px-5 py-4 bg-gray-50 border border-gray-100 rounded-2xl text-sm font-bold focus:ring-2 focus:ring-[#FFE600]/20 focus:border-[#FFE600] outline-none transition-all appearance-none"
                    value={formData.defaultBranch}
                    onChange={(e) => setFormData({ ...formData, defaultBranch: e.target.value })}
                  >
                    <option value="Irmãos Pimenta">Irmãos Pimenta (Matriz)</option>
                    <option value="Desk On Click">Desk On Click (Filial)</option>
                  </select>
                </div>
              </div>

              <div className="pt-6 border-t border-gray-100 flex items-center justify-between font-bold">
                <div className="flex items-center gap-2 text-[10px] text-gray-400 uppercase tracking-widest">
                  <Globe className="w-3 h-3" />
                  Status da Conexão: <span className={formData.accessToken ? "text-green-600" : "text-amber-600"}>{formData.accessToken ? 'Ativo' : 'Pendente'}</span>
                </div>
                <div className="flex gap-4">
                  <button
                    type="button"
                    onClick={onClose}
                    className="px-8 py-4 text-[10px] font-black uppercase text-gray-400 hover:text-gray-600 tracking-[0.2em] transition-all"
                  >
                    Descartar
                  </button>
                  <button
                    type="submit"
                    className="px-8 py-4 bg-gray-900 text-white rounded-xl text-[10px] font-black uppercase tracking-[0.2em] shadow-xl hover:brightness-110 active:scale-95 transition-all flex items-center gap-3"
                  >
                    <Save className="w-4 h-4 text-[#FFE600]" />
                    Salvar Integração
                  </button>
                </div>
              </div>
            </form>
          </motion.div>
        </div>
      )}
    </AnimatePresence>
  );
};

export default MlConfigModal;
