import React from 'react';
import { 
  Search, 
  Plus, 
  Filter, 
  Package, 
  Loader2, 
  LayoutGrid, 
  Image as ImageIcon, 
  ChevronLeft, 
  ChevronRight, 
  ChevronsLeft, 
  ChevronsRight,
  Edit2,
  Trash2,
  Eye,
  Settings,
  Download
} from 'lucide-react';
import { cn } from '../lib/utils';
import { Product } from '../types';
import { CATEGORIES, PRICE_TABLES } from '../constants';

interface ProductListViewProps {
  products: Product[];
  searchTerm: string;
  setSearchTerm: (term: string) => void;
  searchInputValue: string;
  setSearchInputValue: (val: string) => void;
  selectedCategory: string;
  setSelectedCategory: (cat: string) => void;
  itemsPerPage: number;
  setItemsPerPage: (qty: number) => void;
  currentPage: number;
  setCurrentPage: (page: number) => void;
  selectedProductIds: string[];
  setSelectedProductIds: (ids: string[]) => void;
  onEditProduct: (product: Product) => void;
  onDeleteProduct: (id: string, description: string) => void;
  onViewDetail: (product: Product) => void;
  onAddProduct: () => void;
  onBulkMenuToggle: () => void;
  isBulkMenuOpen: boolean;
  onExportPdf: () => void;
  getProductPrice: (p: Product) => number;
  currentPriceTableId: string;
  branches: {id: string, name: string}[];
  loading: boolean;
  categories?: string[];
}

