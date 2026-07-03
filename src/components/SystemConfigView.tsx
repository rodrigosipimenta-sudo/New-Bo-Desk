import React, { useState, useEffect } from 'react';
import { 
  Printer, 
  Tag, 
  Truck, 
  Settings, 
  Save, 
  Check, 
  RotateCcw, 
  Volume2, 
  Layout, 
  Sliders, 
  FileText,
  Building,
  HelpCircle,
  Bell,
  Download,
  Globe,
  ExternalLink,
  Shield,
  Key
} from 'lucide-react';
import { Company } from '../types';

export interface SystemConfigs {
  printerModel: string;
  paperSize: string;
  densityDpi: number;
  autoPrintOnScan: boolean;
  defaultLabelMode: 'real' | 'text';
  showCompanyLogo: boolean;
  footerMessage: string;
  nfeOffset: number;
  autoStockDeduct: boolean;
  defaultBranch: string;
  soundAlerts: boolean;
  customZplOffset: string;
  useLocalPrintBridge?: boolean;
  localPrintBridgeUrl?: string;
  localPrinterName?: string;
}

export const DEFAULT_SYSTEM_CONFIGS: SystemConfigs = {
  printerModel: 'C3 Tech IT200',
  paperSize: '100x150',
  densityDpi: 203,
  autoPrintOnScan: true,
  defaultLabelMode: 'real',
  showCompanyLogo: true,
  footerMessage: 'Obrigado por comprar conosco!',
  nfeOffset: 7000,
  autoStockDeduct: true,
  defaultBranch: 'Todos',
  soundAlerts: true,
  customZplOffset: '0,0',
  useLocalPrintBridge: false,
  localPrintBridgeUrl: 'http://localhost:19000/print',
  localPrinterName: 'C3Tech IT200'
};

interface SystemConfigViewProps {
  companies: Company[];
  mlConfig?: any;
}

