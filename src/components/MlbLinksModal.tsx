import React, { useState, useEffect } from 'react';
import { X, ExternalLink, AlertCircle, ShoppingBag, Calendar, User, ShoppingCart, HelpCircle } from 'lucide-react';
import { motion } from 'motion/react';
import { Product, Sale } from '../types';
import { db } from '../lib/firebase';
import { collection, query, where, getDocs } from 'firebase/firestore';

interface MlbLinksModalProps {
  isOpen: boolean;
  onClose: () => void;
  product: Product;
  sales: Sale[];
}

interface MlbLinkItem {
  mlb: string;
  source: 'venda' | 'manual' | 'ambos';
  saleNumber?: number;
  date?: string;
  customer?: string;
  originalDescription?: string;
  originalSku?: string;
}

export default function MlbLinksModal({ isOpen, onClose, product, sales }: MlbLinksModalProps) {
  const [loading, setLoading] = useState(true);
  const [links, setLinks] = useState<MlbLinkItem[]>([]);

  useEffect(() => {
    if (!isOpen || !product) return;

    const fetchMlbLinks = async () => {
      setLoading(true);
      try {
        const uniqueLinks = new Map<string, MlbLinkItem>();

        // 1. Scan local sales list
        if (sales && Array.isArray(sales)) {
          sales.forEach(sale => {
            if (sale.items && Array.isArray(sale.items)) {
              sale.items.forEach(item => {
                const matchesId = item.productId === product.id;
                const matchesSku = product.sku && (item.sku?.toUpperCase() === product.sku.toUpperCase() || item.mlOriginalSku?.toUpperCase() === product.sku.toUpperCase());
                const matchesSkuRelated = product.skuRelated && (item.sku?.toUpperCase() === product.skuRelated.toUpperCase() || item.mlOriginalSku?.toUpperCase() === product.skuRelated.toUpperCase());

                if (matchesId || matchesSku || matchesSkuRelated) {
                  const itemMlb = (item as any).mlb;
                  if (itemMlb && itemMlb !== 'N/A' && itemMlb !== '') {
                    const cleanMlb = itemMlb.toUpperCase().trim();
                    
                    // Format correctly as "MLB1234567"
                    const formattedMlb = cleanMlb.startsWith('MLB') ? cleanMlb : `MLB${cleanMlb}`;

                    uniqueLinks.set(formattedMlb, {
                      mlb: formattedMlb,
                      source: 'venda',
                      saleNumber: sale.saleNumber,
                      date: sale.date || (sale.createdAt ? new Date(sale.createdAt).toLocaleDateString('pt-BR') : undefined),
                      customer: sale.customer || (sale as any).mlBuyerNickname || 'Cliente Consumidor',
                      originalDescription: item.mlOriginalDescription || item.description,
                      originalSku: item.mlOriginalSku || item.sku
                    });
                  }
                }
              });
            }
          });
        }

        // 2. Fetch from mlMappings in Firestore
        try {
          const q = query(collection(db, 'mlMappings'), where('productId', '==', product.id));
          const snap = await getDocs(q);
          snap.forEach(docSnap => {
            const data = docSnap.data();
            const rawMlb = (data.sku || docSnap.id).toUpperCase().trim();
            const formattedMlb = rawMlb.startsWith('MLB') ? rawMlb : `MLB${rawMlb}`;

            if (uniqueLinks.has(formattedMlb)) {
              const existing = uniqueLinks.get(formattedMlb)!;
              uniqueLinks.set(formattedMlb, {
                ...existing,
                source: 'ambos',
                originalSku: data.originalSku || existing.originalSku
              });
            } else {
              uniqueLinks.set(formattedMlb, {
                mlb: formattedMlb,
                source: 'manual',
                originalSku: data.originalSku || ''
              });
            }
          });
        } catch (dbErr) {
          console.warn("Could not fetch remote mlMappings collection:", dbErr);
        }

        setLinks(Array.from(uniqueLinks.values()));
      } catch (err) {
        console.error("Error aggregating MLB links:", err);
      } finally {
        setLoading(false);
      }
    };

    fetchMlbLinks();
  }, [isOpen, product, sales]);

  if (!isOpen) return null;

  // Helper to construct a clean Mercado Livre product URL
  const getMlLinkUrl = (mlb: string) => {
    // Standard ML product match format is MLB-123456789 or MLB123456789
    // Mercado Livre redirects both cleanly
    const numericPart = mlb.replace(/\D/g, '');
    return `https://produto.mercadolivre.com.br/MLB-${numericPart}`;
  };

  return (
    <div className="fixed inset-0 z-[1000] flex items-center justify-center p-4">
      {/* Backdrop */}
      <motion.div
        initial={{ opacity: 0 }}
        animate={{ opacity: 1 }}
        exit={{ opacity: 0 }}
        onClick={onClose}
        className="absolute inset-0 bg-[#2C3E50]/80 backdrop-blur-sm"
      />

      {/* Modal Card */}
      <motion.div
        initial={{ opacity: 0, scale: 0.95, y: 15 }}
        animate={{ opacity: 1, scale: 1, y: 0 }}
        exit={{ opacity: 0, scale: 0.95, y: 15 }}
        className="relative bg-white rounded-3xl shadow-2xl w-full max-w-2xl overflow-hidden border border-gray-100 z-10 flex flex-col max-h-[85vh]"
      >
        {/* Header */}
        <div className="p-6 bg-[#FFE600] flex justify-between items-center relative shrink-0">
          <div className="flex items-center gap-3">
            <div className="w-10 h-10 rounded-xl bg-white/40 flex items-center justify-center shadow-inner">
              <ShoppingBag className="w-5 h-5 text-[#2D3277]" />
            </div>
            <div>
              <span className="text-[9px] font-black text-[#2D3277] uppercase tracking-widest block opacity-70">Anúncios Vinculados</span>
              <h3 className="text-sm font-black text-[#2D3277] uppercase tracking-wide truncate max-w-[400px]">
                {product.description}
              </h3>
            </div>
          </div>
          <button
            onClick={onClose}
            className="p-1.5 rounded-full bg-white/20 hover:bg-white/40 text-[#2D3277] transition-all cursor-pointer"
            title="Fechar"
          >
            <X className="w-5 h-5" />
          </button>
        </div>

        {/* Info panel */}
        <div className="bg-gray-50 border-b border-gray-100 p-4 px-6 flex flex-wrap gap-y-3 gap-x-6 justify-between items-center text-xs text-gray-500 shrink-0">
          <div className="flex items-center gap-2">
            <span className="font-bold text-gray-400 text-[10px] uppercase tracking-widest">SKU Interno:</span>
            <span className="px-2 py-0.5 bg-gray-200 text-gray-700 font-extrabold rounded-md border border-gray-300 uppercase">{product.sku}</span>
          </div>
          {product.skuRelated && (
            <div className="flex items-center gap-2">
              <span className="font-bold text-gray-400 text-[10px] uppercase tracking-widest">SKU Relacionado:</span>
              <span className="px-2 py-0.5 bg-gray-200 text-gray-600 font-bold rounded-md border border-gray-200 uppercase">{product.skuRelated}</span>
            </div>
          )}
          <div className="flex items-center gap-2">
            <span className="font-bold text-gray-400 text-[10px] uppercase tracking-widest">Estoque Total:</span>
            <span className="font-extrabold text-emerald-600">{product.quantity} un</span>
          </div>
        </div>

        {/* Content Body */}
        <div className="flex-1 overflow-y-auto p-6 space-y-4 custom-scrollbar">
          {loading ? (
            <div className="py-12 flex flex-col items-center justify-center gap-3">
              <div className="w-10 h-10 rounded-full border-4 border-accent border-t-transparent animate-spin" />
              <span className="text-xs font-black text-gray-400 uppercase tracking-widest">Buscando vínculos...</span>
            </div>
          ) : links.length === 0 ? (
            <div className="py-12 text-center max-w-sm mx-auto space-y-4">
              <div className="w-16 h-16 bg-gray-50 border border-gray-100 rounded-3xl flex items-center justify-center mx-auto shadow-sm">
                <HelpCircle className="w-8 h-8 text-gray-300" />
              </div>
              <div>
                <h4 className="text-xs font-black text-gray-700 uppercase tracking-wider mb-2">Sem anúncios vinculados</h4>
                <p className="text-xs text-gray-400 leading-relaxed">
                  Os vínculos com anúncios do Mercado livre são criados dinamicamente quando uma venda do canal é realizada ou importada no sistema contendo este produto.
                </p>
              </div>
            </div>
          ) : (
            <div className="space-y-3">
              <div className="text-[10px] font-black text-gray-400 uppercase tracking-widest px-2">
                <span>Identificador do Anúncio (MLB)</span>
              </div>
              
              <div className="space-y-2.5">
                {links.map((link) => (
                  <div
                    key={link.mlb}
                    className="group border border-gray-100 hover:border-[#FFE600]/80 bg-white rounded-2xl p-4 shadow-sm hover:shadow-md transition-all flex items-center justify-between gap-4"
                  >
                    <div className="flex-1 min-w-0">
                      <a
                        href={getMlLinkUrl(link.mlb)}
                        target="_blank"
                        rel="noopener noreferrer"
                        className="font-black text-sm text-blue-600 hover:text-blue-800 transition-colors flex items-center gap-1.5 uppercase group-hover:scale-[1.01] origin-left select-all"
                        title="Abrir anúncio no Mercado Livre"
                      >
                        {link.mlb}
                        <ExternalLink className="w-3.5 h-3.5 text-blue-500 opacity-70" />
                      </a>
                    </div>
                  </div>
                ))}
              </div>
            </div>
          )}
        </div>

        {/* Footer */}
        <div className="p-4 px-6 bg-gray-50 border-t border-gray-100 flex justify-end shrink-0">
          <button
            onClick={onClose}
            className="px-5 py-2.5 bg-gray-200 hover:bg-gray-300 text-gray-700 font-bold rounded-lg text-xs uppercase tracking-wider transition-all cursor-pointer active:scale-95"
          >
            Fechar
          </button>
        </div>
      </motion.div>
    </div>
  );
}
