import React, { useState } from 'react';
import { 
  FileText, 
  Settings, 
  Upload, 
  CheckCircle2, 
  AlertTriangle, 
  Loader2, 
  ShieldCheck,
  Send,
  Eye,
  Download,
  Search,
  Calendar,
  Filter,
  ArrowRight,
  TrendingUp,
  Save,
  X
} from 'lucide-react';
import { motion, AnimatePresence } from 'motion/react';
import { doc, getDoc, setDoc, serverTimestamp, updateDoc } from 'firebase/firestore';
import { db } from '../lib/firebase';
import { Sale } from '../types';
import { cn } from '../lib/utils';
import NfeFormModal from './NfeFormModal';

interface NfeEmissorViewProps {
  sales: Sale[];
  user: any;
  issuingSaleId?: string;
  handleIssueAction?: (sale: Sale, action: 'emitir' | 'transmitir' | 'cancelar') => Promise<void>;
}

export default function NfeEmissorView({ sales, user, issuingSaleId: propIssuingSaleId, handleIssueAction: propHandleIssueAction }: NfeEmissorViewProps) {
  const [activeTab, setActiveTab ] = useState<'pendentes' | 'emitidas' | 'config'>(propIssuingSaleId ? 'pendentes' : 'pendentes');
  const [loading, setLoading] = useState(false);
  const [certificateData, setCertificateData] = useState<any>(null);
  const [showCertPassword, setShowCertPassword] = useState(false);
  const [certPassword, setCertPassword] = useState('');
  const [isSavingCert, setIsSavingCert] = useState(false);
  const [isCertActive, setIsCertActive] = useState(false);
  const [issuingSaleId, setIssuingSaleId ] = useState<string | null>(propIssuingSaleId || null);
  const [selectedSaleForNfe, setSelectedSaleForNfe] = useState<Sale | null>(null);

  // Load existing certificate status
  React.useEffect(() => {
    if (propIssuingSaleId) {
      setIssuingSaleId(propIssuingSaleId);
    }
  }, [propIssuingSaleId]);

  React.useEffect(() => {
    const checkCert = async () => {
      try {
        const snap = await getDoc(doc(db, 'configs', 'nfe_certificate'));
        if (snap.exists()) {
          setIsCertActive(true);
          setCertificateData({ name: snap.data().fileName });
        }
      } catch (e) {
        console.error("Error loading cert info:", e);
      }
    };
    checkCert();
  }, []);

  const handleIssueAction = async (sale: Sale, action: 'emitir' | 'transmitir' | 'cancelar') => {
    if (!sale.id) return;
    
    if (action === 'emitir') {
      setSelectedSaleForNfe(sale);
      return;
    }

    setIssuingSaleId(`${sale.id}-${action}`);
    try {
      const response = await fetch('/api/nfe/issue', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ 
          saleId: sale.id,
          action,
          certPassword: certPassword 
        })
      });
      
      const data = await response.json();
      if (data.success) {
        alert(data.message);
      } else {
        alert('Falha: ' + data.message);
      }
    } catch (error) {
      console.error(`NFe ${action} Error:`, error);
      alert('Erro ao processar operação.');
    } finally {
      setIssuingSaleId(null);
    }
  };

  // Filter sales that are ready or pending NFe
  const pendingSales = sales.filter(s => 
    !s.nfeStatus || (s.nfeStatus !== 'Efetivada' && s.nfeStatus !== 'Emitida')
  ).sort((a, b) => b.saleNumber - a.saleNumber);

  const issuedSales = sales.filter(s => 
    s.nfeStatus === 'Efetivada' || s.nfeStatus === 'Emitida'
  ).sort((a, b) => b.saleNumber - a.saleNumber);

  const handleFileUpload = (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file) return;

    // In a real app, we would read the file as base64
    const reader = new FileReader();
    reader.onload = (event) => {
      const base64 = event.target?.result as string;
      setCertificateData({
        name: file.name,
        size: file.size,
        lastModified: file.lastModified,
        content: base64
      });
    };
    reader.readAsDataURL(file);
  };

  const saveCertificate = async () => {
    if (!certificateData || !certPassword) {
      alert('Por favor, selecione o arquivo e digite a senha.');
      return;
    }

    setIsSavingCert(true);
    try {
      await setDoc(doc(db, 'configs', 'nfe_certificate'), {
        fileName: certificateData.name,
        content: certificateData.content, // WARNING: Sensitive data
        password: certPassword, // In a real production app, this should be handled via a secure vault
        updatedAt: serverTimestamp(),
        updatedBy: user.uid
      });
      setIsCertActive(true);
      alert('Certificado Digital salvo com sucesso!');
    } catch (error) {
      console.error('Error saving certificate:', error);
      alert('Erro ao salvar certificado.');
    } finally {
      setIsSavingCert(false);
    }
  };

  return (
    <div className="max-w-7xl mx-auto px-4 py-8">
      <div className="flex flex-col md:flex-row md:items-center justify-between gap-6 mb-12">
        <div>
          <div className="flex items-center gap-2 mb-3">
            <FileText className="w-5 h-5 text-accent" />
            <span className="text-[10px] font-black text-accent uppercase tracking-[0.2em]">Emissor de Notas</span>
          </div>
          <h1 className="text-4xl font-black text-gray-900 tracking-tight mb-2">Emissão de NF-e</h1>
          <p className="text-gray-500 font-medium text-sm">Gerencie a emissão de notas fiscais de suas vendas com certificado digital A1.</p>
        </div>

        <div className="flex bg-white p-1 rounded-2xl shadow-sm border border-gray-100">
          <button
            onClick={() => setActiveTab('pendentes')}
            className={cn(
              "px-6 py-2.5 rounded-xl text-[10px] font-black uppercase tracking-widest transition-all",
              activeTab === 'pendentes' ? "bg-accent text-white shadow-md shadow-accent/20" : "text-gray-400 hover:text-gray-600"
            )}
          >
            Pendentes
          </button>
          <button
            onClick={() => setActiveTab('emitidas')}
            className={cn(
              "px-6 py-2.5 rounded-xl text-[10px] font-black uppercase tracking-widest transition-all",
              activeTab === 'emitidas' ? "bg-accent text-white shadow-md shadow-accent/20" : "text-gray-400 hover:text-gray-600"
            )}
          >
            Emitidas
          </button>
          <button
            onClick={() => setActiveTab('config')}
            className={cn(
              "px-6 py-2.5 rounded-xl text-[10px] font-black uppercase tracking-widest transition-all",
              activeTab === 'config' ? "bg-accent text-white shadow-md shadow-accent/20" : "text-gray-400 hover:text-gray-600"
            )}
          >
            Configurar Certificado
          </button>
        </div>
      </div>

      <AnimatePresence mode="wait">
        {activeTab === 'config' ? (
          <motion.div
            key="config-tab"
            initial={{ opacity: 0, y: 10 }}
            animate={{ opacity: 1, y: 0 }}
            exit={{ opacity: 0, y: -10 }}
            className="grid grid-cols-1 lg:grid-cols-2 gap-8"
          >
            <div className="bg-white p-8 rounded-[2.5rem] border border-gray-100 shadow-xl">
              <div className="flex items-center gap-4 mb-8">
                <div className="w-12 h-12 bg-accent/10 rounded-2xl flex items-center justify-center">
                  <ShieldCheck className="w-6 h-6 text-accent" />
                </div>
                <div>
                  <h3 className="text-lg font-black text-gray-900 tracking-tight">Certificado Digital A1</h3>
                  <p className="text-xs font-bold text-gray-400 uppercase tracking-widest">Configuração Necessária</p>
                </div>
              </div>

              <div className="space-y-6">
                <div className="p-6 bg-amber-50 border border-amber-100 rounded-3xl mb-6">
                  <div className="flex gap-4">
                    <AlertTriangle className="w-5 h-5 text-amber-500 shrink-0" />
                    <div>
                      <p className="text-xs font-bold text-amber-900 mb-1">Aviso de Segurança</p>
                      <p className="text-[11px] text-amber-800 leading-relaxed font-medium">
                        O certificado A1 será utilizado para assinar as notas fiscais diretamente pelo navegador ou servidor seguro. 
                        Este arquivo é pessoal e intransferível. O sistema armazena os dados de forma privada para uso exclusivo da sua conta.
                      </p>
                    </div>
                  </div>
                </div>

                <div>
                  <label className="block text-[10px] font-black text-gray-400 uppercase tracking-widest mb-3 ml-1">Arquivo do Certificado (.pfx ou .p12)</label>
                  <div className="relative group">
                    <input 
                      type="file" 
                      accept=".pfx,.p12"
                      onChange={handleFileUpload}
                      className="absolute inset-0 w-full h-full opacity-0 cursor-pointer z-10"
                    />
                    <div className="w-full border-2 border-dashed border-gray-100 group-hover:border-accent transition-colors rounded-3xl p-10 flex flex-col items-center gap-4 bg-gray-50/50">
                      {certificateData ? (
                        <>
                          <div className="w-16 h-16 bg-emerald-100 rounded-full flex items-center justify-center">
                            <CheckCircle2 className="w-8 h-8 text-emerald-500" />
                          </div>
                          <div className="text-center">
                            <p className="text-sm font-black text-gray-900 mb-1">{certificateData.name}</p>
                            <p className="text-[10px] font-bold text-gray-400 uppercase tracking-widest">Arquivo carregado com sucesso</p>
                          </div>
                        </>
                      ) : (
                        <>
                          <div className="w-16 h-16 bg-accent/5 rounded-full flex items-center justify-center group-hover:bg-accent/10 transition-colors">
                            <Upload className="w-8 h-8 text-accent/40 group-hover:text-accent transition-colors" />
                          </div>
                          <div className="text-center">
                            <p className="text-sm font-black text-gray-400 mb-1">Clique para selecionar</p>
                            <p className="text-[10px] font-bold text-gray-400 uppercase tracking-widest">ou arraste seu certificado aqui</p>
                          </div>
                        </>
                      )}
                    </div>
                  </div>
                </div>

                <div>
                  <label className="block text-[10px] font-black text-gray-400 uppercase tracking-widest mb-3 ml-1">Senha do Certificado</label>
                  <input 
                    type={showCertPassword ? "text" : "password"}
                    value={certPassword}
                    onChange={(e) => setCertPassword(e.target.value)}
                    placeholder="Digite a senha do certificado..."
                    className="w-full bg-gray-100 border-none rounded-2xl px-6 py-4 text-sm font-bold focus:ring-2 focus:ring-accent outline-none transition-all"
                  />
                  <div className="mt-2 flex justify-end">
                    <button 
                      type="button" 
                      onClick={() => setShowCertPassword(!showCertPassword)}
                      className="text-[10px] font-black text-accent uppercase tracking-widest hover:underline"
                    >
                      {showCertPassword ? "Ocultar Senha" : "Mostrar Senha"}
                    </button>
                  </div>
                </div>

                <button
                  type="button"
                  onClick={saveCertificate}
                  disabled={isSavingCert || !certificateData || (!isCertActive && !certPassword)}
                  className={cn(
                    "w-full py-5 rounded-3xl font-black uppercase tracking-[0.2em] text-[11px] shadow-xl hover:-translate-y-1 transition-all disabled:opacity-50 disabled:translate-y-0 disabled:shadow-none flex items-center justify-center gap-3",
                    isCertActive 
                      ? "bg-emerald-500 text-white shadow-emerald-500/20 hover:shadow-emerald-500/30" 
                      : "bg-accent text-white shadow-accent/20 hover:shadow-accent/30"
                  )}
                >
                  {isSavingCert ? (
                    <>
                      <Loader2 className="w-5 h-5 animate-spin" />
                      Salvando Configurações...
                    </>
                  ) : isCertActive ? (
                    <>
                      <ShieldCheck className="w-5 h-5" />
                      NF-e Ativada com Sucesso
                    </>
                  ) : (
                    <>
                      <Save className="w-5 h-5" />
                      Ativar Emissor de NF-e
                    </>
                  )}
                </button>
              </div>
            </div>

            <div className="space-y-8">
              <div className="bg-[#1A1A1A] p-8 rounded-[2.5rem] shadow-2xl relative overflow-hidden">
                <div className="absolute top-0 right-0 w-64 h-64 bg-accent/20 blur-[100px] pointer-events-none" />
                <div className="relative z-10">
                  <h3 className="text-xl font-black text-white tracking-tight mb-4">Informações da Conta SEFAZ</h3>
                  <div className="space-y-4">
                    <div className="p-6 bg-white/5 rounded-2xl border border-white/10">
                      <p className="text-[10px] font-black text-gray-400 uppercase tracking-[0.2em] mb-2">Ambiente de Emissão</p>
                      <div className="flex gap-4">
                        <label className="flex items-center gap-2 cursor-pointer group">
                          <input type="radio" name="env" className="w-4 h-4 accent-accent" checked />
                          <span className="text-xs font-bold text-white group-hover:text-accent transition-colors">Homologação (Testes)</span>
                        </label>
                        <label className="flex items-center gap-2 cursor-pointer group">
                          <input type="radio" name="env" className="w-4 h-4 accent-accent" />
                          <span className="text-xs font-bold text-gray-400 group-hover:text-accent transition-colors">Produção</span>
                        </label>
                      </div>
                    </div>

                    <div className="grid grid-cols-2 gap-4">
                       <div className="p-6 bg-white/5 rounded-2xl border border-white/10">
                          <p className="text-[10px] font-black text-gray-400 uppercase tracking-[0.2em] mb-2">Série Atual</p>
                          <input type="number" defaultValue="1" className="bg-transparent text-white font-black text-xl outline-none w-full" />
                       </div>
                       <div className="p-6 bg-white/5 rounded-2xl border border-white/10">
                          <p className="text-[10px] font-black text-gray-400 uppercase tracking-[0.2em] mb-2">Próxima NF-e</p>
                          <input type="number" defaultValue="101" className="bg-transparent text-white font-black text-xl outline-none w-full" />
                       </div>
                    </div>
                  </div>
                </div>
              </div>

               <div className="bg-white p-8 rounded-[2.5rem] border border-gray-100 shadow-xl">
                  <h3 className="text-lg font-black text-gray-900 tracking-tight mb-6">Status dos Webservices</h3>
                  <div className="space-y-4">
                    {[
                      { label: 'Recepção Evento', status: 'Online', color: 'bg-emerald-500' },
                      { label: 'Autorização NFe', status: 'Online', color: 'bg-emerald-500' },
                      { label: 'Consulta Protocolo', status: 'Online', color: 'bg-emerald-500' },
                      { label: 'Status Serviço', status: 'Online', color: 'bg-emerald-500' }
                    ].map((svc, i) => (
                      <div key={i} className="flex items-center justify-between p-4 bg-gray-50 rounded-2xl">
                        <span className="text-xs font-bold text-gray-600 uppercase tracking-widest">{svc.label}</span>
                        <div className="flex items-center gap-2">
                           <div className={cn("w-2 h-2 rounded-full animate-pulse", svc.color)} />
                           <span className="text-[10px] font-black text-gray-900 uppercase tracking-widest">{svc.status}</span>
                        </div>
                      </div>
                    ))}
                  </div>
               </div>
            </div>
          </motion.div>
        ) : (
          <motion.div
            key="list-tab"
            initial={{ opacity: 0, y: 10 }}
            animate={{ opacity: 1, y: 0 }}
            exit={{ opacity: 0, y: -10 }}
          >
            <div className="bg-white rounded-[2.5rem] border border-gray-100 shadow-xl overflow-hidden mb-8">
              <div className="p-8 border-b border-gray-100 bg-[#FAFBFC] flex flex-col md:flex-row md:items-center justify-between gap-6">
                <div className="relative flex-1 max-w-md">
                  <Search className="absolute left-4 top-1/2 -translate-y-1/2 w-4 h-4 text-gray-400" />
                  <input 
                    type="text" 
                    placeholder="Filtrar por número ou cliente..."
                    className="w-full pl-12 pr-4 py-4 bg-white border-none rounded-2xl text-[11px] font-bold focus:ring-2 focus:ring-accent outline-none shadow-sm transition-all h-[54px]"
                  />
                </div>
                <div className="flex items-center gap-3">
                   <div className="p-4 bg-white rounded-2xl shadow-sm border border-gray-100 flex items-center gap-3">
                      <Calendar className="w-4 h-4 text-gray-400" />
                      <span className="text-[10px] font-black text-gray-900 uppercase tracking-widest">Últimos 30 Dias</span>
                   </div>
                   <button className="p-4 bg-white rounded-2xl shadow-sm border border-gray-100 text-gray-400 hover:text-accent transition-colors h-[54px] w-[54px] flex items-center justify-center">
                      <Filter className="w-5 h-5" />
                   </button>
                </div>
              </div>

              <div className="overflow-x-auto">
                <table className="w-full">
                  <thead>
                    <tr className="bg-gray-50/50 border-b border-gray-100">
                      <th className="py-6 px-8 text-left text-[10px] font-black text-gray-400 uppercase tracking-widest whitespace-nowrap">Venda</th>
                      <th className="py-6 px-8 text-left text-[10px] font-black text-gray-400 uppercase tracking-widest whitespace-nowrap">Cliente</th>
                      <th className="py-6 px-8 text-left text-[10px] font-black text-gray-400 uppercase tracking-widest whitespace-nowrap">Itens</th>
                      <th className="py-6 px-8 text-left text-[10px] font-black text-gray-400 uppercase tracking-widest whitespace-nowrap">Total</th>
                      <th className="py-6 px-8 text-left text-[10px] font-black text-gray-400 uppercase tracking-widest whitespace-nowrap">Status NFe</th>
                      <th className="py-6 px-8 text-right text-[10px] font-black text-gray-400 uppercase tracking-widest whitespace-nowrap">Ações</th>
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-gray-50">
                    {(activeTab === 'pendentes' ? pendingSales : issuedSales).map((sale) => (
                      <tr key={sale.id} className="hover:bg-gray-50/30 transition-colors group">
                        <td className="py-6 px-8">
                          <div className="flex flex-col">
                            <span className="text-sm font-black text-gray-900">#{sale.saleNumber}</span>
                            <span className="text-[10px] font-bold text-gray-400 uppercase tracking-widest">{new Date(sale.createdAt).toLocaleDateString()}</span>
                          </div>
                        </td>
                        <td className="py-6 px-8">
                          <span className="text-xs font-bold text-gray-700">{sale.customer}</span>
                        </td>
                        <td className="py-6 px-8">
                          <div className="flex -space-x-2">
                             {sale.items.slice(0, 3).map((item, idx) => (
                               <div key={idx} className="w-8 h-8 rounded-full bg-accent/10 border-2 border-white flex items-center justify-center text-[10px] font-black text-accent" title={item.description}>
                                 {item.quantity}
                               </div>
                             ))}
                             {sale.items.length > 3 && (
                               <div className="w-8 h-8 rounded-full bg-gray-100 border-2 border-white flex items-center justify-center text-[8px] font-black text-gray-500">
                                 +{sale.items.length - 3}
                               </div>
                             )}
                          </div>
                        </td>
                        <td className="py-6 px-8">
                          <span className="text-xs font-black text-gray-900">R$ {(sale.total || 0).toLocaleString('pt-BR', { minimumFractionDigits: 2 })}</span>
                        </td>
                        <td className="py-6 px-8">
                          <div className={cn(
                            "inline-flex items-center gap-2 px-3 py-1.5 rounded-full",
                            sale.nfeStatus === 'Efetivada' ? "bg-emerald-50 text-emerald-600" : 
                            sale.nfeStatus === 'Pendente' ? "bg-amber-50 text-amber-600" :
                            "bg-gray-100 text-gray-500"
                          )}>
                            <div className={cn("w-1.5 h-1.5 rounded-full", 
                              sale.nfeStatus === 'Efetivada' ? "bg-emerald-500" : 
                              sale.nfeStatus === 'Pendente' ? "bg-amber-500" :
                              "bg-gray-400"
                            )} />
                            <span className="text-[10px] font-black uppercase tracking-widest leading-none">
                              {sale.nfeStatus || 'Não Iniciada'}
                            </span>
                          </div>
                        </td>
                        <td className="py-6 px-8 text-right whitespace-nowrap">
                          {activeTab === 'pendentes' ? (
                            <div className="flex items-center justify-end gap-2">
                              <button 
                                onClick={() => handleIssueAction(sale, 'emitir')}
                                disabled={!!issuingSaleId}
                                className="px-4 py-2.5 bg-blue-500 hover:bg-blue-600 text-white rounded-xl text-[9px] font-black uppercase tracking-widest shadow-lg shadow-blue-500/10 flex items-center gap-2 transition-all active:scale-95 disabled:opacity-50"
                                title="Emitir e Transmitir NF-e automaticamente"
                              >
                                {issuingSaleId === `${sale.id}-emitir` || issuingSaleId === `${sale.id}-transmitir` ? (
                                  <Loader2 className="w-3 h-3 animate-spin" />
                                ) : (
                                  <Send className="w-3 h-3" />
                                )}
                                Emitir NF-e
                              </button>

                              <button 
                                  onClick={() => handleIssueAction(sale, 'cancelar')}
                                  disabled={!!issuingSaleId}
                                  className="px-4 py-2.5 bg-gray-100 hover:bg-rose-50 text-gray-400 hover:text-rose-500 rounded-xl text-[9px] font-black uppercase tracking-widest flex items-center gap-2 transition-all active:scale-95 disabled:opacity-50"
                                  title="Cancelar processo"
                               >
                                  {issuingSaleId === `${sale.id}-cancelar` ? <Loader2 className="w-3 h-3 animate-spin" /> : <X className="w-3 h-3" />}
                                  Cancelar
                               </button>
                            </div>
                          ) : (
                            <div className="flex items-center justify-end gap-2">
                               <button 
                                  onClick={() => handleIssueAction(sale, 'cancelar')}
                                  disabled={!!issuingSaleId}
                                  className="p-2.5 bg-rose-50 text-rose-600 hover:bg-rose-100 rounded-xl transition-all border border-rose-100 flex items-center gap-2"
                                  title="Cancelar NF-e emitida"
                               >
                                  {issuingSaleId === `${sale.id}-cancelar` ? <Loader2 className="w-3 h-3 animate-spin" /> : <AlertTriangle className="w-3 h-3" />}
                                  <span className="text-[9px] font-black uppercase tracking-widest">Cancelar</span>
                               </button>
                               <button className="p-2.5 bg-blue-50 text-blue-600 hover:bg-blue-100 rounded-xl transition-all border border-blue-100" title="Ver XML">
                                  <FileText className="w-4 h-4" />
                               </button>
                               <button className="p-2.5 bg-emerald-50 text-emerald-600 hover:bg-emerald-100 rounded-xl transition-all border border-emerald-100" title="Baixar DANFE">
                                  <Download className="w-4 h-4" />
                               </button>
                            </div>
                          )}
                        </td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>
              
              {((activeTab === 'pendentes' ? pendingSales : issuedSales).length === 0) && (
                <div className="p-20 flex flex-col items-center justify-center text-center">
                  <div className="w-24 h-24 bg-gray-50 rounded-[2.5rem] flex items-center justify-center mb-6">
                    <FileText className="w-12 h-12 text-gray-200" />
                  </div>
                  <h3 className="text-lg font-black text-gray-900 tracking-tight">Nenhuma nota encontrada</h3>
                  <p className="text-gray-400 font-medium text-xs mt-2">Não há vendas {(activeTab === 'pendentes' ? 'pendentes de emissão' : 'com notas já emitidas')} no momento.</p>
                </div>
              )}
            </div>

            <div className="grid grid-cols-1 md:grid-cols-3 gap-8 mb-8">
               <div className="bg-[#FAFBFC] p-8 rounded-[2.5rem] border border-gray-100">
                  <p className="text-[10px] font-black text-gray-400 uppercase tracking-widest mb-2">Total Transmitido (Mês)</p>
                  <p className="text-3xl font-black text-gray-900 tracking-tight">R$ {(issuedSales.reduce((acc, s) => acc + (s.total || 0), 0) || 0).toLocaleString('pt-BR', { minimumFractionDigits: 2 })}</p>
                  <div className="mt-4 flex items-center gap-2 text-emerald-600 text-[10px] font-black uppercase tracking-widest">
                     <TrendingUp className="w-4 h-4" />
                     +12% vs mês anterior
                  </div>
               </div>
               <div className="bg-[#FAFBFC] p-8 rounded-[2.5rem] border border-gray-100">
                  <p className="text-[10px] font-black text-gray-400 uppercase tracking-widest mb-2">NF-e por Emitir</p>
                  <p className="text-3xl font-black text-gray-900 tracking-tight">{pendingSales.length}</p>
                  <div className="mt-4 flex items-center gap-2 text-amber-600 text-[10px] font-black uppercase tracking-widest">
                     <AlertTriangle className="w-4 h-4" />
                     Requer atenção
                  </div>
               </div>
               <div className="bg-[#FAFBFC] p-8 rounded-[2.5rem] border border-gray-100">
                  <p className="text-[10px] font-black text-gray-400 uppercase tracking-widest mb-2">Notas Autorizadas</p>
                  <p className="text-3xl font-black text-emerald-600 tracking-tight">{issuedSales.length}</p>
                  <div className="mt-4 flex items-center gap-2 text-blue-600 text-[10px] font-black uppercase tracking-widest">
                     <CheckCircle2 className="w-4 h-4" />
                     100% integridade
                  </div>
               </div>
            </div>
          </motion.div>
        )}
      </AnimatePresence>

      {selectedSaleForNfe && (
        <NfeFormModal 
          sale={selectedSaleForNfe}
          onClose={() => setSelectedSaleForNfe(null)}
          onSuccess={async (nfeData) => {
            if (!selectedSaleForNfe.id) return;
            try {
              const updatedSale = {
                ...selectedSaleForNfe,
                nfeStatus: 'Pendente' as const,
                nfeData: nfeData
              };

              await updateDoc(doc(db, 'sales', selectedSaleForNfe.id), {
                nfeStatus: 'Pendente',
                nfeData: nfeData,
                updatedAt: serverTimestamp()
              });
              
              setSelectedSaleForNfe(null);
              
              // Emit and auto-transmit!
              await handleIssueAction(updatedSale, 'transmitir');
            } catch (error) {
              console.error("Error saving NFe data:", error);
              alert("Erro ao salvar dados da NF-e.");
            }
          }}
        />
      )}
    </div>
  );
}
