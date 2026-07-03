import React, { useState, useEffect } from 'react';
import { 
  X, 
  Save, 
  Package, 
  User, 
  Building2, 
  MapPin, 
  Calculator, 
  Plus, 
  Trash2, 
  FileCheck,
  AlertCircle
} from 'lucide-react';
import { motion, AnimatePresence } from 'motion/react';
import { Sale, SaleItem } from '../types';
import { cn } from '../lib/utils';

interface NfeFormModalProps {
  sale: Sale;
  onClose: () => void;
  onSuccess: (nfeData: any) => void;
}

export default function NfeFormModal({ sale, onClose, onSuccess }: NfeFormModalProps) {
  const [activeTab, setActiveTab] = useState<'geral' | 'emitente' | 'destinatario' | 'produtos' | 'totais'>('geral');
  const [isSubmitting, setIsSubmitting] = useState(false);

  // Form State
  const [formData, setFormData] = useState({
    ide: {
      natOp: 'Venda de Mercadorias',
      serie: '1',
      nNF: sale.saleNumber.toString(),
      dhEmi: new Date().toISOString().split('T')[0],
      tpNF: '1', // 1=Saída
      idDest: '1', // 1=Interna
      tpAmb: '2', // 2=Homologação
      finNFe: '1', // 1=Normal
    },
    emit: {
      CNPJ: '39.985.001/0001-78',
      xNome: 'Irmãos Pimenta Stock Ltda',
      IE: '123456789',
      CRT: '1', // 1=Simples Nacional
      address: {
        xLgr: 'Rua Exemplo',
        nro: '100',
        xBairro: 'Centro',
        cMun: '3550308',
        xMun: 'SÃO PAULO',
        UF: 'SP',
        CEP: '01001000'
      }
    },
    dest: {
      xNome: sale.customer || '',
      CPF_CNPJ: '',
      IE: '',
      indIEDest: '9', // 9=Não Contribuinte
      email: '',
      address: {
        xLgr: '',
        nro: '',
        xBairro: '',
        cMun: '',
        xMun: '',
        UF: '',
        CEP: ''
      }
    },
    items: sale.items.map((item, idx) => ({
      nItem: idx + 1,
      cProd: item.sku || '001',
      xProd: item.description || '',
      NCM: '84818099',
      CFOP: '5404',
      uCom: 'UN',
      qCom: item.quantity,
      vUnCom: item.unitPrice,
      vProd: item.totalPrice,
      imposto: {
        CSOSN: '102', // Tributada pelo Simples Nacional sem permissão de crédito
        vBC: 0,
        pICMS: 0,
        vICMS: 0,
      }
    })),
    total: {
      vBC: 0,
      vICMS: 0,
      vProd: sale.subtotal,
      vNF: sale.total,
    }
  });

  const handleInputChange = (section: string, field: string, value: any, subSection?: string) => {
    setFormData(prev => {
      const newState = { ...prev } as any;
      if (subSection) {
        newState[section][subSection][field] = value;
      } else {
        newState[section][field] = value;
      }
      return newState;
    });
  };

  const handleItemChange = (idx: number, field: string, value: any) => {
    const newItems = [...formData.items];
    (newItems[idx] as any)[field] = value;
    
    // Recalculate totals for this item
    if (field === 'qCom' || field === 'vUnCom') {
      newItems[idx].vProd = newItems[idx].qCom * newItems[idx].vUnCom;
      newItems[idx].imposto.vBC = newItems[idx].vProd;
      newItems[idx].imposto.vICMS = newItems[idx].imposto.vBC * (newItems[idx].imposto.pICMS / 100);
    }
    
    setFormData(prev => ({ ...prev, items: newItems }));
  };

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setIsSubmitting(true);
    
    // Simulating API call
    setTimeout(() => {
      onSuccess(formData);
      setIsSubmitting(false);
      onClose();
    }, 1500);
  };

  const tabs = [
    { id: 'geral', label: 'Geral', icon: FileCheck },
    { id: 'emitente', label: 'Emitente', icon: Building2 },
    { id: 'destinatario', label: 'Destinatário', icon: User },
    { id: 'produtos', label: 'Produtos', icon: Package },
    { id: 'totais', label: 'Totais', icon: Calculator },
  ];

  return (
    <div className="fixed inset-0 z-[60] flex items-center justify-center p-4 md:p-8 bg-black/60 backdrop-blur-sm">
      <motion.div
        initial={{ opacity: 0, scale: 0.95, y: 20 }}
        animate={{ opacity: 1, scale: 1, y: 0 }}
        className="bg-white w-full max-w-5xl h-[90vh] rounded-[3rem] shadow-2xl overflow-hidden flex flex-col"
      >
        {/* Header */}
        <div className="px-10 py-8 border-b border-gray-100 flex items-center justify-between bg-gray-50/50">
          <div>
            <div className="flex items-center gap-2 mb-2">
              <span className="bg-accent/10 text-accent text-[10px] font-black px-3 py-1 rounded-full uppercase tracking-widest">NF-e Mod: 55</span>
              <span className="text-gray-400 text-[10px] font-bold uppercase tracking-widest">Série {formData.ide.serie} • Nº {formData.ide.nNF}</span>
            </div>
            <h2 className="text-2xl font-black text-gray-900 tracking-tight">Emissão Real de Nota Fiscal</h2>
          </div>
          <button
            onClick={onClose}
            className="p-4 bg-white hover:bg-rose-50 text-gray-400 hover:text-rose-500 rounded-2xl transition-all shadow-sm border border-gray-100"
          >
            <X className="w-5 h-5" />
          </button>
        </div>

        {/* Tab Navigation */}
        <div className="px-10 py-4 border-b border-gray-100 flex items-center gap-2 overflow-x-auto no-scrollbar">
          {tabs.map((tab) => (
            <button
              key={tab.id}
              onClick={() => setActiveTab(tab.id as any)}
              className={cn(
                "flex items-center gap-3 px-6 py-3 rounded-2xl text-[10px] font-black uppercase tracking-widest transition-all whitespace-nowrap",
                activeTab === tab.id 
                  ? "bg-accent text-white shadow-lg shadow-accent/20" 
                  : "text-gray-400 hover:bg-gray-50 hover:text-gray-600"
              )}
            >
              <tab.icon className={cn("w-4 h-4", activeTab === tab.id ? "text-white" : "text-gray-400")} />
              {tab.label}
            </button>
          ))}
        </div>

        {/* Content */}
        <div className="flex-1 overflow-y-auto p-10 bg-white">
          <form id="nfe-form" onSubmit={handleSubmit} className="space-y-10">
            
            {/* TABS CONTENT */}
            {activeTab === 'geral' && (
              <div className="grid grid-cols-1 md:grid-cols-2 gap-8 animate-in fade-in slide-in-from-bottom-4">
                <div className="space-y-6">
                  <h3 className="text-sm font-black text-gray-900 uppercase tracking-widest border-l-4 border-accent pl-4">Identificação</h3>
                  <div className="grid grid-cols-2 gap-4">
                    <div>
                      <label className="block text-[10px] font-black text-gray-400 uppercase tracking-[0.2em] mb-2 ml-1">Natureza Operação</label>
                      <input 
                        className="w-full bg-gray-50 border-none rounded-2xl px-5 py-3 text-sm font-bold focus:ring-2 focus:ring-accent outline-none"
                        value={formData.ide.natOp}
                        onChange={(e) => handleInputChange('ide', 'natOp', e.target.value)}
                      />
                    </div>
                    <div>
                      <label className="block text-[10px] font-black text-gray-400 uppercase tracking-[0.2em] mb-2 ml-1">Tipo Ambiante</label>
                      <select 
                        className="w-full bg-gray-50 border-none rounded-2xl px-5 py-3 text-sm font-bold focus:ring-2 focus:ring-accent outline-none"
                        value={formData.ide.tpAmb}
                        onChange={(e) => handleInputChange('ide', 'tpAmb', e.target.value)}
                      >
                        <option value="2">Homologação (Teste)</option>
                        <option value="1">Produção (Real)</option>
                      </select>
                    </div>
                  </div>
                  <div className="grid grid-cols-3 gap-4">
                    <div>
                      <label className="block text-[10px] font-black text-gray-400 uppercase tracking-[0.2em] mb-2 ml-1">Série</label>
                      <input 
                        className="w-full bg-gray-50 border-none rounded-2xl px-5 py-3 text-sm font-bold focus:ring-2 focus:ring-accent outline-none font-mono"
                        value={formData.ide.serie}
                        onChange={(e) => handleInputChange('ide', 'serie', e.target.value)}
                      />
                    </div>
                    <div>
                      <label className="block text-[10px] font-black text-gray-400 uppercase tracking-[0.2em] mb-2 ml-1">Número</label>
                      <input 
                        className="w-full bg-gray-50 border-none rounded-2xl px-5 py-3 text-sm font-bold focus:ring-2 focus:ring-accent outline-none font-mono"
                        value={formData.ide.nNF}
                        onChange={(e) => handleInputChange('ide', 'nNF', e.target.value)}
                      />
                    </div>
                    <div>
                      <label className="block text-[10px] font-black text-gray-400 uppercase tracking-[0.2em] mb-2 ml-1">Finalidade</label>
                      <select 
                        className="w-full bg-gray-50 border-none rounded-2xl px-5 py-3 text-sm font-bold focus:ring-2 focus:ring-accent outline-none"
                        value={formData.ide.finNFe}
                        onChange={(e) => handleInputChange('ide', 'finNFe', e.target.value)}
                      >
                        <option value="1">1 - Normal</option>
                        <option value="2">2 - Complementar</option>
                        <option value="3">3 - Ajuste</option>
                        <option value="4">4 - Devolução</option>
                      </select>
                    </div>
                  </div>
                </div>

                <div className="bg-amber-50 rounded-[2rem] p-8 border border-amber-100">
                  <div className="flex gap-4 mb-4">
                    <AlertCircle className="w-6 h-6 text-amber-500 shrink-0" />
                    <div>
                      <h4 className="text-sm font-black text-amber-900 uppercase tracking-widest mb-1">Nota de Simulação</h4>
                      <p className="text-[11px] text-amber-800 font-medium leading-relaxed">
                        Os campos abaixo estão pré-preenchidos com os dados da Venda #{sale.saleNumber}. 
                        Certifique-se de conferir os impostos e NCM de cada item antes de transmitir.
                      </p>
                    </div>
                  </div>
                  <div className="space-y-4">
                    <div className="flex items-center justify-between p-4 bg-white/50 rounded-2xl">
                      <span className="text-[10px] font-black text-amber-900 uppercase">Valor Total do Pedido</span>
                      <span className="text-sm font-black text-amber-900">R$ {sale.total.toLocaleString('pt-BR', { minimumFractionDigits: 2 })}</span>
                    </div>
                  </div>
                </div>
              </div>
            )}

            {activeTab === 'emitente' && (
              <div className="space-y-8 animate-in fade-in slide-in-from-bottom-4">
                <div className="grid grid-cols-1 md:grid-cols-2 gap-8">
                  <div className="space-y-6">
                    <h3 className="text-sm font-black text-gray-900 uppercase tracking-widest border-l-4 border-accent pl-4">Dados Básicos</h3>
                    <div>
                      <label className="block text-[10px] font-black text-gray-400 uppercase tracking-[0.2em] mb-2 ml-1">Razão Social</label>
                      <input 
                        className="w-full bg-gray-50 border-none rounded-2xl px-5 py-3 text-sm font-bold focus:ring-2 focus:ring-accent outline-none"
                        value={formData.emit.xNome}
                        onChange={(e) => handleInputChange('emit', 'xNome', e.target.value)}
                      />
                    </div>
                    <div className="grid grid-cols-2 gap-4">
                      <div>
                        <label className="block text-[10px] font-black text-gray-400 uppercase tracking-[0.2em] mb-2 ml-1">CNPJ</label>
                        <input 
                          className="w-full bg-gray-50 border-none rounded-2xl px-5 py-3 text-sm font-bold focus:ring-2 focus:ring-accent outline-none font-mono"
                          value={formData.emit.CNPJ}
                          onChange={(e) => handleInputChange('emit', 'CNPJ', e.target.value)}
                        />
                      </div>
                      <div>
                        <label className="block text-[10px] font-black text-gray-400 uppercase tracking-[0.2em] mb-2 ml-1">IE</label>
                        <input 
                          className="w-full bg-gray-50 border-none rounded-2xl px-5 py-3 text-sm font-bold focus:ring-2 focus:ring-accent outline-none font-mono"
                          value={formData.emit.IE}
                          onChange={(e) => handleInputChange('emit', 'IE', e.target.value)}
                        />
                      </div>
                    </div>
                  </div>
                  <div className="space-y-6">
                    <h3 className="text-sm font-black text-gray-900 uppercase tracking-widest border-l-4 border-accent pl-4">Endereço</h3>
                    <div>
                      <label className="block text-[10px] font-black text-gray-400 uppercase tracking-[0.2em] mb-2 ml-1">Logradouro / Número</label>
                      <div className="flex gap-4">
                        <input 
                          className="flex-[3] bg-gray-50 border-none rounded-2xl px-5 py-3 text-sm font-bold focus:ring-2 focus:ring-accent outline-none"
                          value={formData.emit.address.xLgr}
                          onChange={(e) => handleInputChange('emit', 'xLgr', e.target.value, 'address')}
                        />
                        <input 
                          className="flex-1 bg-gray-50 border-none rounded-2xl px-5 py-3 text-sm font-bold focus:ring-2 focus:ring-accent outline-none"
                          value={formData.emit.address.nro}
                          onChange={(e) => handleInputChange('emit', 'nro', e.target.value, 'address')}
                        />
                      </div>
                    </div>
                    <div className="grid grid-cols-2 gap-4">
                      <div>
                        <label className="block text-[10px] font-black text-gray-400 uppercase tracking-[0.2em] mb-2 ml-1">Município</label>
                        <input 
                          className="w-full bg-gray-50 border-none rounded-2xl px-5 py-3 text-sm font-bold focus:ring-2 focus:ring-accent outline-none"
                          value={formData.emit.address.xMun}
                          onChange={(e) => handleInputChange('emit', 'xMun', e.target.value, 'address')}
                        />
                      </div>
                      <div>
                        <label className="block text-[10px] font-black text-gray-400 uppercase tracking-[0.2em] mb-2 ml-1">UF</label>
                        <input 
                          className="w-full bg-gray-50 border-none rounded-2xl px-5 py-3 text-sm font-bold focus:ring-2 focus:ring-accent outline-none"
                          value={formData.emit.address.UF}
                          onChange={(e) => handleInputChange('emit', 'UF', e.target.value, 'address')}
                        />
                      </div>
                    </div>
                  </div>
                </div>
              </div>
            )}

            {activeTab === 'destinatario' && (
              <div className="space-y-8 animate-in fade-in slide-in-from-bottom-4">
                <div className="grid grid-cols-1 md:grid-cols-2 gap-8">
                  <div className="space-y-6">
                    <h3 className="text-sm font-black text-gray-900 uppercase tracking-widest border-l-4 border-accent pl-4">Dados do Cliente</h3>
                    <div>
                      <label className="block text-[10px] font-black text-gray-400 uppercase tracking-[0.2em] mb-2 ml-1">Nome / Razão Social</label>
                      <input 
                        className="w-full bg-gray-50 border-none rounded-2xl px-5 py-3 text-sm font-bold focus:ring-2 focus:ring-accent outline-none"
                        value={formData.dest.xNome}
                        onChange={(e) => handleInputChange('dest', 'xNome', e.target.value)}
                      />
                    </div>
                    <div className="grid grid-cols-2 gap-4">
                      <div>
                        <label className="block text-[10px] font-black text-gray-400 uppercase tracking-[0.2em] mb-2 ml-1">CPF / CNPJ</label>
                        <input 
                          className="w-full bg-gray-50 border-none rounded-2xl px-5 py-3 text-sm font-bold focus:ring-2 focus:ring-accent outline-none font-mono"
                          value={formData.dest.CPF_CNPJ}
                          placeholder="00.000.000/0000-00"
                          onChange={(e) => handleInputChange('dest', 'CPF_CNPJ', e.target.value)}
                        />
                      </div>
                      <div>
                        <label className="block text-[10px] font-black text-gray-400 uppercase tracking-[0.2em] mb-2 ml-1">Tipo Contribuinte</label>
                        <select 
                          className="w-full bg-gray-50 border-none rounded-2xl px-5 py-3 text-sm font-bold focus:ring-2 focus:ring-accent outline-none"
                          value={formData.dest.indIEDest}
                          onChange={(e) => handleInputChange('dest', 'indIEDest', e.target.value)}
                        >
                          <option value="1">1 - Contribuinte ICMS</option>
                          <option value="2">2 - Contribuinte Isento</option>
                          <option value="9">9 - Não Contribuinte</option>
                        </select>
                      </div>
                    </div>
                  </div>
                  <div className="space-y-6">
                    <h3 className="text-sm font-black text-gray-900 uppercase tracking-widest border-l-4 border-accent pl-4">Local de Entrega</h3>
                    <div className="grid grid-cols-2 gap-4">
                      <div className="col-span-2">
                        <label className="block text-[10px] font-black text-gray-400 uppercase tracking-[0.2em] mb-2 ml-1">CEP</label>
                        <input 
                          className="w-full bg-gray-50 border-none rounded-2xl px-5 py-3 text-sm font-bold focus:ring-2 focus:ring-accent outline-none font-mono"
                          value={formData.dest.address.CEP}
                          placeholder="00000-000"
                          onChange={(e) => handleInputChange('dest', 'CEP', e.target.value, 'address')}
                        />
                      </div>
                      <div className="col-span-2">
                        <label className="block text-[10px] font-black text-gray-400 uppercase tracking-[0.2em] mb-2 ml-1">Endereço</label>
                        <input 
                          className="w-full bg-gray-50 border-none rounded-2xl px-5 py-3 text-sm font-bold focus:ring-2 focus:ring-accent outline-none"
                          value={formData.dest.address.xLgr}
                          onChange={(e) => handleInputChange('dest', 'xLgr', e.target.value, 'address')}
                        />
                      </div>
                    </div>
                  </div>
                </div>
              </div>
            )}

            {activeTab === 'produtos' && (
              <div className="space-y-6 animate-in fade-in slide-in-from-bottom-4">
                <div className="flex items-center justify-between mb-2">
                   <h3 className="text-sm font-black text-gray-900 uppercase tracking-widest border-l-4 border-accent pl-4">Itens da Nota</h3>
                   <button type="button" className="text-accent text-[10px] font-black uppercase tracking-widest flex items-center gap-2 hover:underline">
                      <Plus className="w-4 h-4" /> Adicionar Item
                   </button>
                </div>
                
                <div className="overflow-x-auto">
                  <table className="w-full min-w-[1000px]">
                    <thead>
                      <tr className="bg-gray-50 rounded-2xl overflow-hidden">
                        <th className="py-4 px-6 text-left text-[10px] font-black text-gray-400 uppercase tracking-widest rounded-l-2xl">Item / DESC</th>
                        <th className="py-4 px-6 text-left text-[10px] font-black text-gray-400 uppercase tracking-widest">NCM</th>
                        <th className="py-4 px-6 text-left text-[10px] font-black text-gray-400 uppercase tracking-widest">CFOP</th>
                        <th className="py-4 px-6 text-left text-[10px] font-black text-gray-400 uppercase tracking-widest">QTD</th>
                        <th className="py-4 px-6 text-left text-[10px] font-black text-gray-400 uppercase tracking-widest">V. UN</th>
                        <th className="py-4 px-6 text-left text-[10px] font-black text-gray-400 uppercase tracking-widest">% ICMS</th>
                        <th className="py-4 px-6 text-left text-[10px] font-black text-gray-400 uppercase tracking-widest text-right rounded-r-2xl">Total</th>
                      </tr>
                    </thead>
                    <tbody className="divide-y divide-gray-50">
                      {formData.items.map((item, idx) => (
                        <tr key={idx} className="group">
                          <td className="py-5 px-6">
                            <div className="flex flex-col">
                              <span className="text-[10px] font-black text-accent uppercase mb-1">#{item.cProd}</span>
                              <input 
                                className="bg-transparent border-none p-0 text-xs font-bold text-gray-900 outline-none w-full"
                                value={item.xProd}
                                onChange={(e) => handleItemChange(idx, 'xProd', e.target.value)}
                              />
                            </div>
                          </td>
                          <td className="py-5 px-6">
                            <input 
                              className="bg-gray-50 border-none rounded-xl px-3 py-2 text-[10px] font-black text-gray-700 outline-none w-20"
                              value={item.NCM}
                              onChange={(e) => handleItemChange(idx, 'NCM', e.target.value)}
                            />
                          </td>
                          <td className="py-5 px-6">
                            <input 
                              className="bg-gray-50 border-none rounded-xl px-3 py-2 text-[10px] font-black text-gray-700 outline-none w-16"
                              value={item.CFOP}
                              onChange={(e) => handleItemChange(idx, 'CFOP', e.target.value)}
                            />
                          </td>
                          <td className="py-5 px-6">
                            <input 
                              type="number"
                              className="bg-gray-50 border-none rounded-xl px-3 py-2 text-[10px] font-black text-gray-700 outline-none w-16"
                              value={item.qCom}
                              onChange={(e) => handleItemChange(idx, 'qCom', parseFloat(e.target.value) || 0)}
                            />
                          </td>
                          <td className="py-5 px-6">
                            <input 
                              type="number"
                              className="bg-gray-50 border-none rounded-xl px-3 py-2 text-[10px] font-black text-gray-700 outline-none w-24"
                              value={item.vUnCom}
                              onChange={(e) => handleItemChange(idx, 'vUnCom', parseFloat(e.target.value) || 0)}
                            />
                          </td>
                          <td className="py-5 px-6">
                            <input 
                              type="number"
                              className="bg-gray-50 border-none rounded-xl px-3 py-2 text-[10px] font-black text-gray-700 outline-none w-16"
                              value={item.imposto.pICMS}
                              onChange={(e) => {
                                const newItems = [...formData.items];
                                newItems[idx].imposto.pICMS = parseFloat(e.target.value) || 0;
                                newItems[idx].imposto.vICMS = newItems[idx].imposto.vBC * (newItems[idx].imposto.pICMS / 100);
                                setFormData(prev => ({ ...prev, items: newItems }));
                              }}
                            />
                          </td>
                          <td className="py-5 px-6 text-right">
                            <span className="text-[11px] font-black text-gray-900">R$ {((item.vUnCom * item.qCom) || 0).toLocaleString('pt-BR', { minimumFractionDigits: 2 })}</span>
                          </td>
                        </tr>
                      ))}
                    </tbody>
                  </table>
                </div>
              </div>
            )}

            {activeTab === 'totais' && (
              <div className="space-y-8 animate-in fade-in slide-in-from-bottom-4">
                <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-4 gap-6">
                  <div className="bg-[#FAFBFC] p-8 rounded-[2.5rem] border border-gray-100">
                    <p className="text-[10px] font-black text-gray-400 uppercase tracking-widest mb-2">BC ICMS</p>
                    <p className="text-2xl font-black text-gray-900 tracking-tight">R$ {(formData.items.reduce((acc, i) => acc + (i.imposto?.vBC || 0), 0) || 0).toLocaleString('pt-BR', { minimumFractionDigits: 2 })}</p>
                  </div>
                  <div className="bg-[#FAFBFC] p-8 rounded-[2.5rem] border border-gray-100">
                    <p className="text-[10px] font-black text-gray-400 uppercase tracking-widest mb-2">Valor ICMS</p>
                    <p className="text-2xl font-black text-accent tracking-tight">R$ {(formData.items.reduce((acc, i) => acc + (i.imposto?.vICMS || 0), 0) || 0).toLocaleString('pt-BR', { minimumFractionDigits: 2 })}</p>
                  </div>
                  <div className="bg-[#FAFBFC] p-8 rounded-[2.5rem] border border-gray-100">
                    <p className="text-[10px] font-black text-gray-400 uppercase tracking-widest mb-2">Total Produtos</p>
                    <p className="text-2xl font-black text-gray-900 tracking-tight">R$ {(formData.items.reduce((acc, i) => acc + (i.vProd || 0), 0) || 0).toLocaleString('pt-BR', { minimumFractionDigits: 2 })}</p>
                  </div>
                  <div className="bg-emerald-500 p-8 rounded-[2.5rem] shadow-xl shadow-emerald-500/20">
                    <p className="text-[10px] font-black text-white/70 uppercase tracking-widest mb-2">Total da Nota</p>
                    <p className="text-2xl font-black text-white tracking-tight">R$ {(formData.items.reduce((acc, i) => acc + (i.vProd || 0), 0) || 0).toLocaleString('pt-BR', { minimumFractionDigits: 2 })}</p>
                  </div>
                </div>
              </div>
            )}

          </form>
        </div>

        {/* Footer */}
        <div className="px-10 py-8 border-t border-gray-100 bg-gray-50/50 flex items-center justify-between">
          <div className="flex items-center gap-6">
            <div className="flex flex-col">
              <span className="text-[10px] font-black text-gray-400 uppercase tracking-widest leading-none mb-1">Status Emissão</span>
              <div className="flex items-center gap-2">
                <div className="w-2 h-2 rounded-full bg-blue-500 animate-pulse" />
                <span className="text-xs font-black text-blue-600 uppercase">Aguardando Transmissão</span>
              </div>
            </div>
          </div>
          <div className="flex gap-4">
            <button
              type="button"
              onClick={onClose}
              className="px-8 py-4 bg-white border border-gray-200 text-gray-500 rounded-2xl font-black uppercase text-xs tracking-widest hover:bg-gray-100 transition-all active:scale-95"
            >
              Cancelar
            </button>
            <button
              form="nfe-form"
              type="submit"
              disabled={isSubmitting}
              className="px-10 py-4 bg-accent text-white rounded-2xl font-black uppercase text-xs tracking-[0.2em] shadow-xl shadow-accent/20 hover:brightness-110 transition-all active:scale-95 disabled:opacity-50 flex items-center gap-3"
            >
              {isSubmitting ? (
                <>
                  <div className="w-4 h-4 border-2 border-white/30 border-t-white rounded-full animate-spin" />
                  EMITINDO...
                </>
              ) : (
                <>
                  <Save className="w-4 h-4" />
                  CONFIRMAR DADOS E EMITIR
                </>
              )}
            </button>
          </div>
        </div>
      </motion.div>
    </div>
  );
}
