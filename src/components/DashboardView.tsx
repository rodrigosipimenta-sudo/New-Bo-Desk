import React from 'react';
import { 
  TrendingUp, 
  ShoppingCart, 
  BarChart3, 
  Package, 
  ArrowUp, 
  ArrowDown, 
  PieChart, 
  RefreshCw, 
  Filter,
  FileText
} from 'lucide-react';
import { cn } from '../lib/utils';
import { Sale, Product } from '../types';

interface DashboardViewProps {
  stats: any;
  branch: string;
  setBranch: (branch: string) => void;
  branches: {id: string, name: string}[];
  onSyncMl: () => void;
  isSyncingMl: boolean;
}

const DashboardView: React.FC<DashboardViewProps> = ({ 
  stats, 
  branch, 
  setBranch, 
  branches,
  onSyncMl,
  isSyncingMl
}) => {
  return (
    <div className="space-y-8 animate-in fade-in duration-500">
      {/* Welcome & Filter */}
      <div className="flex flex-col md:flex-row md:items-center justify-between gap-4 bg-white p-6 rounded-2xl border border-gray-100 shadow-sm">
        <div>
          <h2 className="text-2xl font-bold text-gray-900 tracking-tight">Painel de Controle</h2>
          <p className="text-gray-500 text-sm mt-1">Visão geral do desempenho e saúde do seu estoque.</p>
        </div>
        <div className="flex items-center gap-3">
          <div className="flex bg-gray-50 rounded-xl p-1 border border-gray-100 shadow-inner">
            <button
              onClick={() => setBranch('Geral')}
              className={cn(
                "px-4 py-2 rounded-lg text-xs font-semibold transition-all duration-200",
                branch === 'Geral' ? "bg-accent text-white shadow-lg" : "text-gray-500 hover:text-gray-900"
              )}
            >
              Geral
            </button>
            {branches.map(b => (
              <button
                key={b.id}
                onClick={() => setBranch(b.name)}
                className={cn(
                  "px-4 py-2 rounded-lg text-xs font-semibold transition-all duration-200",
                  branch === b.name ? "bg-accent text-white shadow-lg" : "text-gray-500 hover:text-gray-900"
                )}
              >
                {b.name}
              </button>
            ))}
          </div>
          <button 
            onClick={onSyncMl}
            disabled={isSyncingMl}
            className="flex items-center gap-2 px-4 py-3 bg-white text-gray-900 rounded-xl text-sm font-semibold hover:bg-gray-50 transition-all border border-gray-100 shadow-sm group disabled:opacity-50"
          >
            <RefreshCw size={18} className={cn("text-accent group-hover:rotate-180 transition-transform duration-500", isSyncingMl && "animate-spin")} />
            {isSyncingMl ? 'Sincronizando...' : 'Sincronizar ML'}
          </button>
        </div>
      </div>

      {/* Main Stats Grid */}
      <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 xl:grid-cols-5 gap-6">
        {[
          { 
            label: 'Valor Real Vendido (Faturamento XML)', 
            value: stats.monthlyTotalXmlValue !== undefined ? stats.monthlyTotalXmlValue : stats.monthlyTotalSold, 
            icon: FileText, 
            color: 'text-sky-400', 
            bg: 'bg-sky-400/10',
            sub: 'Base de cálculo de imposto vinda do XML'
          },
          { 
            label: 'Valor Total Vendido (Faturamento Líquido)', 
            value: stats.monthlyTotalSold, 
            icon: ShoppingCart, 
            color: 'text-blue-400', 
            bg: 'bg-blue-400/10', 
            growth: stats.monthlyGrowth 
          },
          { 
            label: 'Lucro Bruto Operacional (Total Bruto)', 
            value: stats.monthlyGrossProfit, 
            icon: BarChart3, 
            color: 'text-purple-400', 
            bg: 'bg-purple-400/10', 
            sub: `Custo de Aquisição (COGS): R$ ${stats.monthlyCogs.toLocaleString('pt-BR', { minimumFractionDigits: 2, maximumFractionDigits: 2 })}` 
          },
          { 
            label: 'Lucro Líquido Real (Valor Real)', 
            value: stats.monthlyNetProfit, 
            icon: TrendingUp, 
            color: 'text-emerald-400', 
            bg: 'bg-emerald-400/10', 
            sub: 'Após taxas, fretes e despesas adicionais' 
          },
          { 
            label: 'Margem Líquida Média', 
            value: stats.profitMargin, 
            icon: PieChart, 
            color: 'text-amber-400', 
            bg: 'bg-amber-400/10', 
            isPercent: true 
          }
        ].map((stat, idx) => (
          <div key={idx} className="bg-white p-6 rounded-2xl border border-gray-100 shadow-sm hover:border-accent/10 transition-all hover:scale-[1.02] duration-300 group">
            <div className="flex items-start justify-between">
              <div className={cn("p-3 rounded-xl", stat.bg)}>
                <stat.icon className={stat.color} size={24} />
              </div>
              {stat.growth !== undefined && (
                <div className={cn("flex items-center gap-1 text-xs font-bold px-2 py-1 rounded-full", stat.growth >= 0 ? "text-emerald-600 bg-emerald-50" : "text-rose-600 bg-rose-50")}>
                  {stat.growth >= 0 ? <ArrowUp size={12} /> : <ArrowDown size={12} />}
                  {Math.abs(stat.growth).toFixed(1)}%
                </div>
              )}
            </div>
            <div className="mt-4">
              <p className="text-gray-400 text-[10px] font-black uppercase tracking-widest">{stat.label}</p>
              <h3 className="text-2xl font-black text-gray-900 mt-1">
                {stat.isPercent ? `${stat.value.toFixed(1)}%` : `R$ ${stat.value.toLocaleString('pt-BR', { minimumFractionDigits: 2, maximumFractionDigits: 2 })}`}
              </h3>
              {stat.sub && <p className="text-gray-400 text-[9px] mt-1 font-bold uppercase">{stat.sub}</p>}
            </div>
          </div>
        ))}
      </div>

      <div className="grid grid-cols-1 lg:grid-cols-3 gap-6">
        {/* Performance Chart Placeholder / Real Visualization */}
        <div className="lg:col-span-2 bg-white p-8 rounded-2xl border border-gray-100 shadow-sm">
          <div className="flex items-center justify-between mb-8">
            <div>
              <h3 className="text-lg font-black text-gray-900 uppercase tracking-tight">Fluxo de Caixa Mensal</h3>
              <p className="text-gray-500 text-xs mt-1">Comparativo entre custo de aquisição e lucro bruto.</p>
            </div>
            <select className="bg-gray-50 text-gray-900 text-[10px] font-black uppercase tracking-widest border border-gray-100 rounded-lg px-3 py-2 outline-none focus:ring-2 focus:ring-accent shadow-inner">
              <option>Últimos 6 meses</option>
              <option>Últimos 12 meses</option>
            </select>
          </div>
          
          {/* Progress Bars / Chart Visualization */}
          <div className="space-y-6">
            <div>
              <div className="flex justify-between items-end mb-2">
                <span className="text-gray-400 text-[10px] font-black uppercase tracking-widest">Custo de Mercadoria Vendida (CMV)</span>
                <span className="text-gray-900 text-sm font-black">R$ {stats.monthlyCogs.toLocaleString('pt-BR', { minimumFractionDigits: 2, maximumFractionDigits: 2 })}</span>
              </div>
              <div className="h-2 w-full bg-gray-100 rounded-full overflow-hidden shadow-inner">
                <div className="h-full bg-blue-500 rounded-full shadow-sm transition-all duration-1000" style={{ width: `${Math.min(100, (stats.monthlyCogs / (stats.monthlyTotalSold || 1)) * 100)}%` }} />
              </div>
            </div>
            <div>
              <div className="flex justify-between items-end mb-2">
                <span className="text-gray-400 text-[10px] font-black uppercase tracking-widest">Imposto Simples Nacional (Est.)</span>
                <div className="text-right">
                  <span className="text-rose-600 text-sm font-black block">R$ {stats.monthlySimplesTax.toLocaleString('pt-BR', { minimumFractionDigits: 2, maximumFractionDigits: 2 })}</span>
                  <span className="text-[9px] font-bold text-gray-400 uppercase tracking-tighter">Taxa Efetiva: {stats.effectiveTaxRate.toFixed(2)}% | RBT12: R$ {stats.rbt12.toLocaleString('pt-BR')}</span>
                </div>
              </div>
              <div className="h-2 w-full bg-gray-100 rounded-full overflow-hidden shadow-inner">
                <div className="h-full bg-rose-500 rounded-full shadow-sm transition-all duration-1000" style={{ width: `${Math.min(100, (stats.monthlySimplesTax / (stats.monthlyTotalSold || 1)) * 100)}%` }} />
              </div>
            </div>
            <div>
              <div className="flex justify-between items-end mb-2">
                <span className="text-gray-400 text-[10px] font-black uppercase tracking-widest">Valor Total Vendido (Faturamento Líquido)</span>
                <span className="text-gray-900 text-sm font-black">R$ {stats.monthlyTotalSold.toLocaleString('pt-BR', { minimumFractionDigits: 2, maximumFractionDigits: 2 })}</span>
              </div>
              <div className="h-2 w-full bg-gray-100 rounded-full overflow-hidden shadow-inner">
                <div className="h-full bg-emerald-500 rounded-full shadow-sm transition-all duration-1000" style={{ width: '100%' }} />
              </div>
            </div>
            <div className="p-4 bg-gray-50 rounded-xl border border-gray-100 mt-8">
              <div className="flex items-center gap-3">
                <div className="p-2 bg-emerald-100 rounded-lg">
                  <TrendingUp className="text-emerald-600" size={20} />
                </div>
                <div>
                  <p className="text-gray-400 text-[10px] font-black uppercase tracking-widest leading-none mb-1">Lucro Líquido Real (Mês)</p>
                  <p className="text-gray-900 font-black">R$ {stats.monthlyNetProfit.toLocaleString('pt-BR', { minimumFractionDigits: 2, maximumFractionDigits: 2 })}</p>
                </div>
              </div>
            </div>
          </div>
        </div>

        {/* Top Products */}
        <div className="bg-white p-8 rounded-2xl border border-gray-100 shadow-sm">
          <h3 className="text-lg font-black text-gray-900 uppercase tracking-tight mb-6">Top Produtos (Saída)</h3>
          <div className="space-y-5">
            {stats.topProducts.length > 0 ? stats.topProducts.map((prod: any, idx: number) => (
              <div key={idx} className="flex items-center gap-4 group">
                <div className="w-8 h-8 rounded-lg bg-gray-50 flex items-center justify-center text-[10px] font-black text-gray-400 group-hover:bg-accent/10 group-hover:text-accent transition-all">
                  #{idx + 1}
                </div>
                <div className="flex-1 min-w-0">
                  <p className="text-gray-900 text-sm font-black truncate group-hover:text-accent transition-colors uppercase tracking-tight">{prod.description}</p>
                  <p className="text-gray-400 text-[10px] font-bold uppercase tracking-widest">{prod.quantity} unidades vendidas</p>
                </div>
                <div className="text-right">
                  <p className="text-gray-900 text-xs font-black group-hover:scale-110 transition-transform">R$ {prod.total.toLocaleString('pt-BR', { minimumFractionDigits: 2, maximumFractionDigits: 2 })}</p>
                </div>
              </div>
            )) : (
              <div className="text-center py-10 opacity-50">
                <Package size={40} className="mx-auto mb-3 text-gray-200" />
                <p className="text-gray-400 text-sm font-black uppercase tracking-widest">Sem dados</p>
              </div>
            )}
          </div>
        </div>
      </div>
    </div>
  );
};

export default React.memo(DashboardView);
