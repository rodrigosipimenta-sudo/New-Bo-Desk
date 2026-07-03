import React from 'react';
import { motion, AnimatePresence } from 'motion/react';
import { 
  X, 
  ShoppingCart, 
  BarChart3, 
  TrendingUp, 
  PieChart, 
  Calendar, 
  Building2, 
  Building, 
  ArrowRight,
  TrendingDown,
  Info,
  DollarSign
} from 'lucide-react';
import { cn } from '../lib/utils';
import { Sale, Product, Expense } from '../types';

interface DashboardDetailModalProps {
  isOpen: boolean;
  onClose: () => void;
  type: 'vendido' | 'bruto' | 'liquido' | 'margem' | null;
  stats: {
    monthlyTotalSold: number;
    monthlyGrossProfit: number;
    monthlyNetProfit: number;
    monthlyCogs: number;
    monthlyFeesAndShipping: number;
    monthlyExpenseTotal: number;
    monthlySimplesTax: number;
    effectiveTaxRate: number;
    rbt12: number;
    profitMargin: number;
    monthlyGrowth: number;
    currentMonthSales?: Sale[];
    currentMonthExpenses?: Expense[];
    monthlyTotalXmlValue?: number;
  };
  products: Product[];
}

export const DashboardDetailModal: React.FC<DashboardDetailModalProps> = ({
  isOpen,
  onClose,
  type,
  stats,
  products
}) => {
  if (!isOpen || !type) return null;

  const sales = stats.currentMonthSales || [];
  const expenses = stats.currentMonthExpenses || [];

  // Helper to find a product's acquisition cost
  const getProductCost = (productId: string) => {
    const product = products.find(p => p.id === productId);
    return product?.cost || 0;
  };

  const renderContent = () => {
    switch (type) {
      case 'vendido':
        return (
          <div className="space-y-6">
            {/* Header Stat Summary */}
            <div className="bg-blue-50/50 p-6 rounded-3xl border border-blue-100/50 flex items-center justify-between">
              <div>
                <span className="text-[10px] font-black text-blue-500 uppercase tracking-widest block mb-1">Total Faturado no Mês</span>
                <h4 className="text-3xl font-black text-blue-900">R$ {stats.monthlyTotalSold.toLocaleString('pt-BR', { minimumFractionDigits: 2 })}</h4>
              </div>
              <div className="text-right">
                <span className="text-[10px] font-black text-gray-400 uppercase tracking-widest block mb-1">Pedidos no Mês</span>
                <span className="text-xl font-black text-gray-700">{sales.length}</span>
              </div>
            </div>

            {/* List of Sales */}
            <div>
              <h5 className="text-[11px] font-black text-gray-400 uppercase tracking-wider mb-3">Composição das Vendas (Mapeado)</h5>
              <div className="max-h-96 overflow-y-auto border border-gray-100 rounded-3xl divide-y divide-gray-50 bg-white">
                {sales.length === 0 ? (
                  <div className="p-8 text-center text-gray-400 text-xs font-bold uppercase tracking-wider">
                    Sem registros de vendas neste mês.
                  </div>
                ) : (
                  sales.map((sale) => (
                    <div key={sale.id} className="p-4 hover:bg-gray-50/50 transition-colors flex flex-col md:flex-row md:items-center justify-between gap-4">
                      <div>
                        <div className="flex items-center gap-2">
                          <span className="text-xs font-black text-gray-900 uppercase">
                            {sale.client || sale.mlBuyerNickname || 'Cliente Consumidor'}
                          </span>
                          <span className={cn(
                            "inline-flex items-center gap-1 px-2 py-0.5 rounded-full text-[8px] font-black uppercase tracking-widest",
                            sale.branch === 'Matriz' ? "bg-amber-50 text-amber-600" : "bg-blue-50 text-blue-600"
                          )}>
                            {sale.branch}
                          </span>
                        </div>
                        <p className="text-[10px] font-bold text-gray-400 mt-1 uppercase flex items-center gap-1">
                          <span className="text-accent">{sale.nfeNumber ? `NFe #${sale.nfeNumber}` : `Ref: ${sale.mlOrderId || sale.id.substring(0, 8)}`}</span>
                          <span>•</span>
                          <span>{new Date(sale.date + 'T12:00:00').toLocaleDateString('pt-BR')}</span>
                        </p>
                        {/* Sub-items */}
                        <div className="mt-2 space-y-1">
                          {sale.items.filter(item => !item.isExplicitlyUnlinked).map((item, id) => (
                            <p key={id} className="text-[10px] text-gray-500 font-medium">
                              {item.quantity}x {item.description} (R$ {item.unitPrice.toLocaleString('pt-BR')})
                            </p>
                          ))}
                        </div>
                      </div>
                      <div className="text-right md:self-center">
                        <span className="text-sm font-black text-blue-600">
                          R$ {sale.total.toLocaleString('pt-BR', { minimumFractionDigits: 2 })}
                        </span>
                        <p className="text-[8px] font-bold text-gray-400 uppercase tracking-wider mt-0.5">
                          {sale.paymentMethod || 'ML Marketplace'}
                        </p>
                      </div>
                    </div>
                  ))
                )}
              </div>
            </div>
          </div>
        );

      case 'bruto':
        return (
          <div className="space-y-6">
            {/* Equation representation */}
            <div className="grid grid-cols-1 md:grid-cols-3 gap-4">
              <div className="bg-gray-50 p-5 rounded-2xl border border-gray-100">
                <span className="text-[9px] font-black text-gray-400 uppercase tracking-widest block mb-1">Total Faturado (+)</span>
                <span className="text-lg font-black text-gray-900">R$ {stats.monthlyTotalSold.toLocaleString('pt-BR', { minimumFractionDigits: 2, maximumFractionDigits: 2 })}</span>
              </div>
              <div className="bg-rose-50/50 p-5 rounded-2xl border border-rose-100">
                <span className="text-[9px] font-black text-rose-500 uppercase tracking-widest block mb-1">Custo Insumos/Prod. (-)</span>
                <span className="text-lg font-black text-rose-600">R$ {stats.monthlyCogs.toLocaleString('pt-BR', { minimumFractionDigits: 2, maximumFractionDigits: 2 })}</span>
              </div>
              <div className="bg-purple-50 p-5 rounded-2xl border border-purple-100">
                <span className="text-[9px] font-black text-purple-600 uppercase tracking-widest block mb-1">Lucro Bruto (=)</span>
                <span className="text-lg font-black text-purple-700">R$ {stats.monthlyGrossProfit.toLocaleString('pt-BR', { minimumFractionDigits: 2, maximumFractionDigits: 2 })}</span>
              </div>
            </div>

            {/* List of Sold Item Costs */}
            <div>
              <h5 className="text-[11px] font-black text-gray-400 uppercase tracking-wider mb-3">Itemização Dos Custos por Produto Vendido</h5>
              <div className="max-h-96 overflow-y-auto border border-gray-100 rounded-3xl divide-y divide-gray-50 bg-white">
                {sales.length === 0 ? (
                  <div className="p-8 text-center text-gray-400 text-xs font-bold uppercase tracking-wider">
                    Sem movimentações.
                  </div>
                ) : (
                  sales.flatMap((sale) => 
                    sale.items.filter(item => !item.isExplicitlyUnlinked).map((item, idx) => {
                      const cost = getProductCost(item.productId);
                      const totalCost = cost * item.quantity;
                      const profit = item.totalPrice - totalCost;
                      return (
                        <div key={`${sale.id}-${idx}`} className="p-4 hover:bg-gray-50/50 transition-colors flex justify-between items-center gap-4">
                          <div className="min-w-0">
                            <span className="text-xs font-black text-gray-900 uppercase truncate block">
                              {item.description}
                            </span>
                            <div className="flex items-center gap-2 mt-1">
                              <span className="text-[9px] text-gray-400 font-bold uppercase">
                                Venda: {new Date(sale.date + 'T12:00:00').toLocaleDateString('pt-BR')}
                              </span>
                              <span className="text-[9px] text-gray-300">•</span>
                              <span className="text-[9px] text-gray-400 font-bold uppercase">
                                Quant: {item.quantity}
                              </span>
                            </div>
                          </div>
                          
                          <div className="text-right whitespace-nowrap">
                            <div className="text-xs font-bold text-gray-500">
                              Ped: <span className="text-gray-900 font-black">R$ {item.totalPrice.toLocaleString('pt-BR')}</span>
                            </div>
                            <div className="text-[10px] font-bold text-rose-500 mt-0.5">
                              Custo CMV: R$ {totalCost.toLocaleString('pt-BR')} ({cost.toLocaleString('pt-BR')}/un)
                            </div>
                          </div>
                        </div>
                      );
                    })
                  )
                )}
              </div>
            </div>
          </div>
        );

      case 'liquido':
        return (
          <div className="space-y-6">
            {/* Direct Income Statement structure (DRE) */}
            <div className="bg-[#1b2835] text-white p-6 rounded-3xl space-y-4">
              <h4 className="text-[10px] font-black text-white/50 uppercase tracking-widest">Demonstrativo de Resultado do Exercício (Simplificado)</h4>
              
              <div className="space-y-3 font-mono text-xs">
                <div className="flex justify-between border-b border-white/5 pb-2">
                  <span className="text-white/70 font-semibold">(+) Faturamento / Vendas Brutas</span>
                  <span className="text-blue-400 font-bold">R$ {(stats.monthlyTotalSold + stats.monthlyFeesAndShipping).toLocaleString('pt-BR', { minimumFractionDigits: 2, maximumFractionDigits: 2 })}</span>
                </div>
                <div className="flex justify-between border-b border-white/5 pb-2">
                  <span className="text-white/70 font-semibold">(-) Tarifas de Venda e Fretes (Mercado Livre)</span>
                  <span className="text-rose-400 font-bold">- R$ {stats.monthlyFeesAndShipping.toLocaleString('pt-BR', { minimumFractionDigits: 2, maximumFractionDigits: 2 })}</span>
                </div>
                <div className="flex justify-between border-b border-white/10 pb-2 bg-white/5 px-2 rounded">
                  <span className="text-white font-black">(=) VALOR TOTAL VENDIDO (Faturamento Líquido)</span>
                  <span className="text-blue-400 font-black">R$ {stats.monthlyTotalSold.toLocaleString('pt-BR', { minimumFractionDigits: 2, maximumFractionDigits: 2 })}</span>
                </div>
                <div className="flex justify-between border-b border-white/5 pb-2">
                  <span className="text-white/70 font-semibold">(Ref) Valor Real Vendido (Faturamento XML Base)</span>
                  <span className="text-sky-400 font-bold">R$ {(stats.monthlyTotalXmlValue !== undefined ? stats.monthlyTotalXmlValue : stats.monthlyTotalSold).toLocaleString('pt-BR', { minimumFractionDigits: 2, maximumFractionDigits: 2 })}</span>
                </div>
                <div className="flex justify-between border-b border-white/5 pb-2">
                  <span className="text-white/70 font-semibold">(-) Custo dos Produtos (CMV / COGS)</span>
                  <span className="text-rose-400 font-bold">- R$ {stats.monthlyCogs.toLocaleString('pt-BR', { minimumFractionDigits: 2, maximumFractionDigits: 2 })}</span>
                </div>
                <div className="flex justify-between border-b border-white/10 pb-2 bg-white/10 px-2 rounded font-black">
                  <span className="text-white">(=) LUCRO BRUTO OPERACIONAL</span>
                  <span className="text-purple-400">R$ {stats.monthlyGrossProfit.toLocaleString('pt-BR', { minimumFractionDigits: 2, maximumFractionDigits: 2 })}</span>
                </div>
                <div className="flex justify-between border-b border-white/5 pb-2">
                  <span className="text-white/70 font-semibold">(-) Despesas Gerenciais Diretas (Insumos lançados)</span>
                  <span className="text-rose-400 font-bold">- R$ {expenses.reduce((s, e) => s + e.amount, 0).toLocaleString('pt-BR', { minimumFractionDigits: 2, maximumFractionDigits: 2 })}</span>
                </div>
                <div className="flex justify-between border-b border-white/5 pb-2">
                  <span className="text-white/70 font-semibold">(-) Provisão Imposto Simples Nacional (Tabela Progressiva)</span>
                  <span className="text-rose-400 font-bold">- R$ {stats.monthlySimplesTax.toLocaleString('pt-BR', { minimumFractionDigits: 2, maximumFractionDigits: 2 })}</span>
                </div>
                <div className="flex justify-between border-b border-emerald-500/20 pt-1 bg-emerald-500/10 px-2 rounded">
                  <span className="text-emerald-400 font-black">(=) LUCRO LÍQUIDO REAL (Valor Real)</span>
                  <span className="text-emerald-400 font-black text-sm font-bold">R$ {stats.monthlyNetProfit.toLocaleString('pt-BR', { minimumFractionDigits: 2, maximumFractionDigits: 2 })}</span>
                </div>
              </div>
            </div>

            {/* Simples Nacional progress breakdown */}
            <div className="p-5 bg-amber-50 rounded-2xl border border-amber-100 flex items-start gap-3">
              <Info className="text-amber-600 mt-0.5 shrink-0" size={18} />
              <div className="text-xs">
                <p className="font-black text-amber-900 uppercase">Cálculo de Imposto Progressivo (Simples Nacional)</p>
                <div className="mt-2 text-amber-800 space-y-1">
                  <p>• <strong>RBT12 (Faturamento Acumulado 12M):</strong> R$ {stats.rbt12.toLocaleString('pt-BR', { minimumFractionDigits: 2, maximumFractionDigits: 2 })}</p>
                  <p>• <strong>Alíquota Efetiva:</strong> {stats.effectiveTaxRate.toFixed(2)}% (Mapeada do Anexo I do Simples Nacional)</p>
                  <p>• <strong>Valor Real Vendido (XML de Venda):</strong> R$ {(stats.monthlyTotalXmlValue !== undefined ? stats.monthlyTotalXmlValue : stats.monthlyTotalSold).toLocaleString('pt-BR', { minimumFractionDigits: 2, maximumFractionDigits: 2 })}</p>
                  <p>• <strong>Imposto Baseado no Valor Real Vendido (XML):</strong> R$ {stats.monthlySimplesTax.toLocaleString('pt-BR', { minimumFractionDigits: 2, maximumFractionDigits: 2 })} (calculado como Valor Real Vendido × Alíquota Efetiva)</p>
                </div>
              </div>
            </div>

            {/* Expenses lists */}
            <div>
              <h5 className="text-[11px] font-black text-gray-400 uppercase tracking-wider mb-3">Custos e Despesas Lançadas no Mês</h5>
              <div className="max-h-52 overflow-y-auto border border-gray-100 rounded-2xl divide-y divide-gray-50 bg-white text-xs">
                {expenses.length === 0 ? (
                  <div className="p-6 text-center text-gray-400 font-bold uppercase tracking-wider">
                    Nenhuma despesa ou custo fixo associado para este mês.
                  </div>
                ) : (
                  expenses.map((expense) => (
                    <div key={expense.id} className="p-3 hover:bg-gray-50 flex items-center justify-between">
                      <div>
                        <div className="flex items-center gap-2">
                          <span className="font-black text-gray-800 uppercase">{expense.description}</span>
                          <span className={cn(
                            "text-[8px] font-black uppercase tracking-wider px-1.5 py-0.5 rounded",
                            expense.expenseType === 'Variável' ? "bg-amber-100 text-amber-600" : "bg-gray-100 text-gray-600"
                          )}>
                            {expense.expenseType || 'Fixo'}
                          </span>
                        </div>
                        <p className="text-[9px] text-gray-400 uppercase tracking-tighter mt-1">
                          {expense.category} • {expense.branch} • {new Date(expense.date + 'T12:00:00').toLocaleDateString('pt-BR')}
                        </p>
                      </div>
                      <span className="font-black text-rose-500">r$ {expense.amount.toLocaleString('pt-BR', { minimumFractionDigits: 2 })}</span>
                    </div>
                  ))
                )}
              </div>
            </div>
          </div>
        );

      case 'margem':
        return (
          <div className="space-y-6">
            <div className="p-6 bg-amber-500/10 border border-amber-500/20 text-gray-900 rounded-3xl flex flex-col items-center text-center justify-center space-y-3">
              <PieChart className="text-amber-500 w-12 h-12" />
              <div>
                <span className="text-[10px] font-black text-amber-600 uppercase tracking-widest block mb-1">Margem Líquida Real do Mês</span>
                <span className="text-4xl font-black text-amber-800">{stats.profitMargin.toFixed(1)}%</span>
              </div>
              <p className="text-xs text-gray-500 max-w-md">
                Indica que para cada <strong>R$ 100,00</strong> em vendas neste mês, cerca de <strong>R$ {stats.profitMargin.toFixed(2)}</strong> representam lucro líquido real consolidado, descontados todos os custos de produtos, taxas de frete ou canais e despesa operacional fixa/variável.
              </p>
            </div>

            <div className="border border-gray-100 rounded-3xl p-6 space-y-4">
              <h5 className="text-xs font-black text-gray-800 uppercase tracking-wider mb-2">Como é Calculado?</h5>
              <div className="space-y-4 text-xs text-gray-600">
                <div className="flex items-center justify-between text-gray-700 bg-gray-50 p-3 rounded-xl border border-gray-100/50">
                  <span className="font-bold">1. Retorno Líquido Consol.:</span>
                  <span className="font-black text-emerald-600">R$ {stats.monthlyNetProfit.toLocaleString('pt-BR', { minimumFractionDigits: 2, maximumFractionDigits: 2 })}</span>
                </div>
                <div className="flex items-center justify-between text-gray-700 bg-gray-50 p-3 rounded-xl border border-gray-100/50">
                  <span className="font-bold">2. Receitas Brutas (Total Faturado):</span>
                  <span className="font-black text-blue-600">R$ {stats.monthlyTotalSold.toLocaleString('pt-BR', { minimumFractionDigits: 2, maximumFractionDigits: 2 })}</span>
                </div>
                <div className="p-4 bg-gray-100/50 rounded-2xl border border-gray-200/50 font-mono text-center flex flex-col items-center">
                  <p className="text-[9px] font-bold text-gray-400 uppercase tracking-widest mb-1">Equação Básica</p>
                  <p className="text-gray-800 font-bold">
                    ( Lucro Líquido / Faturamento ) x 100 = Margem Líquida %
                  </p>
                  <p className="text-accent font-black mt-2">
                    ( R$ {stats.monthlyNetProfit.toFixed(0)} / R$ {stats.monthlyTotalSold.toFixed(0)} ) x 100 = {stats.profitMargin.toFixed(1)}%
                  </p>
                </div>
              </div>
            </div>
          </div>
        );

      default:
        return null;
    }
  };

  const getModalTitle = () => {
    switch (type) {
      case 'vendido':
        return 'Detalhamento das Vendas';
      case 'bruto':
        return 'Detalhamento do Lucro Bruto';
      case 'liquido':
        return 'Detalhamento do Lucro Líquido Real';
      case 'margem':
        return 'Detalhamento da Margem Líquida';
      default:
        return 'Detalhamento Econômico';
    }
  };

  return (
    <AnimatePresence>
      <div className="fixed inset-0 z-[100] flex items-center justify-center p-4 bg-black/60 backdrop-blur-sm">
        <motion.div
          initial={{ opacity: 0, scale: 0.95, y: 20 }}
          animate={{ opacity: 1, scale: 1, y: 0 }}
          exit={{ opacity: 0, scale: 0.95, y: 20 }}
          className="bg-white w-full max-w-3xl rounded-[2.5rem] shadow-2xl overflow-hidden text-gray-900"
        >
          {/* Header */}
          <div className="px-8 py-6 border-b border-gray-100 flex items-center justify-between bg-gray-50/50">
            <div className="flex items-center gap-3">
              <div className={cn(
                "p-2.5 rounded-2xl text-white",
                type === 'vendido' && "bg-blue-500",
                type === 'bruto' && "bg-purple-500",
                type === 'liquido' && "bg-emerald-500",
                type === 'margem' && "bg-amber-500"
              )}>
                {type === 'vendido' && <ShoppingCart size={20} />}
                {type === 'bruto' && <BarChart3 size={20} />}
                {type === 'liquido' && <TrendingUp size={20} />}
                {type === 'margem' && <PieChart size={20} />}
              </div>
              <div>
                <h3 className="text-xl font-black uppercase tracking-tight text-gray-900">{getModalTitle()}</h3>
                <p className="text-[10px] font-black text-gray-400 uppercase tracking-widest">Painel Econômico • Mês Corrente</p>
              </div>
            </div>
            <button
              onClick={onClose}
              className="p-3 bg-white border border-gray-100 hover:bg-rose-50 text-gray-400 hover:text-rose-500 rounded-2xl transition-all"
            >
              <X className="w-5 h-5" />
            </button>
          </div>

          {/* Content */}
          <div className="p-8 max-h-[70vh] overflow-y-auto">
            {renderContent()}
          </div>

          {/* Footer */}
          <div className="px-8 py-5 border-t border-gray-100 bg-gray-50/50 flex justify-end">
            <button
              onClick={onClose}
              className="px-6 py-3 bg-white border border-gray-100 text-gray-500 hover:text-gray-900 font-black uppercase text-[10px] tracking-widest rounded-2xl transition-all active:scale-95"
            >
              Fechar Painel
            </button>
          </div>
        </motion.div>
      </div>
    </AnimatePresence>
  );
};