export default function SystemConfigView({ companies, mlConfig }: SystemConfigViewProps) {
  const [activeTab, setActiveTab] = useState<'expedition' | 'marketplace'>('expedition');
  const [configs, setConfigs] = useState<SystemConfigs>(DEFAULT_SYSTEM_CONFIGS);
  const [saveStatus, setSaveStatus] = useState<'idle' | 'saving' | 'success'>('idle');
  const [testToneLoading, setTestToneLoading] = useState(false);
  const [pairedDevice, setPairedDevice] = useState<any>(null);

  // Set active tab on system event setting
  useEffect(() => {
    const handleSetTab = (e: any) => {
      if (e.detail) {
        const tab = e.detail;
        if (tab === 'printer' || tab === 'label' || tab === 'expedition') {
          setActiveTab('expedition');
        } else {
          setActiveTab(tab);
        }
      }
    };
    window.addEventListener('set_system_config_tab' as any, handleSetTab);
    return () => {
      window.removeEventListener('set_system_config_tab' as any, handleSetTab);
    };
  }, []);

  // Load configs on mount and check WebUSB devices
  useEffect(() => {
    const saved = localStorage.getItem('irmaos_pimenta_system_configs');
    if (saved) {
      try {
        const parsed = JSON.parse(saved);
        setConfigs(prev => ({ ...prev, ...parsed }));
      } catch (e) {
        console.error('Error parsing system configs, using defaults', e);
      }
    }

    const nav = navigator as any;
    if (nav.usb) {
      nav.usb.getDevices().then((devices: any[]) => {
        if (devices.length > 0) {
          const usbVendor = localStorage.getItem('irmaos_pimenta_usb_device_vendor');
          const usbProduct = localStorage.getItem('irmaos_pimenta_usb_device_product');
          const found = devices.find(d => String(d.vendorId) === usbVendor && String(d.productId) === usbProduct);
          if (found) {
            setPairedDevice(found);
          } else {
            setPairedDevice(devices[0]);
          }
        }
      }).catch((err: any) => console.warn('WebUSB detection fallback:', err));
    }
  }, []);

  const pairWebUsbDevice = async () => {
    const nav = navigator as any;
    if (!nav.usb) {
      alert("Seu navegador não suporta WebUSB. Para conexão direta instantânea, utilize o Google Chrome ou Edge.");
      return;
    }
    try {
      const device = await nav.usb.requestDevice({ filters: [] });
      await device.open();
      if (device.configuration === null) {
        await device.selectConfiguration(1);
      }
      try {
        await device.claimInterface(0);
      } catch(e) {
        console.warn('Could not claim interface 0 automatically, continuing:', e);
      }
      setPairedDevice(device);
      
      localStorage.setItem('irmaos_pimenta_usb_device_vendor', String(device.vendorId));
      localStorage.setItem('irmaos_pimenta_usb_device_product', String(device.productId));
      
      alert(`Sucesso! Impressora "${device.productName || 'C3Tech IT200'}" pareada com o sistema para bips e impressões automáticas diretas!`);
    } catch (err: any) {
      console.warn("Erro ao parear USB:", err);
      const errMsg = err?.message || String(err);
      if (errMsg.includes("Access denied") || errMsg.includes("Segurança") || errMsg.includes("SecurityError")) {
        alert(
          "⚠️ ACESSO NEGADO À IMPRESSORA USB!\n\n" +
          "O Windows ou outro aplicativo está bloqueando o acesso direto à impressora. Para corrigir isso e permitir a impressão automática instantânea:\n\n" +
          "1. Se estiver no Windows, a impressora térmica usa por padrão um driver clássico de impressão que bloqueia o WebUSB. Baixe o utilitário gratuito 'Zadig' (zadig.akeo.ie).\n" +
          "2. No Zadig, selecione sua impressora C3Tech (ou 'USB Printing Support') na lista e altere o driver atual para 'WinUSB'.\n" +
          "3. Certifique-se de fechar qualquer outro programa de impressão ou o 'Diagnostic Tool' da C3Tech que esteja aberto antes de parear.\n\n" +
          "Caso não queira usar o WinUSB, você pode ignorar este erro e utilizar o método padrão de automação do navegador (Kiosk Printing)."
        );
      } else {
        alert("Falha ao parear impressora USB: " + errMsg);
      }
    }
  };

  const removePairedDevice = () => {
    localStorage.removeItem('irmaos_pimenta_usb_device_vendor');
    localStorage.removeItem('irmaos_pimenta_usb_device_product');
    setPairedDevice(null);
    alert("Conexão direta USB desativada. O sistema voltará ao diálogo de impressão silenciosa.");
  };

  const handleSave = () => {
    setSaveStatus('saving');
    localStorage.setItem('irmaos_pimenta_system_configs', JSON.stringify(configs));
    
    // Dispatch custom event to let other views (like VendasExpedicao) know configs updated
    window.dispatchEvent(new Event('system_configs_updated'));

    setTimeout(() => {
      setSaveStatus('success');
      setTimeout(() => setSaveStatus('idle'), 2000);
    }, 400);
  };

  const handleReset = () => {
    if (confirm('Deseja realmente restaurar os padrões de fábrica das configurações?')) {
      setConfigs(DEFAULT_SYSTEM_CONFIGS);
      localStorage.setItem('irmaos_pimenta_system_configs', JSON.stringify(DEFAULT_SYSTEM_CONFIGS));
      window.dispatchEvent(new Event('system_configs_updated'));
      setSaveStatus('success');
      setTimeout(() => setSaveStatus('idle'), 1500);
    }
  };

  const playTestAlert = (type: 'success' | 'error') => {
    try {
      const audioCtx = new (window.AudioContext || (window as any).webkitAudioContext)();
      const osc = audioCtx.createOscillator();
      const gain = audioCtx.createGain();
      osc.connect(gain);
      gain.connect(audioCtx.destination);

      if (type === 'success') {
        osc.type = 'sine';
        osc.frequency.setValueAtTime(800, audioCtx.currentTime);
        gain.gain.setValueAtTime(0.1, audioCtx.currentTime);
        osc.start();
        osc.frequency.setValueAtTime(1200, audioCtx.currentTime + 0.08);
        setTimeout(() => {
          osc.stop();
          audioCtx.close();
        }, 200);
      } else {
        osc.type = 'sawtooth';
        osc.frequency.setValueAtTime(150, audioCtx.currentTime);
        gain.gain.setValueAtTime(0.1, audioCtx.currentTime);
        osc.start();
        setTimeout(() => {
          osc.stop();
          audioCtx.close();
        }, 300);
      }
    } catch (e) {
      console.warn('Audio context error:', e);
    }
  };

  const downloadWindowsBridge = () => {
    const printerName = configs.localPrinterName || 'C3Tech IT200';
    
    // Create the powershell script content
    const powershellScript = `$port = 19000
$printer = "${printerName}"
$listener = New-Object System.Net.HttpListener
$listener.Prefixes.Add("http://localhost:$port/")
try {
    $listener.Start()
} catch {
    Write-Host "==========================================================" -ForegroundColor Red
    Write-Host "ERRO CRITICO: A porta $port ja esta sendo usada!" -ForegroundColor Red
    Write-Host "Confira se outra janela da Ponte de Impressao ja esta aberta." -ForegroundColor Red
    Write-Host "==========================================================" -ForegroundColor Red
    Read-Host "Pressione Enter para fechar..."
    exit
}

Clear-Host
Write-Host "==========================================================" -ForegroundColor Green
Write-Host "   PONTE DE IMPRESSAO TERMICA - IRMAOS PIMENTA (C3Tech)" -ForegroundColor Green
Write-Host "   IMPRESSORA ATIVA: $printer" -ForegroundColor Yellow
Write-Host "   PORTA DO SERVIDOR: $port" -ForegroundColor Cyan
Write-Host "   STATUS: ATIVO E PRONTO PARA IMPRESSAO DIRETA!" -ForegroundColor Green
Write-Host "==========================================================" -ForegroundColor Green
Write-Host "Deixe esta janela aberta durante a expedicao do Mercado Livre."
Write-Host "As etiquetas serao impressas de forma 100% automatica ao bipar!"

$code = @"
using System;
using System.Runtime.InteropServices;
public class RawPrinterHelper {
    [StructLayout(LayoutKind.Sequential, CharSet=CharSet.Ansi)]
    public class DOCINFOA {
        [MarshalAs(UnmanagedType.LPStr)] public string pDocName;
        [MarshalAs(UnmanagedType.LPStr)] public string pOutputFile;
        [MarshalAs(UnmanagedType.LPStr)] public string pDataType;
    }
    [DllImport(\\"winspool.Drv\\", EntryPoint=\\"OpenPrinterA\\", SetLastError=true, CharSet=CharSet.Ansi, ExactSpelling=true, CallingConvention=CallingConvention.StdCall)]
    public static extern bool OpenPrinter([MarshalAs(UnmanagedType.LPStr)] string szPrinter, out IntPtr hPrinter, IntPtr pd);
    [DllImport(\\"winspool.Drv\\", EntryPoint=\\"ClosePrinter\\", SetLastError=true, ExactSpelling=true, CallingConvention=CallingConvention.StdCall)]
    public static extern bool ClosePrinter(IntPtr hPrinter);
    [DllImport(\\"winspool.Drv\\", EntryPoint=\\"StartDocPrinterA\\", SetLastError=true, CharSet=CharSet.Ansi, ExactSpelling=true, CallingConvention=CallingConvention.StdCall)]
    public static extern bool StartDocPrinter(IntPtr hPrinter, Int32 level, [In, MarshalAs(UnmanagedType.LPStruct)] DOCINFOA di);
    [DllImport(\\"winspool.Drv\\", EntryPoint=\\"EndDocPrinter\\", SetLastError=true, ExactSpelling=true, CallingConvention=CallingConvention.StdCall)]
    public static extern bool EndDocPrinter(IntPtr hPrinter);
    [DllImport(\\"winspool.Drv\\", EntryPoint=\\"StartPagePrinter\\", SetLastError=true, ExactSpelling=true, CallingConvention=CallingConvention.StdCall)]
    public static extern bool StartPagePrinter(IntPtr hPrinter);
    [DllImport(\\"winspool.Drv\\", EntryPoint=\\"EndPagePrinter\\", SetLastError=true, ExactSpelling=true, CallingConvention=CallingConvention.StdCall)]
    public static extern bool EndPagePrinter(IntPtr hPrinter);
    [DllImport(\\"winspool.Drv\\", EntryPoint=\\"WritePrinter\\", SetLastError=true, ExactSpelling=true, CallingConvention=CallingConvention.StdCall)]
    public static extern bool WritePrinter(IntPtr hPrinter, IntPtr pBytes, Int32 dwCount, out Int32 dwWritten);

    public static bool SendStringToPrinter(string szPrinterName, string szString) {
        IntPtr hPrinter = new IntPtr(0);
        DOCINFOA di = new DOCINFOA();
        di.pDocName = \\"Etiqueta Irmaos Pimenta\\";
        di.pDataType = \\"RAW\\";
        if (OpenPrinter(szPrinterName.Normalize(), out hPrinter, IntPtr.Zero)) {
            if (StartDocPrinter(hPrinter, 1, di)) {
                if (StartPagePrinter(hPrinter)) {
                    IntPtr pBytes;
                    byte[] bytes = System.Text.Encoding.UTF8.GetBytes(szString);
                    int dwCount = bytes.Length;
                    pBytes = Marshal.AllocCoTaskMem(dwCount);
                    Marshal.Copy(bytes, 0, pBytes, dwCount);
                    int dwWritten = 0;
                    WritePrinter(hPrinter, pBytes, dwCount, out dwWritten);
                    Marshal.FreeCoTaskMem(pBytes);
                    EndPagePrinter(hPrinter);
                }
                EndDocPrinter(hPrinter);
            }
            ClosePrinter(hPrinter);
            return true;
        }
        return false;
    }
}
"@

Add-Type -TypeDefinition $code

while ($listener.IsListening) {
    try {
        $context = $listener.GetContext()
        $request = $context.Request
        $response = $context.Response
        $response.AddHeader("Access-Control-Allow-Origin", "*")
        $response.AddHeader("Access-Control-Allow-Headers", "*")
        $response.AddHeader("Access-Control-Allow-Methods", "POST, GET, OPTIONS")
        if ($request.HttpMethod -eq "OPTIONS") {
            $response.StatusCode = 200
            $response.Close()
            continue
        }
        if ($request.HttpMethod -eq "POST") {
            $reader = New-Object System.IO.StreamReader($request.InputStream, [System.Text.Encoding]::UTF8)
            $json = $reader.ReadToEnd() | ConvertFrom-Json
            $reader.Close()
            $zpl = $json.zpl
            $targetPrinter = $json.printer
            if ([string]::IsNullOrEmpty($targetPrinter)) { $targetPrinter = $printer }
            Write-Host "Etiqueta recebida do sistema! Enviando para a impressora: $targetPrinter..." -ForegroundColor Cyan
            $success = [RawPrinterHelper]::SendStringToPrinter($targetPrinter, $zpl)
            if ($success) {
                Write-Host "     [✓] Impresso com Sucesso!" -ForegroundColor Green
                $bytes = [System.Text.Encoding]::UTF8.GetBytes("OK")
            } else {
                Write-Host "     [❌] ERRO: Verifique se o nome '$targetPrinter' esta correto !" -ForegroundColor Red
                $bytes = [System.Text.Encoding]::UTF8.GetBytes("Error: Printer named '$targetPrinter' not found")
            }
            $response.OutputStream.Write($bytes, 0, $bytes.Length)
            $response.Close()
        }
    } catch {
        Write-Host "Erro ocorrido na conexao: $_" -ForegroundColor Red
    }
}`;

    // Convert the powershell script content to a base64 string
    // Standard Base64 lines of 64 characters
    const base64Content = btoa(unescape(encodeURIComponent(powershellScript)));
    const chunks: string[] = [];
    for (let i = 0; i < base64Content.length; i += 64) {
      chunks.push(base64Content.substring(i, i + 64));
    }

    const batchLines = [
      '@echo off',
      'title Ponte de Impressao C3Tech IT200 - Irmaos Pimenta',
      'color 0E',
      'cls',
      'echo ======================================================================',
      'echo    INSTALANDO E INICIANDO PONTE DE IMPRESSAO SILENCIOSA (C3TECH / WIN)',
      'echo                      Irmaos Pimenta - Expedicao',
      'echo ======================================================================',
      'echo.',
      'echo [*] Criando e registrando o escutador de impressao direta...',
      'echo.',
      '(',
      'echo -----BEGIN CERTIFICATE-----',
      ...chunks.map(line => `echo ${line}`),
      'echo -----END CERTIFICATE-----',
      ') > "%TEMP%\\ponte_pimenta_encoded.tmp"',
      '',
      ':: Decodifica o script powershell',
      'certutil -decode "%TEMP%\\ponte_pimenta_encoded.tmp" "%TEMP%\\ponte_pimenta_it200.ps1" >nul 2>&1',
      'del "%TEMP%\\ponte_pimenta_encoded.tmp"',
      '',
      ':: Executa o powershell em bypass apontando para o arquivo criado',
      'powershell -NoProfile -ExecutionPolicy Bypass -File "%TEMP%\\ponte_pimenta_it200.ps1"',
      'echo.',
      'echo Se a janela fechar, confira se ocorreu algum erro de porta ja ativa.',
      'pause'
    ].join('\r\n');

    const blob = new Blob([batchLines], { type: 'application/octet-stream' });
    const url = URL.createObjectURL(blob);
    const a = document.createElement('a');
    a.href = url;
    a.download = 'Iniciar_Ponte_C3Tech_IT200.bat';
    document.body.appendChild(a);
    a.click();
    document.body.removeChild(a);
    URL.revokeObjectURL(url);
  };

  return (
    <div className="space-y-6 max-w-5xl mx-auto p-4 md:p-6" id="sys-config-container">
      {/* Header and top save control */}
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4 bg-white p-6 rounded-3xl border border-gray-100 shadow-xs">
        <div>
          <h1 className="text-xl font-black text-gray-950 uppercase tracking-tight flex items-center gap-2">
            <Settings className="w-6 h-6 text-accent" />
            Configurações do Sistema
          </h1>
          <p className="text-xs text-gray-500 font-medium mt-1">
            Configure as impressoras térmicas, formatação de etiquetas e parâmetros do motor de expedição de vendas.
          </p>
        </div>

        <div className="flex items-center gap-2 shrink-0">
          <button
            onClick={handleReset}
            className="px-4 h-11 bg-gray-50 hover:bg-gray-100 text-gray-600 font-semibold text-xs uppercase tracking-wider rounded-xl transition-all border border-gray-200 flex items-center gap-2"
          >
            <RotateCcw size={16} />
            Padrões
          </button>
          
          <button
            onClick={handleSave}
            disabled={saveStatus === 'saving'}
            className="px-5 h-11 bg-accent hover:bg-accent-focus text-white font-black text-xs uppercase tracking-widest rounded-xl transition-all shadow-md flex items-center gap-2 disabled:opacity-50"
          >
            {saveStatus === 'success' ? (
              <>
                <Check size={16} className="text-emerald-300 stroke-[3]" />
                Salvo!
              </>
            ) : saveStatus === 'saving' ? (
              <>
                <span className="w-4 h-4 border-2 border-white border-t-transparent rounded-full animate-spin" />
                Salvando
              </>
            ) : (
              <>
                <Save size={16} />
                Salvar Alterações
              </>
            )}
          </button>
        </div>
      </div>

      {/* Main configuration grid */}
      <div className="grid grid-cols-1 lg:grid-cols-4 gap-6">
        
        {/* Sub-Buttons navigation sidebar */}
        <div className="col-span-1 flex flex-col gap-1.5 bg-white p-4 rounded-3xl border border-gray-100 shadow-xs h-fit">
          <span className="px-3 py-1 text-[10px] font-black text-gray-400 uppercase tracking-widest mb-2 block">
            Módulos de Ajuste
          </span>

          <button
            id="btn-sub-config-expedition"
            onClick={() => setActiveTab('expedition')}
            className={`w-full flex items-center gap-3 px-4 py-3 rounded-xl text-xs font-bold transition-all text-left ${
              activeTab === 'expedition' 
                ? 'bg-accent/10 text-accent font-black' 
                : 'text-gray-600 hover:bg-gray-50 hover:text-gray-900'
            }`}
          >
            <Truck size={18} className={activeTab === 'expedition' ? 'text-accent' : 'text-gray-400'} />
            <div>
              <span>Config. Expedição</span>
              <span className="block text-[10px] font-medium text-gray-400 mt-0.5">Impressora, Etiqueta, Regras</span>
            </div>
          </button>

          <button
            id="btn-sub-config-marketplace"
            onClick={() => setActiveTab('marketplace')}
            className={`w-full flex items-center gap-3 px-4 py-3 rounded-xl text-xs font-bold transition-all text-left ${
              activeTab === 'marketplace' 
                ? 'bg-accent/10 text-accent font-black' 
                : 'text-gray-600 hover:bg-gray-50 hover:text-gray-900'
            }`}
          >
            <Globe size={18} className={activeTab === 'marketplace' ? 'text-accent' : 'text-gray-400'} />
            <div>
              <span>Mercado Livre</span>
              <span className="block text-[10px] font-medium text-gray-400 mt-0.5">Sincronização e Webhooks</span>
            </div>
          </button>
        </div>

        {/* Configuration settings form detail */}
        <div className="col-span-1 lg:col-span-3 bg-white p-6 md:p-8 rounded-3xl border border-gray-100 shadow-xs space-y-6">
          
          {/* Active Settings Section */}
          {activeTab === 'expedition' && (
            <div className="space-y-8 animate-in fade-in duration-200" id="subview-config-expedition">
              <div className="border-b border-gray-100 pb-4">
                <h3 className="text-sm font-black text-gray-950 uppercase tracking-wide flex items-center gap-2">
                  <Truck className="w-5 h-5 text-accent" />
                  Configurações de Expedição e Impressão
                </h3>
                <p className="text-xs text-gray-500 mt-1">
                  Gerencie todo o fluxo de expedição em um só lugar: desde a impressora térmica até as regras de baixa de estoque e formatação de etiquetas.
                </p>
              </div>

              {/* 1. SEÇÃO HARDWARE DE IMPRESSÃO */}
              <div className="bg-white rounded-2xl border border-gray-100 overflow-hidden">
                <div className="bg-gray-50/50 px-6 py-4 border-b border-gray-100 flex items-center gap-3">
                  <div className="p-2 bg-accent/10 text-accent rounded-xl">
                    <Printer size={18} />
                  </div>
                  <div>
                    <h4 className="text-xs font-black text-gray-900 uppercase tracking-wider">Módulo 1: Impressora Térmica & Conectividade</h4>
                    <p className="text-[10px] text-gray-400 font-medium">Ajuste o comportamento do driver de impressão local e escolha a impressora padrão.</p>
                  </div>
                </div>

                <div className="p-6 space-y-6">
                  <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
                {/* Printer Model */}
                <div className="space-y-1.5">
                  <label className="text-xs font-bold text-gray-700">Modelo da Impressora de Etiquetas</label>
                  <select
                    id="input-printer-model"
                    value={configs.printerModel}
                    onChange={(e) => setConfigs({ ...configs, printerModel: e.target.value })}
                    className="w-full text-xs font-semibold px-4 h-11 bg-[#F5F7FA] border border-gray-200 rounded-xl focus:border-accent text-gray-900"
                  >
                    <option value="C3 Tech IT200">C3 Tech IT200</option>
                    <option value="Elgin L42 Pro">Elgin L42 Pro</option>
                    <option value="Zebra ZD220 / GK420">Zebra ZD220 / GK420</option>
                    <option value="Xprinter XP-420">Xprinter XP-370B / XP-420</option>
                    <option value="Generic Thermal">Impressora Térmica Genérica (PDF/GDI)</option>
                  </select>
                  <p className="text-[10px] text-gray-400 font-medium">Assegura calibração e margens ótimas para o sensor de gap.</p>
                </div>

                {/* Paper Size */}
                <div className="space-y-1.5">
                  <label className="text-xs font-bold text-gray-700">Dimensão do Rolo de Etiquetas</label>
                  <select
                    id="input-paper-size"
                    value={configs.paperSize}
                    onChange={(e) => setConfigs({ ...configs, paperSize: e.target.value })}
                    className="w-full text-xs font-semibold px-4 h-11 bg-[#F5F7FA] border border-gray-200 rounded-xl focus:border-accent text-gray-900"
                  >
                    <option value="100x150">100mm x 150mm (Padrão Mercado Livre)</option>
                    <option value="80x80">80mm Bebê Bobina (Cupom Não Fiscal)</option>
                    <option value="100x100">100mm x 100mm (Quadrada)</option>
                    <option value="A4">Folha de Papel Inteira A4 (4 por folha)</option>
                  </select>
                  <p className="text-[10px] text-gray-400 font-medium">O tamanho define as proporções do código de barras nas impressões.</p>
                </div>

                {/* DPI Density */}
                <div className="space-y-1.5 font-sans">
                  <label className="text-xs font-bold text-gray-700">Resolução / Densidade DPI</label>
                  <select
                    id="input-printer-dpi"
                    value={configs.densityDpi}
                    onChange={(e) => setConfigs({ ...configs, densityDpi: Number(e.target.value) })}
                    className="w-full text-xs font-semibold px-4 h-11 bg-[#F5F7FA] border border-gray-200 rounded-xl focus:border-accent text-gray-900"
                  >
                    <option value={203}>8 dots/mm (203 DPI - Padrão Geral)</option>
                    <option value={300}>12 dots/mm (300 DPI - Alta Resolução)</option>
                  </select>
                  <p className="text-[10px] text-gray-400 font-medium">Usado pelo Labelary para gerar visualizações nítidas das imagens ZPL.</p>
                </div>

                {/* ZPL Offset */}
                <div className="space-y-1.5">
                  <label className="text-xs font-bold text-gray-700">Ajuste de Margem (Offset ZPL)</label>
                  <input
                    id="input-zpl-offset"
                    type="text"
                    placeholder="Ex: 0,0 ou 10,-20"
                    value={configs.customZplOffset}
                    onChange={(e) => setConfigs({ ...configs, customZplOffset: e.target.value })}
                    className="w-full text-xs font-semibold font-mono px-4 h-11 bg-[#F5F7FA] border border-gray-200 rounded-xl focus:border-accent text-gray-900"
                  />
                  <p className="text-[10px] text-gray-400 font-medium">Move o conteúdo no papel térmico (Formato: Horizontal, Vertical).</p>
                </div>
              </div>
            </div>
          </div>
              <div className="bg-slate-50 border border-slate-200 p-5 rounded-2xl space-y-3">
                <div className="flex items-start justify-between">
                  <div>
                    <h4 className="text-xs font-black text-slate-900 uppercase tracking-wider flex items-center gap-1.5">
                      <span className="w-2 h-2 rounded-full bg-blue-500 animate-pulse" />
                      Conexão Direta USB (Nativo, Sem Diálogos)
                    </h4>
                    <p className="text-[11px] text-slate-505 text-gray-500 leading-normal mt-1">
                      Conecte sua impressora <b>C3Tech IT200</b> ou similar direto ao navegador. Isso permite bipes e impressões automáticas instantâneas com <b>ZERO popups ou telas de confirmação</b>!
                    </p>
                  </div>
                  {pairedDevice ? (
                    <span className="px-2.5 py-1 bg-emerald-100 text-emerald-800 text-[9px] font-black uppercase tracking-wider rounded-md">
                      Ativo
                    </span>
                  ) : (
                    <span className="px-2.5 py-1 bg-gray-150 text-gray-600 text-[9px] font-black uppercase tracking-wider rounded-md">
                      Inativo
                    </span>
                  )}
                </div>

                {pairedDevice ? (
                  <div className="p-3 bg-white border border-slate-150 rounded-xl space-y-2 text-xs font-medium text-slate-800">
                    <p className="flex items-center gap-2">
                      <span className="text-emerald-500 font-bold">✓</span> Impressora Pareada: <b className="font-extrabold text-slate-950">{pairedDevice.productName || 'C3Tech IT200'}</b>
                    </p>
                    <p className="text-[10px] font-mono text-gray-400">
                      ID Fabricante (Vendor ID): {pairedDevice.vendorId} | ID Produto: {pairedDevice.productId}
                    </p>
                    <div className="flex gap-2 pt-1">
                      <button
                        type="button"
                        onClick={removePairedDevice}
                        className="px-3 h-8 bg-rose-50 hover:bg-rose-100 text-rose-700 text-[10px] font-bold uppercase rounded-lg border border-rose-250 transition-colors"
                      >
                        Desconectar Impressora
                      </button>
                      <button
                        type="button"
                        onClick={pairWebUsbDevice}
                        className="px-3 h-8 bg-slate-100 hover:bg-slate-200 text-slate-700 text-[10px] font-bold uppercase rounded-lg border border-slate-250 transition-colors"
                      >
                        Alterar Impressora
                      </button>
                    </div>
                  </div>
                ) : (
                  <div className="p-4 bg-blue-50/50 border border-blue-150 rounded-xl flex flex-col sm:flex-row sm:items-center justify-between gap-3">
                    <div className="text-[11px] font-semibold text-slate-700">
                      Nenhuma impressora pareada diretamente via cabo USB.
                    </div>
                    <button
                      type="button"
                      onClick={pairWebUsbDevice}
                      className="px-4 h-9 bg-accent hover:bg-accent-focus text-white text-[11.5px] font-black uppercase tracking-wider rounded-xl transition-all shadow-sm shrink-0 flex items-center gap-1.5"
                    >
                      Parear Impressora USB
                    </button>
                  </div>
                )}
              </div>

              {/* Local Print Bridge Interface */}
              <div className="bg-amber-50/40 border border-amber-200/60 p-5 rounded-2xl space-y-4">
                <div className="flex items-start justify-between">
                  <div>
                    <h4 className="text-xs font-black text-amber-900 uppercase tracking-wider flex items-center gap-1.5">
                      <span className="w-2 h-2 rounded-full bg-amber-500 animate-pulse" />
                      Opção Alternativa (Altamente Recomendado): Ponte de Impressão Local / Local Print Bridge
                    </h4>
                    <p className="text-[11px] text-amber-850 leading-normal mt-1">
                      Se você <b>NÃO</b> pode deixar a impressora C3Tech como padrão no Windows (porque usa outra impressora para notas de faturamento, cupom etc.), ou se o pareamento USB deu erro, você pode ativar esta <b>Ponte de Impressão Local</b>. Ela permite enviar as etiquetas direto para a C3Tech por nome, silenciosamente e de forma ultra-rápida!
                    </p>
                  </div>
                  <label className="relative inline-flex items-center cursor-pointer select-none">
                    <input 
                      type="checkbox" 
                      className="sr-only peer"
                      checked={configs.useLocalPrintBridge || false}
                      onChange={(e) => setConfigs({ ...configs, useLocalPrintBridge: e.target.checked })}
                    />
                    <div className="w-11 h-6 bg-gray-200 peer-focus:outline-none rounded-full peer peer-checked:after:translate-x-full peer-checked:after:border-white after:content-[''] after:absolute after:top-[2px] after:left-[2px] after:bg-white after:border-gray-300 after:border after:rounded-full after:h-5 after:w-5 after:transition-all peer-checked:bg-amber-600"></div>
                  </label>
                </div>

                {configs.useLocalPrintBridge && (
                  <div className="space-y-4 pt-1 animate-in slide-in-from-top-2 duration-150">
                    <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
                      {/* Local Printer Name */}
                      <div className="space-y-1.5">
                        <label className="text-xs font-bold text-gray-750">Nome Exato da Impressora Térmica no Windows</label>
                        <input
                          type="text"
                          value={configs.localPrinterName || ''}
                          onChange={(e) => setConfigs({ ...configs, localPrinterName: e.target.value })}
                          placeholder="Ex: C3Tech IT200"
                          className="w-full text-xs font-semibold px-4 h-10 bg-white border border-gray-200 rounded-xl focus:border-amber-500 text-gray-900"
                        />
                        <p className="text-[10px] text-gray-400 font-medium">Veja o nome da impressora térmica no painel do Windows ('Impressoras e Scanners').</p>
                      </div>

                      {/* Local Server Url */}
                      <div className="space-y-1.5 font-sans">
                        <label className="text-xs font-bold text-gray-750">URL do Servidor Ponte (Padrão)</label>
                        <input
                          type="text"
                          value={configs.localPrintBridgeUrl || ''}
                          onChange={(e) => setConfigs({ ...configs, localPrintBridgeUrl: e.target.value })}
                          placeholder="Ex: http://localhost:19000/print"
                          className="w-full text-xs font-semibold px-4 h-10 bg-white border border-gray-200 rounded-xl focus:border-amber-500 text-gray-900 font-mono"
                        />
                        <p className="text-[10px] text-gray-400 font-medium font-sans">Porta e endereço local configurados no aplicativo de retransmissão do seu computador.</p>
                      </div>
                    </div>

                    <div className="p-4 bg-white border border-amber-100 rounded-xl space-y-3">
                      <h5 className="text-[11px] font-black uppercase text-amber-950 tracking-wider">Como colocar a ponte de impressão para rodar no seu computador:</h5>
                      <p className="text-[11px] text-gray-600 leading-normal">
                        Como navegadores da web não têm permissão para acessar a porta USB física original diretamente por questões de privilégios de drivers, desenvolvemos um assistente facilitador. Você pode simplesmente baixar nosso ativador automático Windows para iniciar o escutador local ou usar os códigos transparentes descritos abaixo.
                      </p>

                      {/* Windows Easy Download Button CTA */}
                      <div className="p-4 bg-[#FFF9EB] border border-amber-200 rounded-xl space-y-3 flex flex-col sm:flex-row items-center justify-between gap-4">
                        <div className="space-y-1">
                          <h6 className="text-xs font-bold text-amber-950 flex items-center gap-1.5">
                            <span className="w-1.5 h-1.5 rounded-full bg-emerald-500" />
                            Método 1 (Super Recomendado): Baixar Ativador Automático (Windows)
                          </h6>
                          <p className="text-[11px] text-amber-900 leading-normal">
                            Gere e baixe um arquivo executável simples para seu Windows <code className="bg-amber-100/80 px-1 py-0.5 rounded text-[10px] font-mono select-all">Iniciar_Ponte_C3Tech_IT200.bat</code>. Ele configura as portas automaticamente e inicia o escutador em segundo plano com um duplo-clique!
                          </p>
                        </div>
                        <button
                          type="button"
                          onClick={downloadWindowsBridge}
                          className="px-4 py-2.5 bg-amber-600 hover:bg-amber-700 text-white text-xs font-black uppercase tracking-wider rounded-xl transition-all shadow-sm shrink-0 flex items-center gap-1.5"
                        >
                          <Download size={14} />
                          Baixar Ativador (.BAT)
                        </button>
                      </div>

                      <div className="space-y-3 pt-2">
                        {/* Windows PowerShell Command - Zero setups needed! */}
                        <div className="space-y-1 border-t border-gray-100 pt-3">
                          <p className="text-[11px] font-bold text-slate-800">Método 2: PowerShell do Windows (Copiar e colar manual)</p>
                          <p className="text-[10px] text-gray-500 leading-normal">
                            Abra o menu Iniciar do seu Windows, digite <b>PowerShell</b>, clique com o botão direito e selecione "Executar como Administrador". Em seguida, cole o código abaixo e dê Enter:
                          </p>
                          <div className="relative">
                            <pre className="text-[10px] font-mono bg-neutral-900 text-neutral-100 p-3.5 rounded-lg overflow-x-auto max-h-56 leading-relaxed">
{`# 1. Copie o código abaixo e cole no PowerShell do Windows para ativar o escutador local:
$port = 19000
$listener = New-Object System.Net.HttpListener
$listener.Prefixes.Add("http://localhost:$port/")
$listener.Start()
Clear-Host
Write-Host "==========================================================" -ForegroundColor Green
Write-Host "   PONTE DE IMPRESSÃO TERMICA AUTOMÁTICA ATIVADA" -ForegroundColor Green
Write-Host "   Escutando requisições na porta $port" -ForegroundColor Green
Write-Host "==========================================================" -ForegroundColor Green
Write-Host "Não feche esta janela enquanto estiver fazendo a expedição!"

while ($listener.IsListening) {
    try {
        $context = $listener.GetContext()
        $request = $context.Request
        $response = $context.Response
        
        # Habilitar requisições Cross-Origin (CORS) do sistema
        $response.AddHeader("Access-Control-Allow-Origin", "*")
        $response.AddHeader("Access-Control-Allow-Headers", "*")
        $response.AddHeader("Access-Control-Allow-Methods", "POST, GET, OPTIONS")
        
        if ($request.HttpMethod -eq "OPTIONS") {
            $response.StatusCode = 200
            $response.Close()
            continue
        }
        
        if ($request.HttpMethod -eq "POST") {
            $reader = New-Object System.IO.StreamReader($request.InputStream, [System.Text.Encoding]::UTF8)
            $json = $reader.ReadToEnd() | ConvertFrom-Json
            $reader.Close()
            
            $zpl = $json.zpl
            $printer = $json.printer
            Write-Host "Sinal de impressão recebido! Enviando raw para a impressora: $printer..." -ForegroundColor Cyan
            
            # Executa com impressão direta bruta raw no spooler do Windows usando o comando nativo dos drivers Seagull/Gprinter/Generic
            $tempFile = [System.IO.Path]::GetTempFileName()
            [System.IO.File]::WriteAllText($tempFile, $zpl)
            
            # Print Raw to Windows Named Printer
            Out-Printer -Name $printer -InputObject $zpl
            
            $bytes = [System.Text.Encoding]::UTF8.GetBytes("OK")
            $response.OutputStream.Write($bytes, 0, $bytes.Length)
            $response.Close()
        }
    } catch {
        Write-Host "Erro ocorrido: $_" -ForegroundColor Red
    }
}`}
                            </pre>
                          </div>
                        </div>

                        {/* Python Flask script option */}
                        <div className="space-y-1 pt-1.5 border-t border-gray-100">
                          <p className="text-[11px] font-bold text-slate-800 font-sans">Método Alternativo: Script Python (Excelente para envio direto raw sem spooler)</p>
                          <p className="text-[10px] text-gray-500 leading-normal">
                            Abra o Prompt de Comando do seu Windows e execute: <code className="bg-gray-100 px-1 py-0.5 rounded font-mono text-[9px]">pip install Flask flask-cors pywin32</code>. Depois disso, salve o script abaixo como <code className="bg-gray-100 px-1 py-0.5 rounded font-mono text-[9px]">ponte.py</code> e execute-o:
                          </p>
                          <div className="relative">
                            <pre className="text-[10px] font-mono bg-neutral-900 text-neutral-100 p-3.5 rounded-lg overflow-x-auto max-h-56 leading-relaxed">
{`from flask import Flask, request, jsonify
from flask_cors import CORS
import win32print

app = Flask(__name__)
CORS(app)

@app.route('/print', methods=['POST'])
def print_label():
    try:
        data = request.json
        zpl_text = data.get('zpl', '')
        printer_name = data.get('printer', 'C3Tech IT200')
        
        # Abre o canal raw direto com a impressora para evitar que o Windows redimensione o ZPL
        hPrinter = win32print.OpenPrinter(printer_name)
        try:
            hJob = win32print.StartDocPrinter(hPrinter, 1, ("Etiqueta Mercado Livre", None, "RAW"))
            try:
                win32print.StartPagePrinter(hPrinter)
                win32print.WritePrinter(hPrinter, zpl_text.encode('utf-8'))
                win32print.EndPagePrinter(hPrinter)
            finally:
                win32print.EndDocPrinter(hPrinter)
        finally:
            win32print.ClosePrinter(hPrinter)
            
        print(f"✓ Impresso com sucesso na impressora: {printer_name}!")
        return jsonify({"status": "success"}), 200
    except Exception as e:
        print(f"❌ Erro ao enviar para {printer_name}: {str(e)}")
        return jsonify({"status": "error", "message": str(e)}), 500

if __name__ == '__main__':
    print("==========================================================")
    print("   PONTE DE IMPRESSÃO LOCAL EM PYTHON INICIADA           ")
    print("   Escutando em: http://localhost:19000/print             ")
    print("==========================================================")
    app.run(host='127.0.0.1', port=19000)`}
                            </pre>
                          </div>
                        </div>
                      </div>
                    </div>
                  </div>
                )}
              </div>

              {/* C3Tech IT200 Diagnostic Tool Software Guide */}
              <div className="bg-[#FAF3E0] border border-[#ECD599]/40 p-5 rounded-2xl space-y-3">
                <h4 className="text-xs font-black text-amber-900 uppercase tracking-wide flex items-center gap-1.5">
                  <HelpCircle size={16} />
                  Guia da Impressora C3Tech IT200 & Diagnostic Tool
                </h4>
                <p className="text-xs text-amber-800 leading-relaxed">
                  Para que o sensor de etiquetas calibrate corretamente as dimensões de 100x150 mm e a impressora solte o som de impressão física automaticamente, siga estes passos para instalar e configurar o software oficial:
                </p>
                
                <div className="text-[11px] text-amber-950 space-y-2">
                  <p className="leading-relaxed">
                    <b>1. Instalação do Diagnostic Tool:</b> O software <i>C3Tech Printer Diagnostic Tool v2.0+</i> (da controladora Gprinter) permite calibrar Gaps e definir a emulação nativa. Baixe o utilitário através do portal oficial de suporte da C3Tech.
                  </p>
                  <p className="leading-relaxed">
                    <b>2. Calibração de Gap (Essencial):</b> Com a etiqueta de 100x150 mm inserida, abra o Diagnostic Tool, selecione a aba <b>Printer Setup</b> e clique em <b>Calibrate Gap (Sensor Calibration)</b>. O rolo dará um pequeno avanço para identificar o início exato de cada adesivo térmico, evitando pulos e repetições de páginas.
                  </p>
                  <p className="leading-relaxed">
                    <b>3. Caso utilize Impressão via Cupom Térmico (Sem WebUSB):</b> Se você optar por não usar o pareamento WebUSB acima e preferir carregar os PDFs do Windows, execute o Google Chrome usando o sinalizador de Kiosk para dispensar a confirmação manual a cada bip:
                  </p>

                  <div className="text-[11px] font-mono bg-white/75 p-3 rounded-lg border border-[#ECD599]/60 text-amber-950 space-y-1">
                    <p className="font-bold">🖥️ No Windows (Executar / Cmd):</p>
                    <code className="block bg-neutral-900 text-white p-2.5 rounded font-bold text-[10.5px]">chrome.exe --kiosk-printing</code>
                    <p className="pt-2 font-bold">🍏 No macOS (Terminal):</p>
                    <code className="block bg-neutral-900 text-white p-2.5 rounded font-bold text-[10.5px]">/Applications/Google\ Chrome.app/Contents/MacOS/Google\ Chrome --kiosk-printing</code>
                  </div>
                  
                  <p className="text-[10px] text-amber-700 leading-normal pt-1">
                    Ativando o modo <code>--kiosk-printing</code>, o navegador envia o layout 100% fiel diretamente para o spooler do Windows sem exibir assistentes visuais!
                  </p>
                </div>
              </div>

              {/* 2. SEÇÃO LAYOUT & APARÊNCIA */}
              <div className="bg-white rounded-2xl border border-gray-100 overflow-hidden mt-6 animate-in fade-in duration-200">
              <div className="bg-gray-50/50 px-6 py-4 border-b border-gray-100 flex items-center gap-3">
                <div className="p-2 bg-accent/10 text-accent rounded-xl">
                  <Tag size={18} />
                </div>
                <div>
                  <h4 className="text-xs font-black text-gray-900 uppercase tracking-wider">Módulo 2: Layout & Aparência das Etiquetas</h4>
                  <p className="text-[10px] text-gray-400 font-medium">Controle a estilização do adesivo térmico, incorporação de logotipo e NF-e virtual.</p>
                </div>
              </div>

              <div className="p-6 space-y-6">
                <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
                {/* Default Label Template Mode */}
                <div className="space-y-1.5">
                  <label className="text-xs font-bold text-gray-700">Modelo de Etiqueta Padrão ao Bipar</label>
                  <select
                    id="input-default-label-mode"
                    value={configs.defaultLabelMode}
                    onChange={(e) => setConfigs({ ...configs, defaultLabelMode: e.target.value as any })}
                    className="w-full text-xs font-semibold px-4 h-11 bg-[#F5F7FA] border border-gray-200 rounded-xl focus:border-accent text-gray-900"
                  >
                    <option value="real">Mercado Livre (Idêntica 100% à Oficial)</option>
                    <option value="text">Rascunho de Texto Próprio (TXT / ZPL cru)</option>
                  </select>
                  <p className="text-[10px] text-gray-400 font-medium">As vendas integradas pelo Mercado Livre sempre priorizam a etiqueta original 100% fiel.</p>
                </div>

                {/* virtual NFe numbering virtual offset */}
                <div className="space-y-1.5">
                  <label className="text-xs font-bold text-gray-700">Offset Numeração NF-e Virtual</label>
                  <input
                    id="input-nfe-offset"
                    type="number"
                    value={configs.nfeOffset}
                    onChange={(e) => setConfigs({ ...configs, nfeOffset: Number(e.target.value) })}
                    className="w-full text-xs font-semibold font-mono px-4 h-11 bg-[#F5F7FA] border border-gray-200 rounded-xl focus:border-accent text-gray-900"
                  />
                  <p className="text-[10px] text-gray-400 font-medium">Adiciona essa constante ao id interno da venda para gerar a numeração do romaneio.</p>
                </div>

                {/* Customize custom message in footer for backup labels */}
                <div className="space-y-1.5 md:col-span-2">
                  <label className="text-xs font-bold text-gray-700">Frase de Agradecimento (Rodapé da Etiqueta)</label>
                  <input
                    id="input-footer-message"
                    type="text"
                    value={configs.footerMessage}
                    onChange={(e) => setConfigs({ ...configs, footerMessage: e.target.value })}
                    className="w-full text-xs font-semibold px-4 h-11 bg-[#F5F7FA] border border-gray-200 rounded-xl focus:border-accent text-gray-900"
                  />
                  <p className="text-[10px] text-gray-400 font-medium">Mostrado no rodapé das etiquetas geradas internamente para reforçar sua marca.</p>
                </div>

                {/* Toggles */}
                <div className="md:col-span-2 grid grid-cols-1 md:grid-cols-2 gap-4 pt-2">
                  {/* show company logo */}
                  <label className="flex items-center gap-3 p-4 bg-[#F5F7FA] rounded-2xl border border-gray-100 cursor-pointer hover:bg-gray-100/50 transition-colors">
                    <input
                      id="input-show-logo"
                      type="checkbox"
                      checked={configs.showCompanyLogo}
                      onChange={(e) => setConfigs({ ...configs, showCompanyLogo: e.target.checked })}
                      className="w-4.5 h-4.5 text-accent rounded-sm focus:ring-accent border-gray-300"
                    />
                    <div>
                      <span className="block text-xs font-bold text-gray-805">Imprimir Logotipo de Parceria</span>
                      <span className="block text-[10px] text-gray-400">Inclui o logotipo do Mercado Livre / Irmãos Pimenta na parte superior.</span>
                    </div>
                  </label>

                  {/* auto print on scan */}
                  <label className="flex items-center gap-3 p-4 bg-[#F5F7FA] rounded-2xl border border-gray-100 cursor-pointer hover:bg-gray-100/50 transition-colors">
                    <input
                      id="input-auto-print"
                      type="checkbox"
                      checked={configs.autoPrintOnScan}
                      onChange={(e) => setConfigs({ ...configs, autoPrintOnScan: e.target.checked })}
                      className="w-4.5 h-4.5 text-accent rounded-sm focus:ring-accent border-gray-300"
                    />
                    <div>
                      <span className="block text-xs font-bold text-gray-805">Impressão Automática no Bip</span>
                      <span className="block text-[10px] text-gray-400">Envia a etiqueta para a impressora imediatamente após escanear o produto.</span>
                    </div>
                  </label>
                </div>
              </div>
            </div>
          </div>

            {/* 3. SEÇÃO ESTOQUE & LOGÍSTICA */}
            <div className="bg-white rounded-2xl border border-gray-100 overflow-hidden mt-6 animate-in fade-in duration-200">
              <div className="bg-gray-50/50 px-6 py-4 border-b border-gray-100 flex items-center gap-3">
                <div className="p-2 bg-accent/10 text-accent rounded-xl">
                  <Sliders size={18} />
                </div>
                <div>
                  <h4 className="text-xs font-black text-gray-900 uppercase tracking-wider">Módulo 3: Regras de Baixa de Estoque & Feedback Sonoro</h4>
                  <p className="text-[10px] text-gray-400 font-medium">Defina o comportamento do estoque no operador e valide bipes audivelmente.</p>
                </div>
              </div>

              <div className="p-6 space-y-6">
                <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
                {/* Default branch for stock writeoff */}
                <div className="space-y-1.5">
                  <label className="text-xs font-bold text-gray-700">Filial de Saída Padrão (E-Commerce)</label>
                  <select
                    id="input-default-branch"
                    value={configs.defaultBranch}
                    onChange={(e) => setConfigs({ ...configs, defaultBranch: e.target.value })}
                    className="w-full text-xs font-semibold px-4 h-11 bg-[#F5F7FA] border border-gray-200 rounded-xl focus:border-accent text-gray-900"
                  >
                    <option value="Todos">Inteligente (Detectar Automatizado)</option>
                    <option value="Irmãos Pimenta">Irmãos Pimenta (Matriz)</option>
                    <option value="Desk On Click">Desk On Click (Filial)</option>
                  </select>
                  <p className="text-[10px] text-gray-400 font-medium font-sans">Força os débitos de estoque do Mercado Livre na unidade configurada.</p>
                </div>

                {/* Stock Deduction Rule Toggle */}
                <div className="space-y-1 bg-[#F5F7FA] p-4 rounded-2xl border border-gray-100 flex flex-col justify-center">
                  <label className="flex items-center gap-3 cursor-pointer">
                    <input
                      id="input-auto-deduct"
                      type="checkbox"
                      checked={configs.autoStockDeduct}
                      onChange={(e) => setConfigs({ ...configs, autoStockDeduct: e.target.checked })}
                      className="w-4.5 h-4.5 text-accent rounded-sm focus:ring-accent border-gray-300"
                    />
                    <div>
                      <span className="block text-xs font-bold text-gray-805">Baixa Física de Estoque Imediata</span>
                      <span className="block text-[10px] text-gray-400">Subtrai o produto do inventário na hora que um bip bem sucedido ocorre.</span>
                    </div>
                  </label>
                </div>

                {/* Sound Alert Settings */}
                <div className="md:col-span-2 space-y-3 pt-2">
                  <label className="flex items-center gap-3 p-4 bg-[#F5F7FA] rounded-2xl border border-gray-100 cursor-pointer hover:bg-gray-100/50 transition-colors">
                    <input
                      id="input-sound-alerts"
                      type="checkbox"
                      checked={configs.soundAlerts}
                      onChange={(e) => setConfigs({ ...configs, soundAlerts: e.target.checked })}
                      className="w-4.5 h-4.5 text-accent rounded-sm focus:ring-accent border-gray-300"
                    />
                    <div>
                      <span className="block text-xs font-bold text-gray-805">Bipes e Alertas Sonoros Ativados</span>
                      <span className="block text-[10px] text-gray-400 font-sans">Emite o feedback acústico de "Sucesso" (positivo duplo) ou "Erro" (buzzer) no operador de expedição.</span>
                    </div>
                  </label>

                  {/* Sound feedback test buttons */}
                  {configs.soundAlerts && (
                    <div className="p-4 bg-gray-50 rounded-2xl border border-gray-150 flex flex-wrap items-center gap-3 animate-in slide-in-from-top-2">
                      <span className="text-[10px] font-bold text-gray-500 uppercase tracking-wider flex items-center gap-1">
                        <Volume2 size={14} /> Testar feedback de bips:
                      </span>
                      <button
                        type="button"
                        onClick={() => playTestAlert('success')}
                        className="px-3 py-1.5 bg-emerald-50 hover:bg-emerald-100 text-emerald-700 text-[10px] font-black rounded-lg border border-emerald-250 transition-all uppercase tracking-wider flex items-center gap-1"
                      >
                        <Check size={11} /> Sucesso
                      </button>
                      <button
                        type="button"
                        onClick={() => playTestAlert('error')}
                        className="px-3 py-1.5 bg-rose-50 hover:bg-rose-100 text-rose-700 text-[10px] font-black rounded-lg border border-rose-250 transition-all uppercase tracking-wider flex items-center gap-1"
                      >
                        <Bell size={11} /> Erro / Alerta
                      </button>
                    </div>
                  )}
                </div>

              </div>
            </div>
          </div>
        </div>
      )}

          {activeTab === 'marketplace' && (
            <div className="space-y-6 animate-in fade-in duration-200" id="subview-config-marketplace">
              <div className="border-b border-gray-100 pb-4 mb-2">
                <h3 className="text-sm font-black text-gray-950 uppercase tracking-wide flex items-center gap-2">
                  <Globe className="w-4 h-4 text-accent" />
                  Integração Mercado Livre
                </h3>
                <p className="text-xs text-gray-500 mt-1">
                  Ative as chaves oficiais e configure as APIs para sincronização contínua de vendas.
                </p>
              </div>

              {/* Status Connection Banner */}
              <div className={`p-6 rounded-3xl border flex flex-col md:flex-row md:items-center justify-between gap-4 transition-all ${
                mlConfig?.sellerId
                  ? 'bg-emerald-50/50 border-emerald-100'
                  : 'bg-amber-50/50 border-amber-100'
              }`}>
                <div className="flex items-center gap-4">
                  <div className="w-12 h-12 bg-white rounded-2xl flex items-center justify-center shadow-sm shrink-0">
                    <img 
                      src="https://http2.mlstatic.com/static/org-img/homes/mercado-libre-icon.png" 
                      alt="Mercado Livre" 
                      className="w-8 h-8 object-contain"
                    />
                  </div>
                  <div>
                    <h4 className="text-sm font-black text-gray-900 uppercase tracking-tight">Status da Conta Integrada</h4>
                    <p className="text-[11px] font-bold uppercase tracking-wider mt-0.5">
                      {mlConfig?.sellerId ? (
                        <span className="text-emerald-700">CONECTADO: {mlConfig.nickname || mlConfig.sellerId}</span>
                      ) : (
                        <span className="text-amber-700">DESCONECTADO / INSTALAÇÃO PENDENTE</span>
                      )}
                    </p>
                  </div>
                </div>

                <button
                  type="button"
                  onClick={() => window.dispatchEvent(new Event('open_ml_config'))}
                  className="px-5 h-10 bg-amber-400 hover:bg-amber-500 text-gray-900 font-black text-[10px] uppercase tracking-widest rounded-xl transition-all shadow-md shrink-0 flex items-center gap-2"
                >
                  <Settings size={14} />
                  {mlConfig?.sellerId ? 'Alterar Chaves' : 'Conectar Mercado Livre'}
                </button>
              </div>

              {/* Interactive Step-by-Step Step guide */}
              <div className="space-y-4">
                <h4 className="text-xs font-black text-gray-900 uppercase tracking-wider flex items-center gap-1.5 pt-2">
                  <Shield size={14} className="text-accent" />
                  Passo a Passo de Configuração API (Sem Intervenção Humana)
                </h4>
                <p className="text-xs text-gray-500 leading-relaxed">
                  Para que o sistema receba cada venda automaticamente (com NF-e e etiquetas de postagem instantâneas), configure o fluxo de webhooks no <strong className="text-gray-900">Mercado Livre Developer Portal</strong>. Siga este roteiro detalhado:
                </p>

                <div className="space-y-3.5 pl-1">
                  {/* Step 1 */}
                  <div className="flex gap-3">
                    <span className="w-5 h-5 rounded-full bg-accent/10 border border-accent/20 flex items-center justify-center text-[10px] font-black text-accent shrink-0">1</span>
                    <div>
                      <p className="text-xs font-bold text-gray-803 leading-tight">Registrar Aplicativo no Mercado Livre Developers</p>
                      <p className="text-[11px] text-gray-500 mt-1 leading-relaxed">
                        Acesse <a href="https://developers.mercadolibre.com.br" target="_blank" rel="noreferrer" className="text-accent font-black hover:underline inline-flex items-center gap-0.5">developers.mercadolivre.com.br <ExternalLink size={10} /></a> e faça login com sua conta comercial de vendedor. Clique em <strong className="text-gray-800">"Criar sua primeira aplicação"</strong> ou <strong className="text-gray-800">"Novo aplicativo"</strong>.
                      </p>
                    </div>
                  </div>

                  {/* Step 2 */}
                  <div className="flex gap-3">
                    <span className="w-5 h-5 rounded-full bg-accent/10 border border-accent/20 flex items-center justify-center text-[10px] font-black text-accent shrink-0">2</span>
                    <div>
                      <p className="text-xs font-bold text-gray-803 leading-tight">Configurar URL de Retorno (Redirect URI)</p>
                      <p className="text-[11px] text-gray-500 mt-1 leading-relaxed">
                        Insira as seguintes URLs permitidas de redirecionamento de autenticação dentro do formulário de cadastro do Mercado Livre:
                        <code className="block mt-1.5 p-2 bg-gray-50 rounded-lg text-[9px] font-mono text-accent select-all overflow-x-auto">
                          https://{window.location.host}/api/mercadolivre/callback
                        </code>
                      </p>
                    </div>
                  </div>

                  {/* Step 3 */}
                  <div className="flex gap-3">
                    <span className="w-5 h-5 rounded-full bg-accent/10 border border-accent/20 flex items-center justify-center text-[10px] font-black text-accent shrink-0">3</span>
                    <div>
                      <p className="text-xs font-bold text-gray-803 leading-tight">Ativar Escopos de Notificações Automáticas e Webhooks</p>
                      <p className="text-[11px] text-gray-500 mt-1 leading-relaxed">
                        Na aba <strong className="text-gray-800">Notifications/Notification Topics</strong> do Portal de Desenvolvedores, ative o envio de tópicos vinculados. Marque as caixas de:
                        <span className="block mt-1 font-bold text-gray-700">✓ orders_v2</span>
                        <span className="block font-bold text-gray-700">✓ shipments</span>
                      </p>
                    </div>
                  </div>

                  {/* Step 4 */}
                  <div className="flex gap-3">
                    <span className="w-5 h-5 rounded-full bg-accent/10 border border-accent/20 flex items-center justify-center text-[10px] font-black text-accent shrink-0">4</span>
                    <div>
                      <p className="text-xs font-bold text-gray-803 leading-tight">Definir Endpoint de Notificações Webhook</p>
                      <p className="text-[11px] text-gray-500 mt-1 leading-relaxed">
                        No campo <em className="text-gray-850 font-bold not-italic">"Notification URL"</em>, configure o endpoint que escutará as requisições em tempo real:
                        <code className="block mt-1.5 p-2 bg-gray-50 rounded-lg text-[9px] font-mono text-accent select-all overflow-x-auto">
                          https://{window.location.host}/api/mercadolivre/webhooks
                        </code>
                        Pronto! O servidor receberá as ações instantâneas a cada clique de pagamento ou envio ocorrido no marketplace.
                      </p>
                    </div>
                  </div>

                  {/* Step 5 */}
                  <div className="flex gap-3">
                    <span className="w-5 h-5 rounded-full bg-accent/10 border border-accent/20 flex items-center justify-center text-[10px] font-black text-accent shrink-0">5</span>
                    <div>
                      <p className="text-xs font-bold text-gray-803 leading-tight">Vincular Credenciais</p>
                      <p className="text-[11px] text-gray-500 mt-1 leading-relaxed">
                        Copie o <strong className="text-gray-800">App ID</strong>, <strong className="text-gray-800">Client Secret</strong> e o <strong className="text-gray-800">Seller ID</strong> gerados, clique no botão <strong className="text-gray-800 font-bold hover:brightness-110">"Conectar Mercado Livre"</strong> acima e cole as chaves. O sistema iniciará a comunicação automatizada segura!
                      </p>
                    </div>
                  </div>

                </div>
              </div>
            </div>
          )}

        </div>

      </div>

    </div>
  );
}
