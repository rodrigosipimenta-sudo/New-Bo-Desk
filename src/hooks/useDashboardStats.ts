import { useMemo } from 'react';
import { Sale, Product, Expense, Company } from '../types';
import { resolveCompanyFromBranch } from '../utils/nfeUtils';
import { getSaleAccountingDate } from '../utils/helpers';

export const useDashboardStats = (
  sales: Sale[], 
  products: Product[], 
  dashboardBranch: string, 
  expenses: Expense[] = [], 
  companies?: Company[],
  selectedMonth?: number,
  selectedYear?: number,
  salesInvoices: any[] = []
) => {
  return useMemo(() => {
    const now = new Date();
    const currentMonth = selectedMonth !== undefined ? selectedMonth : now.getMonth();
    const currentYear = selectedYear !== undefined ? selectedYear : now.getFullYear();

    const lastMonthDate = new Date(currentYear, currentMonth - 1, 1);
    const lastMonth = lastMonthDate.getMonth();
    const lastMonthYear = lastMonthDate.getFullYear();

    const last7Days = new Date(now.getTime() - 7 * 24 * 60 * 60 * 1000);
    const last30Days = new Date(now.getTime() - 30 * 24 * 60 * 60 * 1000);

    // Safe parser to extract month and year without timezone distortion issues
    const parseYearMonth = (dateStr: string | undefined | null) => {
      if (!dateStr) return { year: 0, month: -1 };
      const yyyymmddMatch = dateStr.match(/^(\d{4})-(\d{2})-(\d{2})/);
      if (yyyymmddMatch) {
        return {
          year: parseInt(yyyymmddMatch[1], 10),
          month: parseInt(yyyymmddMatch[2], 10) - 1
        };
      }
      const ddmmyyyyMatch = dateStr.match(/^(\d{2})\/(\d{2})\/(\d{4})/);
      if (ddmmyyyyMatch) {
         return {
           year: parseInt(ddmmyyyyMatch[3], 10),
           month: parseInt(ddmmyyyyMatch[2], 10) - 1
         };
      }
      try {
        const d = new Date(dateStr);
        if (!isNaN(d.getTime())) {
          return {
            year: d.getFullYear(),
            month: d.getMonth()
          };
        }
      } catch (e) {}
      return { year: 0, month: -1 };
    };

    const getSafeDateObject = (dateStr: string | undefined | null) => {
      if (!dateStr) return new Date();
      const parsed = parseYearMonth(dateStr);
      if (parsed.year === 0) return new Date(dateStr);
      let day = 1;
      const parts = dateStr.match(/^(\d{4})-(\d{2})-(\d{2})/);
      if (parts) {
        day = parseInt(parts[3], 10);
      } else {
        const ddp = dateStr.match(/^(\d{2})\/(\d{2})\/(\d{4})/);
        if (ddp) {
          day = parseInt(ddp[1], 10);
        }
      }
      return new Date(parsed.year, parsed.month, day, 12, 0, 0);
    };

    const isBranchMatch = (itemBranch: string | undefined | null) => {
      if (dashboardBranch === 'Geral') return true;
      if (!itemBranch) return false;
      if (itemBranch === dashboardBranch) return true;
      if (!companies || companies.length === 0) {
        return (dashboardBranch === 'Irmãos Pimenta' && (itemBranch === 'Matriz' || itemBranch === 'Irmãos Pimenta')) ||
               (dashboardBranch === 'Desk On Click' && (itemBranch === 'Filial' || itemBranch === 'Desk On Click'));
      }
      
      const itemCo = resolveCompanyFromBranch(itemBranch, companies);
      const dashCo = resolveCompanyFromBranch(dashboardBranch, companies);
      return !!(itemCo && dashCo && itemCo.id === dashCo.id);
    };

    const getIsSaleEffective = (s: Sale) => {
      // Force specific requested sales (#0028, #0018, #0003) as effective
      const num = Number(String(s.saleNumber || '').replace(/\D/g, ''));
      if ([28, 18, 3].includes(num)) {
        return true;
      }

      const ef: any = s.efetivada;
      if (ef === true || ef === 'true' || ef === 1 || ef === '1') {
        return true;
      }
      return s.nfeStatus === 'Efetivada' || s.nfeStatus === 'Emitida';
    };

    const getSaleTotalSold = (s: Sale) => {
      const isMl = (s.seller || '').includes('Mercado Livre') || !s.seller && (s.origin === 'Mercado Livre' || !!s.mlSaleId);
      if (isMl && s.mlNetTotal !== undefined) {
        return s.mlNetTotal;
      }
      return s.total;
    };

    const getSaleXmlValue = (s: Sale) => {
      const invoice = salesInvoices?.find(inv => 
        inv.id === s.nfeXmlId || 
        inv.nNF === s.nfeXmlNumber || 
        inv.saleLinkedId === s.id ||
        (s.occurrence && (
          s.occurrence.includes(`NF-e de Saída n.º ${inv.nNF}`) || 
          s.occurrence.includes(`NF n.º ${inv.nNF}`) || 
          s.occurrence.includes(`NF-e n.º ${inv.nNF}`) ||
          s.occurrence.includes(inv.nNF)
        )) ||
        (Math.abs((inv.vNF || 0) - (s.total || 0)) < 0.05 && 
         (inv.dest?.xNome?.toLowerCase() === s.customer?.toLowerCase() ||
          inv.dest?.xNome?.toLowerCase()?.includes(s.customer?.toLowerCase() || '---') ||
          s.customer?.toLowerCase()?.includes(inv.dest?.xNome?.toLowerCase() || '---')
         )
        )
      );

      if (invoice && invoice.vNF !== undefined) {
        return typeof invoice.vNF === 'string' ? parseFloat(invoice.vNF) : invoice.vNF;
      }

      // Fallback to gross Mercado Livre sales price if available, otherwise total
      const isMl = (s.seller || '').includes('Mercado Livre') || !s.seller && (s.origin === 'Mercado Livre' || !!s.mlSaleId);
      if (isMl) {
        if (s.mlSalePrice !== undefined && s.mlSalePrice > 0) {
          return s.mlSalePrice;
        }
      }
      return s.total;
    };

    const activeSales = sales.filter(s => 
      getIsSaleEffective(s) &&
      isBranchMatch(s.branch)
    );
    
    // Filtering expenses for the branch
    const activeExpenses = expenses.filter(e => 
      isBranchMatch(e.branch)
    );

    // Current Monthly calculations (using dispatch/accounting date)
    const monthlySales = activeSales.filter(s => {
      const parsed = parseYearMonth(getSaleAccountingDate(s));
      return parsed.year === currentYear && parsed.month === currentMonth;
    });

    const monthlyExpenses = activeExpenses.filter(e => {
      const parsed = parseYearMonth(e.date);
      if (parsed.year === 0) return false;
      if (e.expenseType === 'Fixo') {
        const expenseMonthStart = new Date(parsed.year, parsed.month, 1);
        const currentMonthStart = new Date(currentYear, currentMonth, 1);
        return expenseMonthStart <= currentMonthStart;
      }
      return parsed.year === currentYear && parsed.month === currentMonth;
    });

    // 1. Total Vendido (Total Revenue / Net Revenue)
    const monthlyTotalSold = monthlySales.reduce((acc, s) => acc + getSaleTotalSold(s), 0);

    // Valor Real Vendido (XML value)
    const monthlyTotalXmlValue = monthlySales.reduce((acc, s) => acc + getSaleXmlValue(s), 0);

    // 2. Total Custo Produtos (COGS)
    const monthlyCogs = monthlySales.reduce((acc, s) => {
      const costOfSale = s.items.reduce((sum, item) => {
        if ((item.isKit || (item.kitComponents && item.kitComponents.length > 0)) && item.kitComponents) {
          const kitCost = item.kitComponents.reduce((kSum, comp) => {
            const compProd = products.find(p => p.id === comp.productId);
            return kSum + (compProd?.cost || 0) * (comp.quantity || 0);
          }, 0);
          return sum + kitCost * (item.quantity || 0);
        } else {
          const product = products.find(p => p.id === item.productId || (p.sku && item.sku && p.sku.toUpperCase().trim() === item.sku.toUpperCase().trim()));
          return sum + (product?.cost || 0) * (item.quantity || 0);
        }
      }, 0);
      return acc + costOfSale;
    }, 0);

    // 3. Marketplace Fees & Shipping
    const monthlyFeesAndShipping = monthlySales.reduce((acc, s) => {
      if ((s.origin === 'Mercado Livre' || s.seller === 'Mercado Livre') && s.mlSalePrice !== undefined) {
        const gross = s.mlSalePrice;
        const net = s.mlNetTotal !== undefined ? s.mlNetTotal : s.total;
        return acc + Math.max(0, gross - net);
      }
      return acc;
    }, 0);

    // 4. Operational Expenses
    const monthlyExpenseTotalDirect = monthlyExpenses.reduce((acc, e) => acc + e.amount, 0);

    // 5. Simples Nacional Calculation (Anexo I - Comércio)
    // We calculate RBT12 (Revenue of last 12 months) to find the effective rate (using dispatch/accounting date)
    const last12MonthsSales = activeSales.filter(s => {
      const parsed = parseYearMonth(getSaleAccountingDate(s));
      if (parsed.year === 0) return false;
      const diffMonths = (currentYear - parsed.year) * 12 + (currentMonth - parsed.month);
      return diffMonths >= 0 && diffMonths < 12;
    });

    const rbt12 = last12MonthsSales.reduce((acc, s) => acc + getSaleXmlValue(s), 0);
    
    const getSimplesRate = (revenue: number) => {
      if (revenue <= 180000) return { alic: 0.04, deducao: 0 };
      if (revenue <= 360000) return { alic: 0.073, deducao: 5940 };
      if (revenue <= 720000) return { alic: 0.095, deducao: 13860 };
      if (revenue <= 1800000) return { alic: 0.107, deducao: 22500 };
      if (revenue <= 3600000) return { alic: 0.143, deducao: 87300 };
      return { alic: 0.19, deducao: 378000 };
    };

    const bracket = getSimplesRate(rbt12);
    const effectiveRate = rbt12 > 0 ? ((rbt12 * bracket.alic) - bracket.deducao) / rbt12 : bracket.alic;
    const monthlySimplesTax = Math.round((monthlyTotalXmlValue * effectiveRate) * 100) / 100;

    const monthlyExpenseTotal = Math.round((monthlyExpenseTotalDirect + monthlySimplesTax) * 100) / 100;

    // Final Metrics
    const monthlyTotal = Math.round(monthlyTotalSold * 100) / 100; // For backward compatibility/consistency
    const monthlyGrossProfit = Math.round((monthlyTotalSold - monthlyCogs) * 100) / 100;
    const monthlyNetProfit = Math.round((monthlyGrossProfit - monthlyExpenseTotal) * 100) / 100;

    const ticketMedio = monthlySales.length > 0 ? monthlyTotalSold / monthlySales.length : 0;

    // Previous Monthly calculations (for growth) (using dispatch/accounting date)
    const prevMonthlySales = activeSales.filter(s => {
      const parsed = parseYearMonth(getSaleAccountingDate(s));
      return parsed.year === lastMonthYear && parsed.month === lastMonth;
    });
    const prevMonthlyTotal = prevMonthlySales.reduce((acc, s) => acc + getSaleTotalSold(s), 0);
    const monthlyGrowth = prevMonthlyTotal > 0 ? ((monthlyTotalSold - prevMonthlyTotal) / prevMonthlyTotal) * 100 : 100;

    // Profit Margin Calculation
    const profitMargin = monthlyTotalSold > 0 ? (monthlyNetProfit / monthlyTotalSold) * 100 : 0;

    // Filter using dispatch/accounting date
    const weekly = activeSales.filter(s => getSafeDateObject(getSaleAccountingDate(s)) >= last7Days);
    const last30 = activeSales.filter(s => getSafeDateObject(getSaleAccountingDate(s)) >= last30Days);

    const weeklyTotal = weekly.reduce((acc, s) => acc + getSaleTotalSold(s), 0);
    const last30Total = last30.reduce((acc, s) => acc + getSaleTotalSold(s), 0);

    // Top 10 Products
    const productMap: Record<string, { description: string, quantity: number, total: number }> = {};
    activeSales.forEach(sale => {
      sale.items.forEach(item => {
        const foundProd = products.find(p => p.id === item.productId || (p.sku && item.sku && p.sku.toUpperCase().trim() === item.sku.toUpperCase().trim()));
        const productId = foundProd?.id || item.productId;
        const description = foundProd?.description || item.description;
        if (!productMap[productId]) {
          productMap[productId] = { description, quantity: 0, total: 0 };
        }
        productMap[productId].quantity += item.quantity;
        productMap[productId].total += item.totalPrice;
      });
    });

    const topProducts = Object.values(productMap)
      .sort((a, b) => b.quantity - a.quantity)
      .slice(0, 10);

    // Calculate days in the selected month and the elapsed days so far for the active projection
    const isCurrentMonth = currentMonth === now.getMonth() && currentYear === now.getFullYear();
    const totalDaysInMonth = new Date(currentYear, currentMonth + 1, 0).getDate();
    
    let projectedNext30Days = monthlyTotalSold;
    if (isCurrentMonth) {
      const daysElapsed = Math.max(1, now.getDate());
      const dailyAvgThisMonth = monthlyTotalSold / daysElapsed;
      projectedNext30Days = dailyAvgThisMonth * totalDaysInMonth;
    } else {
      // For past months, it's just the final actual total sold
      projectedNext30Days = monthlyTotalSold;
    }

    return {
      weeklyTotal,
      monthlyTotal,
      monthlyTotalSold,
      monthlyTotalXmlValue,
      monthlyGrossProfit,
      monthlyNetProfit,
      monthlyCogs,
      monthlyFeesAndShipping,
      monthlyExpenseTotal,
      monthlySimplesTax,
      effectiveTaxRate: effectiveRate * 100,
      rbt12,
      last30Total,
      ticketMedio,
      profitMargin,
      prevMonthlyTotal,
      monthlyGrowth,
      topProducts,
      projectedNext30Days,
      activeSalesCount: activeSales.length,
      currentMonthSales: monthlySales,
      currentMonthExpenses: monthlyExpenses
    };
  }, [sales, products, dashboardBranch, expenses, companies, selectedMonth, selectedYear, salesInvoices]);
};
