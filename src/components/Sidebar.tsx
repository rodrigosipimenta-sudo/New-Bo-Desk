import React from 'react';
import { 
  LayoutGrid, 
  Package, 
  ShoppingCart, 
  Receipt, 
  Users, 
  Car, 
  CreditCard, 
  PieChart, 
  History, 
  RefreshCw, 
  FileSpreadsheet, 
  Image, 
  Upload, 
  Send,
  Link2Off, 
  List, 
  Layers, 
  ShieldCheck, 
  Truck,
  Tag,
  ChevronDown, 
  MoreVertical, 
  TrendingUp, 
  BarChart3,
  Globe,
  Settings,
  Briefcase,
  Printer,
  Trash2,
  Eye,
  AlertTriangle,
  RotateCcw,
  Save,
  ChevronRight,
  FileText,
  ArrowUp,
  ArrowDown,
  User as UserIcon,
  Building,
  Store,
  Database
} from 'lucide-react';
import { cn } from '../lib/utils';
import { User } from 'firebase/auth';
import { AppPermissions } from '../types';

interface SidebarProps {
  currentView: string;
  setCurrentView: (view: any) => void;
  user: any;
  hasPermission: (module: keyof AppPermissions) => boolean;
  isProductsSubMenuOpen: boolean;
  setIsProductsSubMenuOpen: (open: boolean) => void;
  isSalesSubMenuOpen: boolean;
  setIsSalesSubMenuOpen: (open: boolean) => void;
  isRegistrationsSubMenuOpen: boolean;
  setIsRegistrationsSubMenuOpen: (open: boolean) => void;
  isFinanceSubMenuOpen: boolean;
  setIsFinanceSubMenuOpen: (open: boolean) => void;
  isUserSubMenuOpen: boolean;
  setIsUserSubMenuOpen: (open: boolean) => void;
  isReportsSubMenuOpen: boolean;
  setIsReportsSubMenuOpen: (open: boolean) => void;
  userSubView: string;
  setUserSubView: (view: any) => void;
  toggleSubMenu: (menu: any) => void;
  setIsSystemWipeModalOpen: (open: boolean) => void;
  vendasActiveTab: string;
  setVendasActiveTab: (tab: any) => void;
  setIsSaleModalOpen: (open: boolean) => void;
  selectedStockBranchFilter?: 'Todos' | 'Matriz' | 'Filial';
  setSelectedStockBranchFilter?: (filter: 'Todos' | 'Matriz' | 'Filial') => void;
}

