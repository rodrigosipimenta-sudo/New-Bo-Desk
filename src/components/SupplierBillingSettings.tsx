import React, { useState, useEffect } from 'react';
import { collection, query, onSnapshot, doc, setDoc, deleteDoc, serverTimestamp, getDocs, where, writeBatch } from 'firebase/firestore';
import { db } from '../lib/firebase';
import { SupplierBillingConfig } from '../types';
import { motion, AnimatePresence } from 'motion/react';
import { Plus, Trash2, Edit2, Save, X, Calendar, Clock, Building2, RefreshCw, CheckCircle, AlertCircle, FileText } from 'lucide-react';
import { cn } from '../lib/utils';

const DAYS_OF_WEEK = [
  'Domingo', 'Segunda', 'Terça', 'Quarta', 'Quinta', 'Sexta', 'Sábado'
];

const SupplierBillingSettings: React.FC = () => {
  const [configs, setConfigs] = useState<SupplierBillingConfig[]>([]);
  const [isModalOpen, setIsModalOpen] = useState(false);
  const [editingConfig, setEditingConfig] = useState<Partial<SupplierBillingConfig> | null>(null);
  const [loading, setLoading] = useState(true);

  const [termsInput, setTermsInput] = useState('');

  useEffect(() => {
    const q = query(collection(db, 'supplier_billing_configs'));
    const unsubscribe = onSnapshot(q, (snapshot) => {
      setConfigs(snapshot.docs.map(doc => ({ id: doc.id, ...doc.data() } as SupplierBillingConfig)));
      setLoading(false);
    }, (error) => {
      console.warn("SupplierBillingSettings onSnapshot error:", error);
      setLoading(false);
    });
    return () => unsubscribe();
  }, []);

  useEffect(() => {
    if (editingConfig?.paymentTerms) {
      setTermsInput(editingConfig.paymentTerms.join(', '));
    } else {
      setTermsInput('');
    }
  }, [editingConfig?.id, isModalOpen]);

  const handleSave = async () => {
    const terms = termsInput.split(',').map(s => parseInt(s.trim())).filter(n => !isNaN(n));
    if (!editingConfig?.supplierCnpj || editingConfig.closingDay === undefined || terms.length === 0 || !editingConfig.billingCycle) {
      alert("Preencha todos os campos obrigatórios.");
      return;
    }

    try {
      const normalizedCnpj = editingConfig.supplierCnpj.replace(/\D/g, '');
      const configId = editingConfig.id || normalizedCnpj;
      await setDoc(doc(db, 'supplier_billing_configs', configId), {
        ...editingConfig,
        supplierCnpj: normalizedCnpj,
        billingCycle: editingConfig.billingCycle,
        paymentTerms: terms,
        updatedAt: serverTimestamp()
      }, { merge: true });
      setIsModalOpen(false);
      setEditingConfig(null);
    } catch (e) {
      console.error("Error saving config:", e);
      alert("Erro ao salvar configuração.");
    }
  };

  const handleDelete = async (id: string) => {
    if (!confirm("Tem certeza que deseja excluir esta configuração?")) return;
    try {
      await deleteDoc(doc(db, 'supplier_billing_configs', id));
    } catch (e) {
      console.error("Error deleting config:", e);
    }
  };



  return (
    <div className="p-8 space-y-8">
      <div className="flex justify-between items-center">
        <div>
          <h1 className="text-4xl font-black text-gray-900 tracking-tight mb-2 uppercase">Regras de Faturamento</h1>
          <p className="text-sm font-bold text-gray-500 uppercase tracking-widest flex items-center gap-2">
            <Building2 className="w-4 h-4 text-accent" />
            Configuração de fechamento por fornecedor
          </p>
        </div>
        <button 
          onClick={() => {
            setEditingConfig({ closingDay: 5, paymentTerms: [28, 35, 42], billingCycle: 'weekly' });
            setIsModalOpen(true);
          }}
          className="bg-accent text-white px-6 py-3 rounded-2xl font-black text-[10px] uppercase tracking-widest flex items-center gap-2 hover:bg-accent/90 transition-all active:scale-95 shadow-lg shadow-accent/20"
        >
          <Plus className="w-4 h-4" />
          Nova Regra
        </button>
      </div>

      <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-6">
        {configs.map((config) => (
          <div key={config.id} className="bg-white p-8 rounded-[2rem] border border-gray-100 shadow-sm hover:shadow-md transition-all group">
            <div className="flex justify-between items-start mb-6">
              <div className="p-3 bg-gray-50 rounded-2xl text-gray-400 group-hover:text-accent group-hover:bg-accent/5 transition-colors">
                <Building2 className="w-6 h-6" />
              </div>
              <div className="flex gap-2 opacity-0 group-hover:opacity-100 transition-opacity">
                <button 
                   onClick={() => {
                     setEditingConfig({
                       billingCycle: 'weekly', // default for legacy
                       ...config
                     });
                     setIsModalOpen(true);
                   }}
                   className="p-2 text-gray-400 hover:text-accent hover:bg-accent/5 rounded-lg transition-all"
                >
                  <Edit2 className="w-4 h-4" />
                </button>
                <button 
                   onClick={() => handleDelete(config.id)}
                   className="p-2 text-gray-400 hover:text-rose-500 hover:bg-rose-50 rounded-lg transition-all"
                >
                  <Trash2 className="w-4 h-4" />
                </button>
              </div>
            </div>

            <h3 className="text-lg font-black text-gray-900 uppercase mb-1">{config.supplierName || 'CNPJ: ' + config.supplierCnpj}</h3>
            <p className="text-[10px] font-bold text-gray-400 uppercase tracking-widest mb-6">{config.supplierCnpj}</p>

            <div className="space-y-4">
              <div className="flex items-center justify-between p-4 bg-gray-50 rounded-2xl">
                <div className="flex items-center gap-3">
                  <Calendar className="w-4 h-4 text-gray-400" />
                  <span className="text-[10px] font-black text-gray-400 uppercase">Ciclo</span>
                </div>
                <span className="text-xs font-black text-accent uppercase">{(config.billingCycle || 'weekly') === 'weekly' ? 'Semanal' : 'Mensal'}</span>
              </div>

              <div className="flex items-center justify-between p-4 bg-gray-50 rounded-2xl">
                <div className="flex items-center gap-3">
                  <Clock className="w-4 h-4 text-gray-400" />
                  <span className="text-[10px] font-black text-gray-400 uppercase">Dia Fech.</span>
                </div>
                <span className="text-xs font-black text-gray-900 uppercase">
                  {(config.billingCycle || 'weekly') === 'weekly' ? DAYS_OF_WEEK[config.closingDay] : `Dia ${config.closingDay}`}
                </span>
              </div>

              <div className="flex items-center justify-between p-4 bg-gray-50 rounded-2xl">
                <div className="flex items-center gap-3">
                  <Clock className="w-4 h-4 text-gray-400" />
                  <span className="text-[10px] font-black text-gray-400 uppercase">Prazos</span>
                </div>
                <div className="flex gap-1">
                  {config.paymentTerms.map((term, i) => (
                    <span key={i} className="text-xs font-black text-accent">{term}{i < config.paymentTerms.length - 1 ? '/' : ''}</span>
                  ))}
                </div>
              </div>
            </div>
          </div>
        ))}
      </div>



      {configs.length === 0 && !loading && (
        <div className="bg-white p-20 rounded-[3rem] border border-gray-100 flex flex-col items-center gap-6 text-center">
          <div className="w-20 h-20 bg-gray-50 rounded-full flex items-center justify-center">
            <Building2 className="w-10 h-10 text-gray-200" />
          </div>
          <div>
            <h3 className="text-xl font-black text-gray-900 uppercase mb-2">Nenhuma regra definida</h3>
            <p className="text-xs font-bold text-gray-400 uppercase max-w-sm mx-auto">
              Configure regras de faturamento para automatizar os vencimentos das notas de entrada por fornecedor.
            </p>
          </div>
        </div>
      )}

      {/* Modal */}
      <AnimatePresence>
        {isModalOpen && (
          <div className="fixed inset-0 z-50 flex items-center justify-center p-4">
            <motion.div 
              initial={{ opacity: 0 }} 
              animate={{ opacity: 1 }} 
              exit={{ opacity: 0 }}
              onClick={() => setIsModalOpen(false)}
              className="absolute inset-0 bg-gray-900/40 backdrop-blur-sm"
            />
            <motion.div 
              initial={{ scale: 0.9, opacity: 0, y: 20 }}
              animate={{ scale: 1, opacity: 1, y: 0 }}
              exit={{ scale: 0.9, opacity: 0, y: 20 }}
              className="relative w-full max-w-lg bg-white rounded-[3rem] shadow-2xl overflow-hidden"
            >
              <div className="p-10">
                <h2 className="text-2xl font-black text-gray-900 uppercase tracking-tight mb-8">
                  {editingConfig?.id ? 'Editar Regra' : 'Nova Regra de Faturamento'}
                </h2>

                <div className="space-y-6">
                  <div className="grid grid-cols-2 gap-4">
                    <div>
                      <label className="text-[10px] font-black text-gray-400 uppercase tracking-widest mb-2 block">Fornecedor (CNPJ)</label>
                      <input 
                        type="text"
                        className="w-full px-6 py-4 bg-gray-50 border border-gray-100 rounded-2xl text-sm font-bold uppercase transition-all focus:border-accent outline-none"
                        placeholder="00.000.000/0000-00"
                        value={editingConfig?.supplierCnpj || ''}
                        onChange={(e) => setEditingConfig({ ...editingConfig, supplierCnpj: e.target.value })}
                      />
                    </div>

                    <div>
                      <label className="text-[10px] font-black text-gray-400 uppercase tracking-widest mb-2 block">Ciclo de Faturamento</label>
                      <select 
                        className="w-full px-6 py-4 bg-gray-50 border border-gray-100 rounded-2xl text-sm font-bold uppercase transition-all focus:border-accent outline-none"
                        value={editingConfig?.billingCycle || 'weekly'}
                        onChange={(e) => setEditingConfig({ ...editingConfig, billingCycle: e.target.value as 'weekly' | 'monthly' })}
                      >
                        <option value="weekly">Semanal</option>
                        <option value="monthly">Mensal</option>
                      </select>
                    </div>
                  </div>

                  <div>
                    <label className="text-[10px] font-black text-gray-400 uppercase tracking-widest mb-2 block">Nome do Fornecedor</label>
                    <input 
                      type="text"
                      className="w-full px-6 py-4 bg-gray-50 border border-gray-100 rounded-2xl text-sm font-bold uppercase transition-all focus:border-accent outline-none"
                      placeholder="Ex: NEW KAR"
                      value={editingConfig?.supplierName || ''}
                      onChange={(e) => setEditingConfig({ ...editingConfig, supplierName: e.target.value })}
                    />
                  </div>

                  <div>
                    <label className="text-[10px] font-black text-gray-400 uppercase tracking-widest mb-2 block">
                      {editingConfig?.billingCycle === 'monthly' ? 'Dia do Mês (Fechamento)' : 'Dia da Semana (Fechamento)'}
                    </label>
                    <select 
                      className="w-full px-6 py-4 bg-gray-50 border border-gray-100 rounded-2xl text-sm font-bold uppercase transition-all focus:border-accent outline-none"
                      value={editingConfig?.closingDay || 0}
                      onChange={(e) => setEditingConfig({ ...editingConfig, closingDay: parseInt(e.target.value) })}
                    >
                      {editingConfig?.billingCycle === 'monthly' ? (
                        Array.from({ length: 31 }, (_, i) => (
                          <option key={i + 1} value={i + 1}>Dia {i + 1}</option>
                        ))
                      ) : (
                        DAYS_OF_WEEK.map((day, i) => (
                          <option key={i} value={i}>{day}</option>
                        ))
                      )}
                    </select>
                  </div>

                  <div>
                    <label className="text-[10px] font-black text-gray-400 uppercase tracking-widest mb-2 block">Prazos de Pagamento (dias após fechamento)</label>
                    <input 
                      type="text"
                      className="w-full px-6 py-4 bg-gray-50 border border-gray-100 rounded-2xl text-sm font-bold uppercase transition-all focus:border-accent outline-none"
                      placeholder="Ex: 28, 35, 42"
                      value={termsInput}
                      onChange={(e) => setTermsInput(e.target.value)}
                    />
                  </div>
                </div>

                <div className="flex gap-4 mt-10">
                  <button 
                    onClick={() => setIsModalOpen(false)}
                    className="flex-1 px-8 py-4 rounded-2xl text-[10px] font-black uppercase tracking-widest text-gray-400 hover:bg-gray-50 transition-all"
                  >
                    Cancelar
                  </button>
                  <button 
                    onClick={handleSave}
                    className="flex-1 bg-accent text-white px-8 py-4 rounded-2xl text-[10px] font-black uppercase tracking-widest shadow-lg shadow-accent/20 hover:scale-[1.02] active:scale-95 transition-all flex items-center justify-center gap-2"
                  >
                    <Save className="w-4 h-4" />
                    Salvar Regra
                  </button>
                </div>
              </div>
            </motion.div>
          </div>
        )}
      </AnimatePresence>
    </div>
  );
};

export default SupplierBillingSettings;