const ProductListView: React.FC<ProductListViewProps> = ({
  products,
  searchTerm,
  setSearchTerm,
  searchInputValue,
  setSearchInputValue,
  selectedCategory,
  setSelectedCategory,
  itemsPerPage,
  setItemsPerPage,
  currentPage,
  setCurrentPage,
  selectedProductIds,
  setSelectedProductIds,
  onEditProduct,
  onDeleteProduct,
  onViewDetail,
  onAddProduct,
  onBulkMenuToggle,
  isBulkMenuOpen,
  onExportPdf,
  getProductPrice,
  currentPriceTableId,
  branches,
  loading,
  categories
}) => {
  const dynamicCategoriesList = categories ? ['Todos', ...categories] : CATEGORIES;
  const totalPages = Math.ceil(products.length / itemsPerPage);
  const currentItems = products.slice((currentPage - 1) * itemsPerPage, currentPage * itemsPerPage);

  const toggleSelectProduct = (id: string) => {
    setSelectedProductIds(
      selectedProductIds.includes(id)
        ? selectedProductIds.filter(pid => pid !== id)
        : [...selectedProductIds, id]
    );
  };

  const toggleSelectAll = () => {
    setSelectedProductIds(
      selectedProductIds.length === currentItems.length
        ? []
        : currentItems.map(p => p.id)
    );
  };

  return (
    <div className="flex flex-col h-full animate-in fade-in zoom-in duration-300">
      {/* Header com Filtros */}
      <div className="mb-6 space-y-4">
        <div className="flex flex-col lg:flex-row lg:items-center justify-between gap-4">
          <div className="flex-1 max-w-2xl relative group">
             <div className="absolute inset-y-0 left-0 pl-4 flex items-center pointer-events-none">
              <Search className="h-5 w-5 text-gray-500 group-focus-within:text-accent transition-colors" />
            </div>
            <input
              type="text"
              placeholder="Buscar por descrição, SKU, SKU Relacionado ou localização..."
              value={searchInputValue}
              onChange={(e) => setSearchInputValue(e.target.value)}
              onKeyDown={(e) => e.key === 'Enter' && setSearchTerm(searchInputValue)}
              className="block w-full pl-12 pr-4 py-3.5 bg-white border border-gray-100 rounded-2xl text-gray-900 placeholder-gray-500 focus:ring-2 focus:ring-accent focus:border-transparent outline-none transition-all shadow-sm font-medium"
            />
            {loading && (
              <div className="absolute inset-y-0 right-4 flex items-center">
                <Loader2 size={20} className="animate-spin text-accent" />
              </div>
            )}
          </div>

          <div className="flex items-center gap-3">
             <div className="relative group">
              <div className="absolute inset-y-0 left-0 pl-3 flex items-center pointer-events-none">
                <Filter className="h-4 w-4 text-gray-500 group-focus-within:text-accent transition-colors" />
              </div>
              <select
                value={selectedCategory}
                onChange={(e) => setSelectedCategory(e.target.value)}
                className="pl-10 pr-8 py-3 bg-white border border-gray-100 rounded-xl text-gray-900 text-sm font-semibold outline-none focus:ring-2 focus:ring-accent transition-all cursor-pointer appearance-none shadow-sm min-w-[160px]"
              >
                {dynamicCategoriesList.map(cat => (
                  <option key={cat} value={cat}>{cat}</option>
                ))}
              </select>
            </div>

            <button
              onClick={onBulkMenuToggle}
              className="p-3 bg-white text-gray-900 rounded-xl hover:bg-gray-50 transition-all border border-gray-100 shadow-sm relative"
            >
              <Settings size={20} />
              {selectedProductIds.length > 0 && (
                <span className="absolute -top-2 -right-2 bg-accent text-white text-[10px] font-bold w-5 h-5 flex items-center justify-center rounded-full shadow-lg border-2 border-white">
                  {selectedProductIds.length}
                </span>
              )}
            </button>

            <button
              onClick={onAddProduct}
              className="flex items-center gap-2 px-6 py-3.5 bg-accent text-white rounded-xl text-sm font-bold hover:bg-[#ff8a3a] transition-all shadow-[0_0_20px_rgba(255,103,0,0.3)] hoverScale"
            >
              <Plus size={18} />
              Novo Produto
            </button>
          </div>
        </div>
      </div>

      {/* Tabela de Produtos */}
      <div className="flex-1 bg-white rounded-2xl border border-gray-100 shadow-sm overflow-hidden flex flex-col relative">
        <div className="overflow-x-auto overflow-y-auto custom-scrollbar flex-1">
          <table className="w-full text-left border-collapse min-w-[1000px]">
            <thead>
              <tr className="bg-gray-50/50 sticky top-0 z-10">
                <th className="px-6 py-4 w-12">
                  <input
                    type="checkbox"
                    checked={selectedProductIds.length === currentItems.length && currentItems.length > 0}
                    onChange={toggleSelectAll}
                    className="w-4 h-4 rounded border-gray-700 bg-gray-800 text-accent focus:ring-accent"
                  />
                </th>
                <th className="px-4 py-4 text-xs font-bold text-gray-400 uppercase tracking-widest min-w-[300px]">Descrição / SKU</th>
                <th className="px-4 py-4 text-xs font-bold text-gray-400 uppercase tracking-widest">Grupo</th>
                <th className="px-4 py-4 text-xs font-bold text-gray-400 uppercase tracking-widest text-center">Saldo</th>
                <th className="px-4 py-4 text-xs font-bold text-gray-400 uppercase tracking-widest text-center">Estoque Filiais</th>
                <th className="px-4 py-4 text-xs font-bold text-gray-400 uppercase tracking-widest text-center">Localização</th>
                <th className="px-4 py-4 text-xs font-bold text-gray-400 uppercase tracking-widest text-right">
                   PVP ({currentPriceTableId})
                </th>
                <th className="px-6 py-4 text-xs font-bold text-gray-400 uppercase tracking-widest text-right">Ações</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-white/5">
              {currentItems.length > 0 ? currentItems.map((p) => {
                const pvp = getProductPrice(p);
                const tableColor = PRICE_TABLES.find(t => t.id === currentPriceTableId)?.color || 'bg-accent';
                
                return (
                  <tr key={p.id} className="hover:bg-white/[0.02] transition-colors group">
                    <td className="px-6 py-4">
                      <input
                        type="checkbox"
                        checked={selectedProductIds.includes(p.id)}
                        onChange={() => toggleSelectProduct(p.id)}
                        className="w-4 h-4 rounded border-gray-700 bg-gray-800 text-accent focus:ring-accent"
                      />
                    </td>
                    <td className="px-4 py-4">
                      <div className="flex items-center gap-3">
                         <div className="w-12 h-12 rounded-lg bg-[#1e293b] flex items-center justify-center border border-white/5 shadow-inner shrink-0 group-hover:scale-105 transition-transform overflow-hidden">
                          {p.imageUrl ? (
                            <img src={p.imageUrl} alt="" className="w-full h-full object-cover" />
                          ) : (
                            <ImageIcon size={20} className="text-gray-600" />
                          )}
                        </div>
                        <div className="min-w-0">
                          <p className="text-white font-bold text-sm truncate">{p.description}</p>
                          <div className="flex items-center gap-2 mt-1">
                            <span className="text-[10px] font-bold px-1.5 py-0.5 rounded bg-blue-500/10 text-blue-400 border border-blue-500/20">{p.sku}</span>
                            {p.skuRelated && (
                              <span className="text-[10px] font-bold px-1.5 py-0.5 rounded bg-violet-500/10 text-violet-400 border border-violet-500/20">REL: {p.skuRelated}</span>
                            )}
                          </div>
                        </div>
                      </div>
                    </td>
                    <td className="px-4 py-4">
                      <span className="text-xs font-semibold text-gray-400 px-2 py-1 rounded-lg bg-white/5 border border-white/5 uppercase">
                        {p.group}
                      </span>
                    </td>
                    <td className="px-4 py-4">
                      <div className="flex flex-col items-center">
                        <span className={cn(
                          "px-3 py-1.5 rounded-full text-xs font-bold border shadow-lg transition-transform group-hover:scale-110",
                          p.quantity <= 0 ? "bg-rose-500/10 text-rose-400 border-rose-500/20" : 
                          p.quantity <= 2 ? "bg-amber-500/10 text-amber-400 border-amber-500/20" : 
                          "bg-emerald-500/10 text-emerald-400 border-emerald-500/20"
                        )}>
                          {p.quantity} {p.unit || 'UN'}
                        </span>
                      </div>
                    </td>
                    <td className="px-4 py-4">
                      <div className="flex flex-col gap-1 items-center">
                        {branches.map(b => {
                           const qty = p.stockBreakdown?.[b.name] || 0;
                           return (
                             <div key={b.id} className="flex items-center gap-2 text-[10px] font-bold">
                               <span className="text-gray-500 uppercase">{b.name}:</span>
                               <span className={qty > 0 ? "text-white" : qty < 0 ? "text-rose-400 font-extrabold bg-rose-500/10 px-1 rounded" : "text-gray-700"}>{qty}</span>
                             </div>
                           );
                        })}
                      </div>
                    </td>
                    <td className="px-4 py-4">
                      <div className="flex items-center justify-center">
                         <span className="text-[10px] font-mono text-gray-500 bg-white/5 px-2 py-1 rounded border border-white/5 italic">
                          {p.address || 'NÃO DEF.'}
                        </span>
                      </div>
                    </td>
                    <td className="px-4 py-4 text-right">
                      <div className="flex flex-col items-end">
                        <span className="text-sm font-black text-white">
                          R$ {pvp.toLocaleString('pt-BR', { minimumFractionDigits: 2 })}
                        </span>
                        <div className="flex items-center gap-1 mt-1">
                           <div className={cn("w-2 h-2 rounded-full shadow-[0_0_5px_currentColor]", tableColor)} />
                           <span className="text-[10px] font-bold text-gray-500 uppercase">{currentPriceTableId}</span>
                        </div>
                      </div>
                    </td>
                    <td className="px-6 py-4 text-right">
                      <div className="flex items-center justify-end gap-2 opacity-0 group-hover:opacity-100 transition-opacity">
                        <button 
                          onClick={() => onViewDetail(p)}
                          className="p-2 text-gray-400 hover:text-white hover:bg-white/10 rounded-lg transition-colors"
                          title="Detalhes"
                        >
                          <Eye size={18} />
                        </button>
                        <button 
                          onClick={() => onEditProduct(p)}
                          className="p-2 text-gray-400 hover:text-accent hover:bg-accent/10 rounded-lg transition-colors"
                          title="Editar"
                        >
                          <Edit2 size={18} />
                        </button>
                        <button 
                          onClick={() => onDeleteProduct(p.id, p.description)}
                          className="p-2 text-gray-400 hover:text-rose-500 hover:bg-rose-500/10 rounded-lg transition-colors"
                          title="Excluir"
                        >
                          <Trash2 size={18} />
                        </button>
                      </div>
                    </td>
                  </tr>
                );
              }) : (
                <tr>
                  <td colSpan={8} className="py-20 text-center">
                    <div className="flex flex-col items-center opacity-30">
                      <Package size={64} className="mb-4 text-gray-600" />
                      <p className="text-gray-500 text-lg font-medium">Nenhum produto encontrado...</p>
                      <p className="text-gray-600 text-sm">Tente ajustar sua busca ou filtros.</p>
                    </div>
                  </td>
                </tr>
              )}
            </tbody>
          </table>
        </div>

        {/* Paginação */}
        <div className="p-6 border-t border-gray-100 bg-white flex flex-col sm:flex-row items-center justify-between gap-4">
          <div className="flex items-center gap-4">
            <p className="text-xs font-bold text-gray-400 uppercase tracking-widest">
              Mostrando <span className="text-gray-900">{(currentPage - 1) * itemsPerPage + 1}</span> a <span className="text-gray-900">{Math.min(currentPage * itemsPerPage, products.length)}</span> de <span className="text-gray-900">{products.length}</span> itens
            </p>
            <div className="flex items-center gap-2">
              <span className="text-[10px] font-bold text-gray-400 uppercase">Por página:</span>
              <select 
                value={itemsPerPage}
                onChange={(e) => setItemsPerPage(Number(e.target.value))}
                className="bg-gray-50 border border-gray-100 text-gray-900 text-[10px] font-bold rounded px-2 py-1 outline-none"
              >
                <option value={10}>10</option>
                <option value={25}>25</option>
                <option value={50}>50</option>
                <option value={100}>100</option>
              </select>
            </div>
          </div>

          <div className="flex items-center gap-2">
            <button
              onClick={() => setCurrentPage(1)}
              disabled={currentPage === 1}
              className="p-2 text-gray-400 hover:text-gray-900 disabled:opacity-20 transition-colors"
            >
              <ChevronsLeft size={20} />
            </button>
            <button
              onClick={() => setCurrentPage(prev => Math.max(1, prev - 1))}
              disabled={currentPage === 1}
              className="p-2 text-gray-400 hover:text-gray-900 disabled:opacity-20 transition-colors"
            >
              <ChevronLeft size={20} />
            </button>
            
            <div className="flex items-center gap-1 px-4">
               {Array.from({ length: Math.min(5, totalPages) }, (_, i) => {
                 let pageNum = currentPage;
                 if (currentPage <= 3) pageNum = i + 1;
                 else if (currentPage >= totalPages - 2) pageNum = totalPages - 4 + i;
                 else pageNum = currentPage - 2 + i;
                 
                 if (pageNum > 0 && pageNum <= totalPages) {
                   return (
                     <button
                       key={pageNum}
                       onClick={() => setCurrentPage(pageNum)}
                       className={cn(
                         "w-8 h-8 rounded-lg text-xs font-bold transition-all",
                         currentPage === pageNum ? "bg-accent text-white shadow-lg" : "text-gray-400 hover:text-gray-900 hover:bg-gray-50"
                       )}
                     >
                       {pageNum}
                     </button>
                   );
                 }
                 return null;
               })}
            </div>

            <button
              onClick={() => setCurrentPage(prev => Math.min(totalPages, prev + 1))}
              disabled={currentPage === totalPages || totalPages === 0}
              className="p-2 text-gray-400 hover:text-gray-900 disabled:opacity-20 transition-colors"
            >
              <ChevronRight size={20} />
            </button>
            <button
              onClick={() => setCurrentPage(totalPages)}
              disabled={currentPage === totalPages || totalPages === 0}
              className="p-2 text-gray-400 hover:text-gray-900 disabled:opacity-20 transition-colors"
            >
              <ChevronsRight size={20} />
            </button>
          </div>
        </div>
        
        {/* Floating Bulk Action Indicator */}
        {selectedProductIds.length > 0 && (
          <div className="absolute bottom-20 left-1/2 -translate-x-1/2 bg-accent text-white px-6 py-3 rounded-full shadow-2xl flex items-center gap-4 animate-in slide-in-from-bottom duration-300 z-30">
            <span className="text-sm font-bold">{selectedProductIds.length} selecionados</span>
            <div className="w-px h-4 bg-white/30" />
            <button onClick={onBulkMenuToggle} className="text-sm font-black uppercase tracking-widest hover:underline">Ações em massa</button>
          </div>
        )}
      </div>
    </div>
  );
};

export default React.memo(ProductListView);