const Sidebar: React.FC<SidebarProps> = ({
  currentView,
  setCurrentView,
  user,
  hasPermission,
  isProductsSubMenuOpen,
  isSalesSubMenuOpen,
  isRegistrationsSubMenuOpen,
  isFinanceSubMenuOpen,
  isUserSubMenuOpen,
  isReportsSubMenuOpen,
  userSubView,
  setUserSubView,
  toggleSubMenu,
  setIsSystemWipeModalOpen,
  vendasActiveTab,
  setVendasActiveTab,
  setIsSaleModalOpen,
  selectedStockBranchFilter = 'Todos',
  setSelectedStockBranchFilter
}) => {
  const [isConfigSubMenuOpen, setIsConfigSubMenuOpen] = React.useState(false);

  return (
    <aside className="fixed left-0 top-16 bottom-0 w-64 bg-white border-r border-[#dee2e6] overflow-y-auto z-20 hidden lg:block">
      <nav className="p-4 space-y-2">
        {/* Dashboard */}
        {hasPermission('dashboard') && (
          <button
            id="nav-dashboard"
            onClick={() => setCurrentView('dashboard')}
            className={cn(
              "w-full flex items-center gap-3 px-4 py-3 rounded-lg text-sm font-medium transition-all group",
              currentView === 'dashboard' ? "bg-accent/10 text-accent font-bold" : "text-gray-600 hover:text-gray-900 hover:bg-gray-50"
            )}
          >
            <div className={cn("w-1.5 h-1.5 rounded-full transition-colors", currentView === 'dashboard' ? "bg-accent" : "bg-gray-300 group-hover:bg-accent")} />
            <LayoutGrid size={20} />
            Dashboard
          </button>
        )}

        {/* --- ESTOQUE --- */}
        <div className="pt-4 pb-1">
          <div className="px-4 text-[10px] font-bold text-gray-500 uppercase tracking-widest flex items-center gap-2">
            Inventário & Materiais
            <div className="h-px flex-1 bg-gray-100" />
          </div>
        </div>
        
        {hasPermission('estoque') && (
          <div>
            <button
              id="menu-estoque"
              onClick={() => toggleSubMenu('products')}
              className={cn(
                "w-full flex items-center justify-between px-4 py-3 rounded-lg text-sm font-medium transition-all group",
                (currentView === 'estoque' || currentView === 'fotos' || currentView === 'importar' || currentView === 'estoque-filiais' || currentView === 'anuncios') 
                  ? "bg-accent/10 text-accent font-bold" : "text-gray-600 hover:text-gray-900 hover:bg-gray-50"
              )}
            >
              <div className="flex items-center gap-3">
                <div className={cn("w-1.5 h-1.5 rounded-full transition-colors", (currentView === 'estoque' || currentView === 'fotos' || currentView === 'importar' || currentView === 'estoque-filiais' || currentView === 'anuncios') ? "bg-accent" : "bg-gray-300")} />
                <Package size={20} />
                <span>Estoque</span>
              </div>
              <ChevronDown size={16} className={cn("transition-transform duration-200", isProductsSubMenuOpen && "rotate-180")} />
            </button>
            
            {isProductsSubMenuOpen && (
              <div className="mt-1 ml-4 pl-4 border-l border-gray-100 space-y-1">
                {[
                  { label: 'Produtos', view: 'estoque', icon: Layers },
                  { label: 'Estoques', view: 'estoque-filiais', icon: Globe },
                  { label: 'Gerenciar Anúncios', view: 'anuncios', icon: TrendingUp },
                  { label: 'Banco de Fotos', view: 'fotos', icon: Image },
                  { label: 'Imp. Produtos', view: 'importar', icon: Upload }
                ].map((item) => {
                  const isActive = item.view === 'estoque' 
                    ? (currentView === 'estoque')
                    : currentView === item.view;

                  return (
                    <button
                      key={item.label}
                      onClick={() => {
                        setCurrentView(item.view as any);
                        if (item.view === 'estoque' && setSelectedStockBranchFilter) {
                          setSelectedStockBranchFilter('Todos');
                        }
                      }}
                      className={cn(
                        "w-full flex items-center gap-3 px-4 py-2.5 rounded-lg text-xs font-medium transition-all group",
                        isActive ? "text-accent bg-accent/5 font-bold" : "text-gray-500 hover:text-gray-900 hover:bg-gray-50"
                      )}
                    >
                      <div className={cn("w-0.5 h-0.5 rounded-full", isActive ? "bg-accent" : "bg-gray-300")} />
                      <item.icon size={16} className={cn(isActive ? "text-accent" : "text-gray-400 group-hover:text-accent transition-colors")} />
                      {item.label}
                    </button>
                  );
                })}
              </div>
            )}
          </div>
        )}

        {/* --- VENDAS --- */}
        <div className="pt-4 pb-1">
          <div className="px-4 text-[10px] font-bold text-gray-500 uppercase tracking-widest flex items-center gap-2">
            Comercial e Vendas
            <div className="h-px flex-1 bg-gray-100" />
          </div>
        </div>

        {hasPermission('vendas') && (
          <div>
            <button
              id="menu-vendas"
              onClick={() => toggleSubMenu('sales')}
              className={cn(
                "w-full flex items-center justify-between px-4 py-3 rounded-lg text-sm font-medium transition-all group",
                (currentView === 'vendas-lista' || currentView === 'vendas-expedicao' || currentView === 'orcamentos-lista' || currentView === 'inter-branch' || currentView === 'marketplace-config') 
                  ? "bg-accent/10 text-accent font-bold" : "text-gray-600 hover:text-gray-900 hover:bg-gray-50"
              )}
            >
              <div className="flex items-center gap-3">
                <div className={cn("w-1.5 h-1.5 rounded-full transition-colors", (currentView === 'vendas-lista' || currentView === 'vendas-expedicao' || currentView === 'orcamentos-lista' || currentView === 'inter-branch' || currentView === 'marketplace-config') ? "bg-accent" : "bg-gray-300")} />
                <ShoppingCart size={20} />
                <span>Comercial</span>
              </div>
              <ChevronDown size={16} className={cn("transition-transform duration-200", isSalesSubMenuOpen && "rotate-180")} />
            </button>
            
            {isSalesSubMenuOpen && (
              <div className="mt-1 ml-4 pl-4 border-l border-gray-100 space-y-1">
                {[
                  { label: 'Painel Vendas', view: 'vendas-lista', tab: 'vendas', icon: Receipt },
                  { label: 'Orçamentos', view: 'vendas-lista', tab: 'orcamentos', icon: FileText },
                  { label: 'Nova Venda', view: 'vendas-lista', tab: 'vendas', icon: ShoppingCart },
                  { label: 'Expedição M.L.', view: 'vendas-expedicao', icon: Truck }
                ].map((item) => (
                  <button
                    key={item.label}
                    onClick={() => {
                      setCurrentView(item.view as any);
                      if (item.tab) {
                        setVendasActiveTab(item.tab as any);
                        if (item.label === 'Nova Venda') {
                          setIsSaleModalOpen(true);
                        }
                      }
                    }}
                    className={cn(
                      "w-full flex items-center gap-3 px-4 py-2.5 rounded-lg text-xs font-medium transition-all group",
                      (currentView === item.view && (item.label === 'Nova Venda' ? false : (item.tab ? vendasActiveTab === item.tab : true))) 
                        ? "text-accent bg-accent/5 font-bold" : "text-gray-500 hover:text-gray-900 hover:bg-gray-50"
                    )}
                  >
                    <div className={cn("w-0.5 h-0.5 rounded-full", (currentView === item.view && (item.label === 'Nova Venda' ? false : (item.tab ? vendasActiveTab === item.tab : true))) ? "bg-accent" : "bg-gray-300")} />
                    <item.icon size={16} className={cn((currentView === item.view && (item.label === 'Nova Venda' ? false : (item.tab ? vendasActiveTab === item.tab : true))) ? "text-accent" : "text-gray-400 group-hover:text-accent transition-colors")} />
                    {item.label}
                  </button>
                ))}
              </div>
            )}
          </div>
        )}


        {/* --- FINANCEIRO --- */}
        <div className="pt-4 pb-1">
          <div className="px-4 text-[10px] font-bold text-gray-500 uppercase tracking-widest flex items-center gap-2">
            Gestão Financeira
            <div className="h-px flex-1 bg-gray-100" />
          </div>
        </div>

        {hasPermission('financeiro') && (
          <div>
            <button
              id="menu-financeiro"
              onClick={() => toggleSubMenu('finance')}
              className={cn(
                "w-full flex items-center justify-between px-4 py-3 rounded-lg text-sm font-medium transition-all group",
                (currentView.startsWith('financeiro') || currentView === 'nfe-mapeamento') ? "bg-accent/10 text-accent font-bold" : "text-gray-600 hover:text-gray-900 hover:bg-gray-50"
              )}
            >
              <div className="flex items-center gap-3">
                <div className={cn("w-1 h-1 rounded-full", (currentView.startsWith('financeiro') || currentView === 'nfe-mapeamento') ? "bg-accent" : "bg-gray-300")} />
                <CreditCard size={20} />
                Financeiro
              </div>
              <ChevronDown size={16} className={cn("transition-transform duration-200", isFinanceSubMenuOpen && "rotate-180")} />
            </button>
            
            {isFinanceSubMenuOpen && (
              <div className="mt-1 ml-4 pl-4 border-l border-gray-100 space-y-1">
                {[
                  { label: 'Contas a Pagar', view: 'financeiro-pagar', icon: ArrowUp },
                  { label: 'Contas a Receber', view: 'financeiro-receber', icon: ArrowDown },
                  { label: 'Apurar Entrada', view: 'financeiro-entrada', icon: PieChart },
                  { label: 'Entrada de Notas (XML)', view: 'nfe-mapeamento', icon: Upload },
                  { label: 'Saída de Notas (XML)', view: 'financeiro-nfe-saida', icon: FileText },
                  { label: 'Consumo/Insumos', view: 'financeiro-despesas', icon: Briefcase },
                  { label: 'Cfg. Fornecedores', view: 'financeiro-config-fornecedor', icon: Settings }
                ].map((item) => (
                  <button
                    key={item.view}
                    onClick={() => setCurrentView(item.view as any)}
                    className={cn(
                      "w-full flex items-center gap-3 px-4 py-2.5 rounded-lg text-xs font-medium transition-all group",
                      currentView === item.view ? "bg-accent/5 text-accent font-bold" : "text-gray-500 hover:text-gray-900 hover:bg-gray-50"
                    )}
                  >
                    <div className={cn("w-1 h-1 rounded-full", currentView === item.view ? "bg-accent" : "bg-gray-300")} />
                    <item.icon size={16} className={cn(currentView === item.view ? "text-accent" : "text-gray-400 group-hover:text-accent transition-colors")} />
                    {item.label}
                  </button>
                ))}
              </div>
            )}
          </div>
        )}

        {/* --- CADASTROS --- */}
        <div className="pt-4 pb-1">
          <div className="px-4 text-[10px] font-bold text-gray-500 uppercase tracking-widest flex items-center gap-2">
            Base de Dados
            <div className="h-px flex-1 bg-gray-100" />
          </div>
        </div>

        {hasPermission('clientes') && (
          <div>
            <button
              id="menu-cadastros"
              onClick={() => toggleSubMenu('registrations')}
              className={cn(
                "w-full flex items-center justify-between px-4 py-3 rounded-lg text-sm font-medium transition-all group",
                (currentView === 'clientes' || currentView === 'fornecedores' || currentView === 'veiculos' || currentView === 'empresas') ? "bg-accent/10 text-accent font-bold" : "text-gray-600 hover:text-gray-900 hover:bg-gray-50"
              )}
            >
              <div className="flex items-center gap-3">
                <div className={cn("w-1 h-1 rounded-full", (currentView === 'clientes' || currentView === 'fornecedores' || currentView === 'veiculos' || currentView === 'empresas') ? "bg-accent" : "bg-gray-300")} />
                <Users size={20} />
                Cadastros
              </div>
              <ChevronDown size={16} className={cn("transition-transform duration-200", isRegistrationsSubMenuOpen && "rotate-180")} />
            </button>
            
            {isRegistrationsSubMenuOpen && (
              <div className="mt-1 ml-4 pl-4 border-l border-gray-100 space-y-1">
                {[
                  { label: 'Clientes', view: 'clientes', icon: Users },
                  { label: 'Fornecedores', view: 'fornecedores', icon: Truck },
                  { label: 'Veículos', view: 'veiculos', icon: Car },
                  { label: 'Empresas', view: 'empresas', icon: Building }
                ].map((item) => (
                   <button
                    key={item.view}
                    onClick={() => setCurrentView(item.view as any)}
                    className={cn(
                      "w-full flex items-center gap-3 px-4 py-2.5 rounded-lg text-xs font-medium transition-all group",
                      currentView === item.view ? "bg-accent/5 text-accent font-bold" : "text-gray-500 hover:text-gray-900 hover:bg-gray-50"
                    )}
                  >
                    <div className={cn("w-1 h-1 rounded-full", currentView === item.view ? "bg-accent" : "bg-gray-300")} />
                    <item.icon size={16} className={cn(currentView === item.view ? "text-accent" : "text-gray-400 group-hover:text-accent transition-colors")} />
                    {item.label}
                  </button>
                ))}
              </div>
            )}
          </div>
        )}

        {/* --- RELATÓRIOS --- */}
        <div className="pt-4 pb-1">
          <div className="px-4 text-[10px] font-bold text-gray-500 uppercase tracking-widest flex items-center gap-2">
            Inteligência
            <div className="h-px flex-1 bg-gray-100" />
          </div>
        </div>

        {(hasPermission('estoque') || hasPermission('vendas')) && (
          <div>
            <button
               id="menu-relatorios"
               onClick={() => toggleSubMenu('reports')}
               className={cn(
                 "w-full flex items-center justify-between px-4 py-3 rounded-lg text-sm font-medium transition-all group",
                 (currentView === 'relatorio-estoque' || currentView === 'movimentacao' || currentView === 'reconciliacao') ? "bg-accent/10 text-accent font-bold" : "text-gray-600 hover:text-gray-900 hover:bg-gray-50"
               )}
            >
               <div className="flex items-center gap-3">
                 <div className={cn("w-1 h-1 rounded-full", (currentView === 'relatorio-estoque' || currentView === 'movimentacao' || currentView === 'reconciliacao') ? "bg-accent" : "bg-gray-300")} />
                 <BarChart3 size={20} />
                 Relatórios
               </div>
               <ChevronDown size={16} className={cn("transition-transform duration-200", isReportsSubMenuOpen && "rotate-180")} />
            </button>
            {isReportsSubMenuOpen && (
               <div className="mt-1 ml-4 pl-4 border-l border-gray-100 space-y-1">
                 {[
                   { label: 'Relatório Inventário', view: 'relatorio-estoque', icon: PieChart },
                   { label: 'Relatório Movimentação', view: 'movimentacao', icon: History },
                   { label: 'Relatório Reconciliação', view: 'reconciliacao', icon: RefreshCw }
                 ].map((item) => (
                   <button
                    key={item.view}
                    onClick={() => setCurrentView(item.view as any)}
                    className={cn(
                      "w-full flex items-center gap-3 px-4 py-2.5 rounded-lg text-xs font-medium transition-all group",
                      currentView === item.view ? "bg-accent/5 text-accent font-bold" : "text-gray-500 hover:text-gray-900 hover:bg-gray-50"
                    )}
                  >
                    <div className={cn("w-1 h-1 rounded-full", currentView === item.view ? "bg-accent" : "bg-gray-300")} />
                    <item.icon size={16} className={cn(currentView === item.view ? "text-accent" : "text-gray-400 group-hover:text-accent transition-colors")} />
                    {item.label}
                  </button>
                 ))}
               </div>
            )}
          </div>
        )}

        {/* --- USUÁRIO & CONFIGS --- */}
        <div className="pt-8 pb-1">
          <div className="px-4 text-[10px] font-bold text-gray-500 uppercase tracking-widest flex items-center gap-2">
            Sistema & Ajustes
            <div className="h-px flex-1 bg-gray-100" />
          </div>
        </div>

        {hasPermission('usuarios') && (
          <div>
            <button
              id="menu-usuarios"
              onClick={() => toggleSubMenu('user')}
              className={cn(
                "w-full flex items-center justify-between px-4 py-3 rounded-lg text-sm font-medium transition-all group",
                currentView === 'usuario' ? "bg-accent/10 text-accent font-bold" : "text-gray-600 hover:text-gray-900 hover:bg-gray-50"
              )}
            >
              <div className="flex items-center gap-3">
                <div className={cn("w-1.5 h-1.5 rounded-full transition-colors", currentView === 'usuario' ? "bg-accent" : "bg-gray-300 group-hover:bg-accent")} />
                <UserIcon size={20} />
                Usuários & Funções
              </div>
              <ChevronDown size={16} className={cn("transition-transform duration-200", isUserSubMenuOpen && "rotate-180")} />
            </button>
            
            {isUserSubMenuOpen && (
              <div className="mt-1 ml-4 pl-4 border-l border-gray-100 space-y-1">
                {[
                  { label: 'Equipe', subView: 'lista' },
                  { label: 'Níveis de Acesso', subView: 'funcoes' }
                ].map((item) => (
                  <button
                    key={item.subView}
                    onClick={() => {
                      setCurrentView('usuario');
                      setUserSubView(item.subView as any);
                    }}
                    className={cn(
                      "w-full flex items-center gap-3 px-4 py-2.5 rounded-lg text-xs font-medium transition-all group",
                      (currentView === 'usuario' && userSubView === item.subView) 
                        ? "bg-accent/5 text-accent font-bold" : "text-gray-500 hover:text-gray-900 hover:bg-gray-50"
                    )}
                  >
                    <div className={cn("w-1 h-1 rounded-full", (currentView === 'usuario' && userSubView === item.subView) ? "bg-accent" : "bg-gray-300")} />
                    {item.label}
                  </button>
                ))}
              </div>
            )}
          </div>
        )}

        {(user?.uid === 'admin-rodrigo' || user?.role === 'Administrador' || user?.role === 'Presidente') && (
          <button
            id="nav-tabelas"
            onClick={() => setCurrentView('tabelas')}
            className={cn(
              "w-full flex items-center gap-3 px-4 py-3 rounded-lg text-sm font-medium transition-all group",
              currentView === 'tabelas' ? "bg-accent/10 text-accent font-bold" : "text-gray-600 hover:text-gray-900 hover:bg-gray-50"
            )}
          >
            <div className={cn("w-1 h-1 rounded-full", currentView === 'tabelas' ? "bg-accent" : "bg-gray-300 group-hover:bg-accent")} />
            <Layers size={20} />
            Tabelas de Preço
          </button>
        )}

        {/* --- CONFIGURAÇÕES DO SISTEMA --- */}
        {(user?.uid === 'admin-rodrigo' || user?.role === 'Administrador' || user?.role === 'Presidente') && (
          <div>
            <button
              id="menu-configuracoes-sistema"
              onClick={() => setIsConfigSubMenuOpen(!isConfigSubMenuOpen)}
              className={cn(
                "w-full flex items-center justify-between px-4 py-3 rounded-lg text-sm font-medium transition-all group",
                currentView === 'configuracao-sistema' ? "bg-accent/10 text-accent font-bold" : "text-gray-600 hover:text-gray-900 hover:bg-gray-50"
              )}
            >
              <div className="flex items-center gap-3">
                <div className={cn("w-1.5 h-1.5 rounded-full transition-colors", currentView === 'configuracao-sistema' ? "bg-accent" : "bg-gray-300")} />
                <Settings size={20} />
                <span>Configurações</span>
              </div>
              <ChevronDown size={16} className={cn("transition-transform duration-200", isConfigSubMenuOpen && "rotate-180")} />
            </button>
            
            {isConfigSubMenuOpen && (
              <div className="mt-1 ml-4 pl-4 border-l border-gray-100 space-y-1">
                {[
                  { label: 'Config. Expedição', tab: 'expedition', icon: Truck },
                  { label: 'Mercado Livre', tab: 'marketplace', icon: Globe }
                ].map((item) => (
                  <button
                    key={item.tab}
                    onClick={() => {
                      setCurrentView('configuracao-sistema');
                      setTimeout(() => {
                        window.dispatchEvent(new CustomEvent('set_system_config_tab', { detail: item.tab }));
                      }, 100);
                    }}
                    className={cn(
                      "w-full flex items-center gap-3 px-4 py-2.5 rounded-lg text-xs font-semibold transition-all group",
                      currentView === 'configuracao-sistema' ? "text-accent font-bold" : "text-gray-500 hover:text-gray-900 hover:bg-gray-50"
                    )}
                  >
                    <div className={cn("w-0.5 h-0.5 rounded-full", currentView === 'configuracao-sistema' ? "bg-accent" : "bg-gray-300")} />
                    <item.icon size={15} className={cn(currentView === 'configuracao-sistema' ? "text-accent" : "text-gray-400 group-hover:text-accent transition-colors")} />
                    {item.label}
                  </button>
                ))}
              </div>
            )}
          </div>
        )}

        {/* WIPE DATA - ONLY FOR ADMIN */}
        {(user?.role === 'Administrador' || user?.role === 'Presidente' || user?.uid === 'admin-rodrigo') && (
          <div className="pt-8 px-4">
            <button
              onClick={() => setIsSystemWipeModalOpen(true)}
              className="w-full flex items-center gap-3 px-4 py-3 rounded-xl text-[10px] font-black uppercase tracking-widest text-rose-500 hover:text-white hover:bg-rose-500 transition-all border border-rose-100 hover:border-rose-500 shadow-sm"
            >
              <RotateCcw size={16} />
              Limpar Todos os Dados
            </button>
          </div>
        )}
      </nav>
    </aside>
  );
};


export default Sidebar;
