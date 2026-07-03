import React, { useState, useEffect } from 'react';
import { collection, query, onSnapshot, orderBy, doc, addDoc, getDocs, deleteDoc, serverTimestamp, updateDoc, writeBatch, limit, setDoc } from 'firebase/firestore';
import { db } from '../lib/firebase';
import { motion, AnimatePresence } from 'motion/react';
import { Search, Calendar, Upload, FileText, Trash2, CheckCircle2, DollarSign, TrendingUp, ArrowUpRight, X, Eye, ShoppingCart, ShoppingBag, Plus, Download } from 'lucide-react';
import { cn } from '../lib/utils';
import { Sale, SaleItem } from '../types';

interface NfeSaidaItem {
  cProd: string;
  xProd: string;
  qCom: number;
  vUnCom: number;
  vProd: number;
}

interface SalesInvoice {
  id: string;
  nNF: string;
  serie?: string;
  name: string; // filename
  date: string;
  status: string;
  natOp: string;
  dhEmi: string;
  vNF: number;
  emit: {
    xNome: string;
    CNPJ: string;
  };
  dest: {
    xNome: string;
    CNPJ: string;
  };
  items: NfeSaidaItem[];
  createdAt: any;
  saleLinked?: boolean;
  saleLinkedId?: string;
  externalId?: string;
  xmlContent?: string;
}

const matchNFeToSale = (
  nNF: string,
  destNome: string,
  destCNPJ: string,
  vNF: number,
  externalId: string,
  sales: Sale[],
  invoiceName?: string,
  invoiceItems?: NfeSaidaItem[]
): { bestMatch: Sale | undefined; score: number; reason: string } => {
  if (!sales || sales.length === 0) {
    return { bestMatch: undefined, score: 0, reason: '' };
  }

  const cleanDoc = (val: string) => (val || '').replace(/\D/g, '');
  const xmlDocClean = cleanDoc(destCNPJ);

  const normalizeStr = (str: string) => 
    (str || '')
      .toLowerCase()
      .normalize("NFD")
      .replace(/[\u0300-\u036f]/g, "")
      .replace(/[^a-z0-9]/g, "")
      .trim();

  const xmlNameNorm = normalizeStr(destNome);
  const xmlNnfNorm = (nNF || '').trim();
  const xmlExternalIdNorm = (externalId || '').trim();

  let topSale: Sale | undefined = undefined;
  let maxScore = 0;
  let matchReason = '';

  for (const s of sales) {
    if (s.nfeXmlId) continue;

    let score = 0;
    const reasons: string[] = [];

    const sMlSaleId = (s.mlSaleId || '').trim();
    
    // 1. Direct ML Sale ID Match
    if (xmlExternalIdNorm && sMlSaleId && sMlSaleId === xmlExternalIdNorm) {
      score += 150;
      reasons.push("ID de Venda ML idêntico");
    } else if (xmlExternalIdNorm && s.customer && s.customer.includes(xmlExternalIdNorm)) {
      score += 120;
      reasons.push("ID de Venda ML no nome");
    } else if (xmlExternalIdNorm && typeof s.occurrence === 'string' && s.occurrence.includes(xmlExternalIdNorm)) {
      score += 125;
      reasons.push("ID de Venda ML em observações");
    }

    // 1b. XML Filename Match with Sale ID / ML ID
    if (invoiceName && sMlSaleId && (invoiceName.includes(sMlSaleId) || sMlSaleId.includes(invoiceName.replace(/\D/g, '')))) {
      score += 160;
      reasons.push("ID da Venda ML no nome do arquivo XML");
    }

    // 1c. XML Filename Match with Sale Number
    const sSaleNumStr = (s.saleNumber || '').toString();
    if (invoiceName && sSaleNumStr && invoiceName.includes(sSaleNumStr)) {
      score += 35;
      reasons.push("Nº de Venda no nome do arquivo XML");
    }

    // 2. CPF/CNPJ Match
    if (xmlDocClean && xmlDocClean.length >= 11) {
      const saleCustomerDoc = cleanDoc(s.customer || '');
      const saleOccurrenceDoc = cleanDoc(s.occurrence || '');
      
      if (saleCustomerDoc.includes(xmlDocClean) || xmlDocClean.includes(saleCustomerDoc)) {
        score += 80;
        reasons.push("CPF/CNPJ do cliente coincidente");
      } else if (saleOccurrenceDoc.includes(xmlDocClean)) {
        score += 70;
        reasons.push("CPF/CNPJ nas observações");
      }
    }

    // 3. Document Number / NFe Match
    if (xmlNnfNorm && sSaleNumStr && sSaleNumStr === xmlNnfNorm) {
      score += 50;
      reasons.push("Número da Nota igual ao Nº Venda");
    } else if (xmlNnfNorm && typeof s.occurrence === 'string' && s.occurrence.includes(xmlNnfNorm)) {
      score += 30;
      reasons.push("Número da Nota nas observações");
    }

    // 4. Name Match
    if (xmlNameNorm) {
      const sCustomerNorm = normalizeStr(s.customer);
      if (sCustomerNorm === xmlNameNorm) {
        score += 40;
        reasons.push("Nome do cliente idêntico");
      } else if (sCustomerNorm.includes(xmlNameNorm) || xmlNameNorm.includes(sCustomerNorm)) {
        score += 25;
        reasons.push("Nome parcial coincidente");
      }
    }

    // 5. Value Match
    const diffVal = Math.abs((s.total || 0) - vNF);
    if (diffVal < 0.05) {
      score += 20;
      reasons.push("Valor igual");
    } else if (diffVal < 5.0) {
      score += 5;
      reasons.push("Valor aproximado (< R$5)");
    }

    // 6. SKU Overlaps
    if (invoiceItems && invoiceItems.length > 0 && s.items && s.items.length > 0) {
      const saleSkus = s.items.map(it => (it.sku || '').toUpperCase().trim());
      const invoiceSkus = invoiceItems.map(it => (it.cProd || '').toUpperCase().trim());
      const commonSkus = saleSkus.filter(sku => sku && invoiceSkus.includes(sku));
      if (commonSkus.length > 0) {
        score += 30 * commonSkus.length;
        reasons.push(`${commonSkus.length} SKU(s) coincidentes (${commonSkus.join(', ')})`);
      }
    }

    if (score > maxScore) {
      maxScore = score;
      topSale = s;
      matchReason = reasons.join(', ');
    }
  }

  return {
    bestMatch: maxScore >= 40 ? topSale : undefined,
    score: maxScore,
    reason: matchReason
  };
};

const FinanceiroNfeSaida: React.FC = () => {
  const [invoices, setInvoices] = useState<SalesInvoice[]>([]);
  const [loading, setLoading] = useState(true);
  const [searchTerm, setSearchTerm] = useState('');
  const [uploading, setUploading] = useState(false);
  const [dragActive, setDragActive] = useState(false);
  const [selectedInvoice, setSelectedInvoice] = useState<SalesInvoice | null>(null);
  const [linkingInvoiceId, setLinkingInvoiceId] = useState<string | null>(null);
  const [saleSearchSelectionTerm, setSaleSearchSelectionTerm] = useState('');
  
  // Track already linked sales in existing "sales" collection (to cross-reference by NFe number or total)
  const [existingSales, setExistingSales] = useState<Sale[]>([]);

  useEffect(() => {
    // 1. Fetch sales invoices list
    // WARNING: Do NOT use orderBy('createdAt') in the Firestore query here.
    // If some documents do not have a 'createdAt' field, Firestore completely excludes them from lists.
    // Instead, we fetch all salesInvoices and sort them in-memory for 100% display coverage.
    const qInvoices = collection(db, 'salesInvoices');
    const unsubInvoices = onSnapshot(qInvoices, (snapshot) => {
      const data = snapshot.docs.map(doc => ({ id: doc.id, ...doc.data() })) as SalesInvoice[];
      
      // Resilient sorting in memory
      data.sort((a, b) => {
        const getTime = (val: any) => {
          if (!val) return 0;
          if (val.seconds) return val.seconds * 1000;
          if (val instanceof Date) return val.getTime();
          if (typeof val === 'string') return new Date(val).getTime();
          if (typeof val === 'number') return val;
          return 0;
        };
        return getTime(b.createdAt) - getTime(a.createdAt);
      });

      setInvoices(data);
      setLoading(false);
    }, (error) => {
      console.warn("Error loading salesInvoices:", error);
      setLoading(false);
    });

    // 2. Fetch existing sales to match & prevent duplicate creations
    const qSales = query(collection(db, 'sales'), orderBy('createdAt', 'desc'));
    const unsubSales = onSnapshot(qSales, (snapshot) => {
      const data = snapshot.docs.map(doc => ({ id: doc.id, ...doc.data() })) as Sale[];
      setExistingSales(data);
    }, (error) => {
      console.warn("Error loading sales for cross-reference:", error);
    });

    return () => {
      unsubInvoices();
      unsubSales();
    };
  }, []);

  // Background Auto-Deduplicator for existing duplicate salesInvoices in Firestore database
  useEffect(() => {
    if (loading || invoices.length === 0) return;

    const findAndCleanDuplicates = async () => {
      const groups: { [key: string]: SalesInvoice[] } = {};
      invoices.forEach(inv => {
        const key = `${inv.emit?.CNPJ || '00000000000000'}_${inv.nNF}`;
        if (!groups[key]) groups[key] = [];
        groups[key].push(inv);
      });

      const toDelete: string[] = [];
      Object.entries(groups).forEach(([key, group]) => {
        if (group.length > 1) {
          console.log(`[De-duplicate] Encontradas ${group.length} ocorrências da NF-e ${key}. Selecionando a melhor para preservar.`);
          
          // Sort group to find the "best" one to keep.
          // Priority standard:
          // 1. Linked to a sale gets highest preference (so we don't break existing linkages)
          // 2. Has xmlContent (so we preserve original full metadata)
          // 3. Newest doc fallback
          group.sort((a, b) => {
            const aLinked = a.saleLinked || a.saleLinkedId ? 1 : 0;
            const bLinked = b.saleLinked || b.saleLinkedId ? 1 : 0;
            if (aLinked !== bLinked) return bLinked - aLinked;

            const aXml = a.xmlContent ? 1 : 0;
            const bXml = b.xmlContent ? 1 : 0;
            if (aXml !== bXml) return bXml - aXml;

            const getTime = (val: any) => {
              if (!val) return 0;
              if (val.seconds) return val.seconds * 1000;
              if (val instanceof Date) return val.getTime();
              if (typeof val === 'string') return new Date(val).getTime();
              if (typeof val === 'number') return val;
              return 0;
            };
            return getTime(b.createdAt) - getTime(a.createdAt);
          });

          // The first one in sorted group is the BEST to preserve. The rest are scheduled to be deleted.
          const keepId = group[0].id;
          group.slice(1).forEach(dup => {
            if (dup.id !== keepId) {
              toDelete.push(dup.id);
            }
          });
        }
      });

      if (toDelete.length > 0) {
        console.log(`[De-duplicate] Iniciando exclusão de ${toDelete.length} duplicatas de NFes no Firestore...`);
        try {
          const batch = writeBatch(db);
          toDelete.forEach(id => {
            batch.delete(doc(db, 'salesInvoices', id));
          });
          await batch.commit();
          console.log(`[De-duplicate] ${toDelete.length} duplicatas deletadas com sucesso.`);
        } catch (err) {
          console.error("Erro ao limpar duplicatas:", err);
        }
      }
    };

    // Run with delay to avoid execution during high render frequency
    const timer = setTimeout(() => {
      findAndCleanDuplicates();
    }, 2500);

    return () => clearTimeout(timer);
  }, [invoices, loading]);

  // Background Auto-Linker for unlinked invoices and sales
  useEffect(() => {
    if (loading || invoices.length === 0 || existingSales.length === 0) return;

    // Filter unlinked invoices
    const unlinkedInvoices = invoices.filter(inv => !inv.saleLinked || !inv.saleLinkedId);
    if (unlinkedInvoices.length === 0) return;

    const autoLinkProcess = async () => {
      for (const inv of unlinkedInvoices) {
        // Compute best match
        const matchResult = matchNFeToSale(
          inv.nNF,
          inv.dest?.xNome || '',
          inv.dest?.CNPJ || '',
          inv.vNF,
          inv.externalId || '',
          existingSales,
          inv.name,
          inv.items
        );

        if (matchResult.bestMatch && matchResult.score >= 50) {
          const sale = matchResult.bestMatch;
          console.log(`[AutoLink] Auto-vinculando NF-e ${inv.nNF} à Venda #${sale.saleNumber} (${sale.customer}) - Score ${matchResult.score}`);
          
          try {
            const batch = writeBatch(db);
            
            // 1. Update invoice to be linked
            batch.update(doc(db, 'salesInvoices', inv.id), {
              saleLinked: true,
              saleLinkedId: sale.id,
              linkedAt: serverTimestamp()
            });

            // 2. Update sale with XML links
            batch.update(doc(db, 'sales', sale.id), {
              nfeXmlId: inv.id,
              nfeXmlNumber: inv.nNF,
              nfeStatus: 'Emitida',
              updatedAt: serverTimestamp()
            });

            await batch.commit();
          } catch (err) {
            console.error("Erro ao realizar vinculo automatico em lote:", err);
          }
        }
      }
    };

    const timer = setTimeout(() => {
      autoLinkProcess();
    }, 1200);

    return () => clearTimeout(timer);
  }, [invoices, existingSales, loading]);

  const handleDrag = (e: React.DragEvent) => {
    e.preventDefault();
    e.stopPropagation();
    if (e.type === "dragenter" || e.type === "dragover") {
      setDragActive(true);
    } else if (e.type === "dragleave") {
      setDragActive(false);
    }
  };

  const parseAndSaveXml = async (file: File, sessionKeys?: Set<string>) => {
    const reader = new FileReader();
    return new Promise<void>((resolve, reject) => {
      reader.onload = async (event) => {
        try {
          let xmlText = event.target?.result as string;
          let xmlTextCleaned = xmlText.trim().replace(/^\uFEFF/, "");
          xmlTextCleaned = xmlTextCleaned.replace(/&(?!(amp|lt|gt|quot|apos);)/g, '&amp;');

          const parser = new DOMParser();
          let xmlDoc = parser.parseFromString(xmlTextCleaned, "text/xml");

          const parserError = xmlDoc.getElementsByTagName("parsererror");
          const hasError = parserError.length > 0 || xmlDoc.querySelector('parsererror') !== null;
          if (hasError) {
            const detail = parserError[0]?.textContent || xmlDoc.querySelector('parsererror')?.textContent || '';
            throw new Error(`Erro de formatação no XML: ${detail.substring(0, 150)}`);
          }

          // A highly resilient getter that queries namespaced tags using *|tag and falls back to path matching
          const getVal = (path: string[], parent: Element | Document = xmlDoc): string => {
            try {
              let current: any = parent;
              for (const tag of path) {
                if (!current) return '';
                let matched = current.querySelector(`*|${tag}`);
                if (!matched) {
                  const descendants = Array.from(current.querySelectorAll('*')) as any[];
                  matched = descendants.find(el => el.localName === tag || el.localName?.toLowerCase() === tag.toLowerCase());
                }
                if (!matched) return '';
                current = matched;
              }
              return (current?.textContent || '').trim();
            } catch (e) {
              console.warn("Error resolving path:", path, e);
              return '';
            }
          };

          const nNF = getVal(['ide', 'nNF']);
          const serie = getVal(['ide', 'serie']);
          const emitCNPJ = getVal(['emit', 'CNPJ']) || '00000000000000';
          const emitNome = getVal(['emit', 'xNome']);
          const natOp = getVal(['ide', 'natOp']);
          const dhEmi = getVal(['ide', 'dhEmi']) || getVal(['ide', 'dEmi']) || new Date().toISOString();
          
          const vNFText = getVal(['total', 'ICMSTot', 'vNF']) || getVal(['vNF']) || '0';
          const vNF = parseFloat(vNFText.replace(',', '.') || '0');

          const destNome = getVal(['dest', 'xNome']) || getVal(['dest', 'xCpf']) || 'CONSUMIDOR FINAL';
          const destCNPJ = getVal(['dest', 'CNPJ']) || getVal(['dest', 'CPF']) || '000.000.000-00';

          if (!nNF) {
            throw new Error("O XML não possui a tag obrigatória de número da nota 'nNF'.");
          }

          // Check for duplication in active import session and prevent double insertion
          const dupKey = `${emitCNPJ}_${nNF}`;
          if (sessionKeys?.has(dupKey)) {
            console.log(`Nota ${nNF} com emitente ${emitCNPJ} já selecionada/processada nesta sessão de importação.`);
            resolve();
            return;
          }
          if (sessionKeys) {
            sessionKeys.add(dupKey);
          }

          // Check for duplication in already imported invoices using optional chaining against state
          const existingInv = invoices.find(inv => inv.nNF === nNF && inv.emit?.CNPJ === emitCNPJ);
          if (existingInv) {
            console.log(`Nota ${nNF} com emitente ${emitCNPJ} já importada anteriormente. Será sobreposta sem duplicação.`);
          }

          // Parse Items
          let detElements = Array.from(xmlDoc.querySelectorAll('*|det'));
          if (detElements.length === 0) {
            detElements = Array.from(xmlDoc.querySelectorAll('*')).filter((el: any) => el.localName?.toLowerCase() === 'det') as Element[];
          }

          const items: NfeSaidaItem[] = detElements.map(det => {
            const cProd = getVal(['prod', 'cProd'], det);
            const xProd = getVal(['prod', 'xProd'], det).toUpperCase();
            const qCom = parseFloat((getVal(['prod', 'qCom'], det) || '1').replace(',', '.'));
            const vUnCom = parseFloat((getVal(['prod', 'vUnCom'], det) || '0').replace(',', '.'));
            const vProd = parseFloat((getVal(['prod', 'vProd'], det) || '0').replace(',', '.'));

            return {
              cProd,
              xProd,
              qCom,
              vUnCom,
              vProd
            };
          });

          // Extrai o external_id de obsCont xCampo="external_id" (ID da venda no Mercado Livre)
          let externalId = '';
          try {
            const obsConts = Array.from(xmlDoc.querySelectorAll('*|obsCont, obsCont'));
            for (const obs of obsConts) {
              if (obs.getAttribute('xCampo') === 'external_id') {
                const xTextoEl = obs.querySelector('*|xTexto, xTexto');
                if (xTextoEl) {
                  externalId = (xTextoEl.textContent || '').trim();
                  break;
                }
              }
            }
          } catch (e) {
            console.warn("Erro ao ler obsCont external_id:", e);
          }

          // Se não encontrou no obsCont, tenta procurar um número de 10-21 dígitos no infCpl (Informações Complementares)
          if (!externalId) {
            const infCplText = getVal(['infAdic', 'infCpl']) || '';
            const mlMatch = infCplText.match(/(?:external_id|venda|pedido|id|venda\smeli|meli|ml)[:\s-]+(\d{10,21})/i) || 
                            infCplText.match(/(\d{15,20})/);
            if (mlMatch) {
              externalId = mlMatch[1];
            }
          }

          // Tenta auto-vincular com uma venda existente usando a lógica avançada
          let matchedSale: Sale | undefined = undefined;
          let matchReason = '';
          
          if (existingSales && existingSales.length > 0) {
            const matchResult = matchNFeToSale(nNF, destNome, destCNPJ, vNF, externalId, existingSales, file.name, items);
            matchedSale = matchResult.bestMatch;
            matchReason = matchResult.reason;
          }

          // Safe parsing of XML emission date
          let invoiceDate = new Date().toLocaleDateString('pt-BR');
          if (dhEmi) {
            try {
              const d = new Date(dhEmi);
              if (!isNaN(d.getTime())) {
                invoiceDate = d.toLocaleDateString('pt-BR');
              } else {
                const match = dhEmi.substring(0, 10).match(/^(\d{4})-(\d{2})-(\d{2})$/);
                if (match) {
                  invoiceDate = `${match[3]}/${match[2]}/${match[1]}`;
                }
              }
            } catch (e) {
              console.warn("Date parse error:", e);
            }
          }

          const invoicePayload = {
            nNF,
            serie: serie || '1',
            name: file.name,
            date: invoiceDate,
            status: existingInv?.status || 'Recebida',
            natOp,
            dhEmi,
            vNF,
            emit: {
              xNome: emitNome || 'Nossa Empresa',
              CNPJ: emitCNPJ
            },
            dest: {
              xNome: destNome,
              CNPJ: destCNPJ
            },
            items,
            createdAt: existingInv?.createdAt || serverTimestamp(),
            saleLinked: existingInv?.saleLinked !== undefined ? existingInv.saleLinked : (matchedSale ? true : false),
            saleLinkedId: existingInv?.saleLinkedId !== undefined ? existingInv.saleLinkedId : (matchedSale ? matchedSale.id : ''),
            externalId: existingInv?.externalId || externalId || '',
            matchReason: existingInv?.matchReason || matchReason || '',
            xmlContent: xmlText,
            updatedAt: serverTimestamp()
          };

          // Save to Firestore salesInvoices using custom deterministic ID (it guarantees 100% prevention of duplicates)
          const invoiceId = `${emitCNPJ}_${nNF}`;
          const savedInvoiceDocRef = doc(db, 'salesInvoices', invoiceId);
          await setDoc(savedInvoiceDocRef, invoicePayload);

          if (matchedSale && (!existingInv || !existingInv.saleLinked)) {
            const saleRef = doc(db, 'sales', matchedSale.id);
            await updateDoc(saleRef, {
              nfeXmlId: invoiceId,
              nfeXmlNumber: nNF,
              nfeStatus: 'Emitida',
              updatedAt: serverTimestamp()
            });
            console.log(`Auto-linked XML ${nNF} with Sale ${matchedSale.saleNumber}`);
          }

          resolve();
        } catch (err: any) {
          reject(err);
        }
      };
      reader.onerror = () => reject(new Error("Erro ao ler o arquivo físico."));
      reader.readAsText(file);
    });
  };

  const handleDrop = async (e: React.DragEvent) => {
    e.preventDefault();
    e.stopPropagation();
    setDragActive(false);

    if (e.dataTransfer.files && e.dataTransfer.files[0]) {
      setUploading(true);
      let successCount = 0;
      let errorMsgs = [];
      const sessionKeys = new Set<string>();

      for (let i = 0; i < e.dataTransfer.files.length; i++) {
        const file = e.dataTransfer.files[i];
        if (!file.name.endsWith('.xml')) {
          errorMsgs.push(`${file.name}: Apenas arquivos no formato XML são suportados.`);
          continue;
        }
        try {
          await parseAndSaveXml(file, sessionKeys);
          successCount++;
        } catch (err: any) {
          errorMsgs.push(`${file.name}: ${err.message || 'Erro deconhecido'}`);
        }
      }

      setUploading(false);
      if (errorMsgs.length > 0) {
        alert(`Importação concluída.\nSucesso: ${successCount} arquivo(s)\nErros:\n${errorMsgs.join('\n')}`);
      } else if (successCount > 0) {
        alert(`${successCount} XML de Saída importado(s) com sucesso!`);
      }
    }
  };

  const handleFileChange = async (e: React.ChangeEvent<HTMLInputElement>) => {
    if (e.target.files && e.target.files[0]) {
      setUploading(true);
      let successCount = 0;
      let errorMsgs = [];
      const sessionKeys = new Set<string>();

      for (let i = 0; i < e.target.files.length; i++) {
        const file = e.target.files[i];
        try {
          await parseAndSaveXml(file, sessionKeys);
          successCount++;
        } catch (err: any) {
          errorMsgs.push(`${file.name}: ${err.message || 'Erro desconhecido'}`);
        }
      }

      setUploading(false);
      // Reset input value
      e.target.value = '';

      if (errorMsgs.length > 0) {
        alert(`Importação concluída.\nSucesso: ${successCount} arquivo(s)\nErros:\n${errorMsgs.join('\n')}`);
      } else if (successCount > 0) {
        alert(`${successCount} XML de Saída importado(s) com sucesso!`);
      }
    }
  };

  const handleDownloadXml = (invoice: SalesInvoice) => {
    if (!invoice.xmlContent) {
      alert("Este XML foi importado anteriormente sem o salvamento do arquivo completo. Apenas notas importadas de agora em diante suportarão o download do arquivo original.");
      return;
    }
    try {
      const blob = new Blob([invoice.xmlContent], { type: 'text/xml;charset=utf-8;' });
      const url = URL.createObjectURL(blob);
      const link = document.createElement("a");
      link.setAttribute("href", url);
      link.setAttribute("download", invoice.name || `NF_${invoice.nNF}.xml`);
      link.style.visibility = 'hidden';
      document.body.appendChild(link);
      link.click();
      document.body.removeChild(link);
      URL.revokeObjectURL(url);
    } catch (err) {
      console.error("Erro ao baixar XML:", err);
      alert("Não foi possível gerar o download do arquivo XML.");
    }
  };

  const handleDeleteInvoice = async (invoiceId: string, nNF: string) => {
    if (!window.confirm(`Tem certeza de que deseja remover a NF-e n.º ${nNF} do registro?`)) return;
    try {
      await deleteDoc(doc(db, 'salesInvoices', invoiceId));
      if (selectedInvoice?.id === invoiceId) setSelectedInvoice(null);
      alert("Registro excluído com sucesso.");
    } catch (error) {
      alert("Erro ao excluir: " + String(error));
    }
  };

  const handleCreateSaleFromInvoice = async (invoice: SalesInvoice) => {
    if (isSaleAlreadyCreated(invoice.nNF)) {
      alert("Uma venda associada a esta Nota Fiscal já está registrada no financeiro!");
      return;
    }

    if (!window.confirm(`Deseja lançar contas a receber / venda para a NF-e n.º ${invoice.nNF}?`)) return;

    try {
      // 1. Determine local saleNumber
      let lastNumber = existingSales.reduce((max, s) => Math.max(max, s.saleNumber || 0), 0);
      const nextSaleNumber = lastNumber + 1;

      // 2. Map NfeSaidaItems to SaleItems
      const saleItems: SaleItem[] = invoice.items.map(item => ({
        productId: 'MANUAL-ENTRY', // Standard placeholder, user can map it on dispatch
        sku: item.cProd,
        description: item.xProd,
        quantity: item.qCom,
        unitPrice: item.vUnCom,
        totalPrice: item.vProd
      }));

      // Determine branch
      let branchName = 'Irmãos Pimenta';
      if (invoice.emit.xNome.toUpperCase().includes('FILIAL') || invoice.emit.CNPJ === '00000000000200') {
        branchName = 'Filial';
      }

      // Create Sale document matching database structures
      const salePayload = {
        saleNumber: nextSaleNumber,
        date: invoice.dhEmi ? invoice.dhEmi.split('T')[0] : new Date().toISOString().split('T')[0],
        customer: invoice.dest.xNome,
        seller: 'XML Import (Saída)',
        branch: branchName,
        paymentMethod: 'Boleto/Faturamento',
        costCenter: 'Vendas XML',
        dueDate: new Date(Date.now() + 30 * 24 * 60 * 60 * 1000).toISOString().split('T')[0], // 30 days
        status: 'Concluída' as const,
        nfeStatus: 'Emitida' as const,
        nfeXmlId: invoice.id,
        nfeXmlNumber: invoice.nNF,
        items: saleItems,
        subtotal: invoice.vNF,
        discount: 0,
        total: invoice.vNF,
        occurrence: `Lançado automaticamente a partir da NF-e de Saída n.º ${invoice.nNF}`,
        createdAt: serverTimestamp(),
        updatedAt: serverTimestamp()
      };

      // Register sale in Firestore
      const addedDoc = await addDoc(collection(db, 'sales'), salePayload);

      // Link in the salesInvoice doc as well
      const invoiceRef = doc(db, 'salesInvoices', invoice.id);
      await updateDoc(invoiceRef, {
        saleLinked: true,
        saleLinkedId: addedDoc.id
      });

      alert(`Sucesso! Venda #${nextSaleNumber} lançada no Contas a Receber com sucesso!`);
    } catch (e) {
      alert("Erro ao lançar venda no financeiro: " + String(e));
    }
  };

  // Check if there is already a sale with this NFe number in the occurrence/notes or specifically marked
  const isSaleAlreadyCreated = (nNF: string) => {
    return existingSales.some(s => {
      const occurrenceText = typeof s.occurrence === 'string' ? s.occurrence : '';
      return occurrenceText.includes(`NF-e de Saída n.º ${nNF}`) || 
             occurrenceText.includes(`NF n.º ${nNF}`) || 
             occurrenceText.includes(nNF);
    });
  };

  const findPossibleSaleToLink = (invoice: SalesInvoice) => {
    const xmlExternalId = invoice.externalId || '';
    const match = matchNFeToSale(
      invoice.nNF,
      invoice.dest?.xNome || '',
      invoice.dest?.CNPJ || '',
      invoice.vNF,
      xmlExternalId,
      existingSales,
      invoice.name,
      invoice.items
    );
    return match.bestMatch;
  };

  const handleLinkInvoiceToSaleManual = async (invoice: SalesInvoice, sale: Sale) => {
    if (!window.confirm(`Deseja vincular esta NF-e n.º ${invoice.nNF} à Venda #${sale.saleNumber || sale.id} de ${sale.customer}?`)) return;
    try {
      // update XML
      await updateDoc(doc(db, 'salesInvoices', invoice.id), {
        saleLinked: true,
        saleLinkedId: sale.id
      });
      // update sale
      await updateDoc(doc(db, 'sales', sale.id), {
        nfeXmlId: invoice.id,
        nfeXmlNumber: invoice.nNF,
        nfeStatus: 'Emitida',
        updatedAt: serverTimestamp()
      });
      alert("Sucesso! Nota fiscal vinculada à venda.");
    } catch (e) {
      alert("Erro ao vincular: " + String(e));
    }
  };

  const filteredInvoices = invoices.filter(inv => {
    return inv.nNF.includes(searchTerm) || 
           inv.dest.xNome.toLowerCase().includes(searchTerm.toLowerCase()) ||
           inv.dest.CNPJ.includes(searchTerm);
  });

  // Calculations for KPI Cards
  const totalValue = filteredInvoices.reduce((acc, curr) => acc + (curr.vNF || 0), 0);
  const countInvoices = filteredInvoices.length;
  const averageTicket = countInvoices > 0 ? totalValue / countInvoices : 0;

  return (
    <div className="p-8 space-y-8">
      {/* Header */}
      <div className="flex flex-col md:flex-row md:items-center justify-between gap-6">
        <div>
          <h1 className="text-4xl font-black text-gray-900 tracking-tight mb-2 uppercase">Notas Fiscais de Saída</h1>
          <p className="text-sm font-bold text-gray-500 uppercase tracking-widest flex items-center gap-2">
            <TrendingUp className="w-4 h-4 text-emerald-500" />
            Upload e visualização das NF-es de vendas emitidas pelas filiais
          </p>
        </div>
      </div>

      {/* KPI Cards */}
      <div className="grid grid-cols-1 md:grid-cols-3 gap-6">
        <div className="bg-white p-6 rounded-3xl border border-gray-100 shadow-sm flex items-center justify-between">
          <div>
            <p className="text-[10px] font-black text-gray-400 uppercase tracking-widest mb-1">Total Faturado (XML)</p>
            <p className="text-2xl font-black text-emerald-600">
              {totalValue.toLocaleString('pt-BR', { style: 'currency', currency: 'BRL' })}
            </p>
          </div>
          <div className="w-12 h-12 bg-emerald-50 text-emerald-600 rounded-2xl flex items-center justify-center">
            <DollarSign className="w-6 h-6" />
          </div>
        </div>

        <div className="bg-white p-6 rounded-3xl border border-gray-100 shadow-sm flex items-center justify-between">
          <div>
            <p className="text-[10px] font-black text-gray-400 uppercase tracking-widest mb-1">Notas Fiscais Emitidas</p>
            <p className="text-2xl font-black text-gray-900">
              {countInvoices} <span className="text-[10px] text-gray-400">XMLs</span>
            </p>
          </div>
          <div className="w-12 h-12 bg-blue-50 text-blue-600 rounded-2xl flex items-center justify-center">
            <FileText className="w-6 h-6" />
          </div>
        </div>

        <div className="bg-white p-6 rounded-3xl border border-gray-100 shadow-sm flex items-center justify-between">
          <div>
            <p className="text-[10px] font-black text-gray-400 uppercase tracking-widest mb-1">Ticket Médio por Nota</p>
            <p className="text-2xl font-black text-gray-900">
              {averageTicket.toLocaleString('pt-BR', { style: 'currency', currency: 'BRL' })}
            </p>
          </div>
          <div className="w-12 h-12 bg-purple-50 text-purple-600 rounded-2xl flex items-center justify-center">
            <ArrowUpRight className="w-6 h-6" />
          </div>
        </div>
      </div>

      {/* Upload Drag-and-Drop Area */}
      <div 
        onDragEnter={handleDrag} 
        onDragLeave={handleDrag} 
        onDragOver={handleDrag} 
        onDrop={handleDrop}
        onClick={() => document.getElementById('sales-nfe-file-input')?.click()}
        className={cn(
          "w-full bg-white rounded-[2.5rem] border-2 border-dashed p-10 text-center group cursor-pointer transition-all duration-300 shadow-sm flex flex-col items-center justify-center gap-4",
          dragActive ? "border-accent bg-accent/5 scale-[1.01]" : "border-gray-100 hover:border-accent hover:bg-gray-50/50"
        )}
      >
        <Upload className={cn("w-10 h-10 text-gray-400 transition-colors duration-300", dragActive ? "text-accent" : "group-hover:text-accent")} />
        <div>
          <h3 className="text-sm font-black uppercase text-gray-900">Importar XMLs de Vendas (NFs de Saída)</h3>
          <p className="text-[10px] text-gray-500 font-bold uppercase tracking-widest mt-2">
            Arraste e solte múltiplos arquivos XML de saída aqui, ou clique para navegar
          </p>
        </div>
        <input 
          type="file" 
          id="sales-nfe-file-input" 
          accept=".xml" 
          multiple 
          className="hidden" 
          onChange={handleFileChange} 
        />
        {uploading && (
          <div className="text-xs font-black text-accent uppercase tracking-wider animate-pulse">
            Processando XML(s)... Por favor, aguarde
          </div>
        )}
      </div>

      {/* Search & List */}
      <div className="space-y-4">
        <div className="bg-white p-6 rounded-[2.5rem] border border-gray-100 shadow-sm">
          <div className="relative">
            <Search className="absolute left-4 top-1/2 -translate-y-1/2 w-5 h-5 text-gray-400" />
            <input
              type="text"
              placeholder="Buscar por n.º da nota ou nome do comprador..."
              className="w-full pl-12 pr-4 py-4 bg-gray-50 border border-gray-100 rounded-2xl text-sm font-bold outline-none focus:border-accent transition-all uppercase"
              value={searchTerm}
              onChange={(e) => setSearchTerm(e.target.value)}
            />
          </div>
        </div>

        <div className="bg-white rounded-[2.5rem] border border-gray-100 shadow-sm overflow-hidden">
          <div className="overflow-x-auto">
            <table className="w-full text-left">
              <thead>
                <tr className="border-b border-gray-50">
                  <th className="px-8 py-6 text-[10px] font-black text-gray-400 uppercase tracking-widest">N.º Nota</th>
                  <th className="px-8 py-6 text-[10px] font-black text-gray-400 uppercase tracking-widest">Série</th>
                  <th className="px-8 py-6 text-[10px] font-black text-gray-400 uppercase tracking-widest">Data</th>
                  <th className="px-8 py-6 text-[10px] font-black text-gray-400 uppercase tracking-widest">Destinatário (Cliente)</th>
                  <th className="px-8 py-6 text-[10px] font-black text-gray-400 uppercase tracking-widest">Emitente</th>
                  <th className="px-8 py-6 text-[10px] font-black text-gray-400 uppercase tracking-widest">Valor da Nota</th>
                  <th className="px-8 py-6 text-[10px] font-black text-gray-400 uppercase tracking-widest">Faturamento</th>
                  <th className="px-8 py-6 text-[10px] font-black text-gray-400 uppercase tracking-widest text-right">Ações</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-gray-50">
                {filteredInvoices.map((inv) => {
                  const linkedSale = existingSales.find(s => 
                    s.id === inv.saleLinkedId || 
                    s.nfeXmlId === inv.id || 
                    (s.nfeXmlNumber && s.nfeXmlNumber === inv.nNF)
                  ) || findPossibleSaleToLink(inv);
                  const saleCreated = inv.saleLinked || isSaleAlreadyCreated(inv.nNF) || !!linkedSale;
                  return (
                    <tr key={inv.id} className="hover:bg-gray-50 transition-colors">
                      <td className="px-8 py-6">
                        <div className="flex items-center gap-2">
                          <FileText className="w-4 h-4 text-accent" />
                          <span className="text-xs font-black text-gray-900">{inv.nNF}</span>
                        </div>
                      </td>
                      <td className="px-8 py-6 text-xs text-gray-500 font-bold">{inv.serie || '1'}</td>
                      <td className="px-8 py-6 text-xs text-gray-900 font-bold">{inv.date}</td>
                      <td className="px-8 py-6">
                        <div className="flex flex-col">
                          <span className="text-xs font-black text-gray-900 uppercase truncate max-w-[200px]">{inv.dest.xNome}</span>
                          <span className="text-[10px] font-mono text-gray-400">{inv.dest.CNPJ}</span>
                        </div>
                      </td>
                      <td className="px-8 py-6 text-xs text-gray-500 font-bold uppercase truncate max-w-[150px]">
                        {inv.emit.xNome}
                      </td>
                      <td className="px-8 py-6 text-xs font-black text-gray-900">
                        {inv.vNF.toLocaleString('pt-BR', { style: 'currency', currency: 'BRL' })}
                      </td>
                      <td className="px-8 py-6">
                        {saleCreated ? (
                          <div className="flex flex-col gap-1">
                            <span className="inline-flex items-center gap-1.5 px-3 py-1 bg-emerald-50 text-emerald-700 rounded-full text-[10px] font-bold border border-emerald-200 max-w-fit pointer-events-none">
                              <CheckCircle2 className="w-3.5 h-3.5 text-emerald-600 animate-pulse" />
                              venda #{((linkedSale?.saleNumber || 1).toString().padStart(4, '0'))} vinculada na NF {inv.nNF}
                            </span>
                          </div>
                        ) : (
                          <div className="flex flex-col gap-1.5 relative">
                            <button
                              onClick={() => handleCreateSaleFromInvoice(inv)}
                              className="inline-flex items-center gap-1 px-2.5 py-1 bg-amber-50 text-amber-600 rounded-full text-[9px] font-black uppercase tracking-wider border border-amber-100 hover:bg-amber-100 transition-colors max-w-fit"
                            >
                              <Plus className="w-3 h-3" /> Integrar Venda
                            </button>

                            {linkingInvoiceId === inv.id ? (
                              <div className="absolute top-full left-0 mt-1 bg-white p-3 rounded-2xl border border-gray-200 flex flex-col gap-2 w-[240px] z-50 shadow-xl">
                                <span className="text-[9px] font-black text-gray-500 uppercase">Selecione a Venda:</span>
                                <input
                                  type="text"
                                  placeholder="Pesquisar venda..."
                                  value={saleSearchSelectionTerm}
                                  onChange={(e) => setSaleSearchSelectionTerm(e.target.value)}
                                  className="w-full text-[10px] px-2 py-1 border border-gray-200 rounded-xl bg-white font-bold text-gray-900 focus:outline-none focus:border-accent"
                                />
                                <div className="max-h-[120px] overflow-y-auto flex flex-col gap-1 bg-gray-50 border border-gray-100 rounded-xl p-1">
                                  {existingSales
                                    .filter(s => {
                                      if (s.nfeXmlId) return false;
                                      const term = saleSearchSelectionTerm.toLowerCase().trim();
                                      if (!term) return true;

                                      const nameMatch = s.customer?.toLowerCase().includes(term);
                                      const numberMatch = s.saleNumber?.toString().includes(term);
                                      const mlSaleMatch = s.mlSaleId?.toLowerCase().includes(term);
                                      const occurrenceMatch = s.occurrence?.toLowerCase().includes(term);
                                      
                                      const cleanTerm = term.replace(/\D/g, '');
                                      const customerDoc = (s.customer || '').replace(/\D/g, '');
                                      const docMatch = cleanTerm && customerDoc.includes(cleanTerm);

                                      return nameMatch || numberMatch || mlSaleMatch || occurrenceMatch || docMatch;
                                    })
                                    .slice(0, 15)
                                    .map(s => (
                                      <button
                                        key={s.id}
                                        onClick={() => {
                                          handleLinkInvoiceToSaleManual(inv, s);
                                          setLinkingInvoiceId(null);
                                        }}
                                        className="text-[9px] text-left px-2 py-1 hover:bg-gray-100 rounded-lg text-gray-700 font-bold block truncate"
                                      >
                                        #{s.saleNumber} - {s.customer} ({s.total.toLocaleString('pt-BR', { style: 'currency', currency: 'BRL' })})
                                      </button>
                                    ))
                                  }
                                  {existingSales.filter(s => {
                                    if (s.nfeXmlId) return false;
                                    const term = saleSearchSelectionTerm.toLowerCase().trim();
                                    if (!term) return true;

                                    const nameMatch = s.customer?.toLowerCase().includes(term);
                                    const numberMatch = s.saleNumber?.toString().includes(term);
                                    const mlSaleMatch = s.mlSaleId?.toLowerCase().includes(term);
                                    const occurrenceMatch = s.occurrence?.toLowerCase().includes(term);
                                    
                                    const cleanTerm = term.replace(/\D/g, '');
                                    const customerDoc = (s.customer || '').replace(/\D/g, '');
                                    const docMatch = cleanTerm && customerDoc.includes(cleanTerm);

                                    return nameMatch || numberMatch || mlSaleMatch || occurrenceMatch || docMatch;
                                  }).length === 0 && (
                                    <span className="text-[9px] text-gray-400 p-2 text-center block">Nenhuma venda unlinked</span>
                                  )}
                                </div>
                                <div className="flex gap-1 justify-end">
                                  <button
                                    onClick={() => setLinkingInvoiceId(null)}
                                    className="px-2 py-1 bg-gray-100 hover:bg-gray-200 text-gray-600 rounded-lg text-[9px] font-bold transition-colors"
                                  >
                                    Cancelar
                                  </button>
                                </div>
                              </div>
                            ) : (
                              <button
                                onClick={() => {
                                  const possible = findPossibleSaleToLink(inv);
                                  setSaleSearchSelectionTerm(possible ? possible.saleNumber?.toString() : '');
                                  setLinkingInvoiceId(inv.id);
                                }}
                                className="inline-flex items-center gap-1 px-2.5 py-1 bg-blue-50 text-blue-600 rounded-full text-[9px] font-black uppercase tracking-wider border border-blue-100 hover:bg-blue-100 transition-colors max-w-fit"
                              >
                                Vincular Venda
                              </button>
                            )}
                          </div>
                        )}
                      </td>
                      <td className="px-8 py-6 text-right">
                        <div className="flex items-center justify-end gap-2">
                          <button
                            onClick={() => setSelectedInvoice(inv)}
                            className="p-2 text-gray-400 hover:text-accent rounded-xl hover:bg-gray-100 transition-all font-bold text-xs"
                            title="Visualizar Itens da Nota"
                          >
                            <Eye className="w-4 h-4" />
                          </button>
                          {inv.xmlContent ? (
                            <button
                              onClick={() => handleDownloadXml(inv)}
                              className="p-2 text-emerald-600 hover:text-emerald-800 rounded-xl hover:bg-emerald-50 transition-all"
                              title="Baixar Arquivo XML"
                            >
                              <Download className="w-4 h-4" />
                            </button>
                          ) : (
                            <button
                              disabled
                              className="p-2 text-gray-300 cursor-not-allowed opacity-50 rounded-xl"
                              title="Arquivo XML não disponível para esta nota antiga"
                            >
                              <Download className="w-4 h-4" />
                            </button>
                          )}
                          <button
                            onClick={() => handleDeleteInvoice(inv.id, inv.nNF)}
                            className="p-2 text-gray-400 hover:text-red-600 rounded-xl hover:bg-red-50 transition-all"
                            title="Excluir Registro"
                          >
                            <Trash2 className="w-4 h-4" />
                          </button>
                        </div>
                      </td>
                    </tr>
                  );
                })}
                {filteredInvoices.length === 0 && !loading && (
                  <tr>
                    <td colSpan={8} className="px-8 py-20 text-center">
                      <div className="flex flex-col items-center gap-4">
                        <div className="w-16 h-16 bg-gray-50 rounded-full flex items-center justify-center">
                          <FileText className="w-8 h-8 text-gray-300" />
                        </div>
                        <p className="text-[10px] font-black text-gray-400 uppercase tracking-widest">Nenhuma NF-e de saída registrada</p>
                      </div>
                    </td>
                  </tr>
                )}
              </tbody>
            </table>
          </div>
        </div>
      </div>

      {/* Model - XML Items Details */}
      <AnimatePresence>
        {selectedInvoice && (
          <div className="fixed inset-0 z-50 flex items-center justify-center p-4">
            <motion.div
              initial={{ opacity: 0 }}
              animate={{ opacity: 1 }}
              exit={{ opacity: 0 }}
              className="absolute inset-0 bg-[#121921]/95 backdrop-blur-sm"
              onClick={() => setSelectedInvoice(null)}
            />
            <motion.div
              initial={{ scale: 0.95, opacity: 0, y: 20 }}
              animate={{ scale: 1, opacity: 1, y: 0 }}
              exit={{ scale: 0.95, opacity: 0, y: 20 }}
              className="relative bg-white w-full max-w-2xl rounded-[3rem] shadow-2xl overflow-hidden"
              onClick={e => e.stopPropagation()}
            >
              <div className="p-10">
                <div className="flex items-center justify-between mb-8">
                  <div>
                    <span className="text-[10px] font-black text-accent uppercase tracking-[0.2em] mb-1 block">
                      NF-e de Venda (Saída)
                    </span>
                    <h2 className="text-3xl font-black text-gray-900 uppercase tracking-tight">
                      Nota n.º {selectedInvoice.nNF} {selectedInvoice.serie && `(Série ${selectedInvoice.serie})`}
                    </h2>
                  </div>
                  <button onClick={() => setSelectedInvoice(null)} className="p-3 bg-gray-50 hover:bg-gray-100 rounded-2xl transition-all">
                    <X className="w-6 h-6 text-gray-400" />
                  </button>
                </div>

                <div className="grid grid-cols-2 gap-6 mb-8 bg-gray-50 p-6 rounded-3xl">
                  <div>
                    <p className="text-[9px] font-black text-gray-400 uppercase tracking-widest mb-1">Destinatário (Comprador)</p>
                    <p className="text-sm font-black text-gray-900 uppercase truncate">{selectedInvoice.dest.xNome}</p>
                    <p className="text-[10px] font-mono text-gray-400">{selectedInvoice.dest.CNPJ}</p>
                  </div>
                  <div>
                    <p className="text-[9px] font-black text-gray-400 uppercase tracking-widest mb-1">Emitente (Nossa Unidade)</p>
                    <p className="text-sm font-black text-gray-900 uppercase truncate">{selectedInvoice.emit.xNome}</p>
                    <p className="text-[10px] font-mono text-gray-400">{selectedInvoice.emit.CNPJ}</p>
                  </div>
                  <div>
                    <p className="text-[9px] font-black text-gray-400 uppercase tracking-widest mb-1">Data de Emissão</p>
                    <p className="text-sm font-black text-gray-900">
                      {selectedInvoice.dhEmi ? new Date(selectedInvoice.dhEmi).toLocaleString('pt-BR') : selectedInvoice.date}
                    </p>
                  </div>
                  <div>
                    <p className="text-[9px] font-black text-gray-400 uppercase tracking-widest mb-1">Faturamento Total</p>
                    <p className="text-sm font-black text-emerald-600">
                      {selectedInvoice.vNF.toLocaleString('pt-BR', { style: 'currency', currency: 'BRL' })}
                    </p>
                  </div>
                </div>

                <div className="space-y-4">
                  <h3 className="text-xs font-black text-gray-900 uppercase tracking-widest px-1">Produtos Faturados</h3>
                  <div className="max-h-[300px] overflow-y-auto pr-2 space-y-3">
                    {selectedInvoice.items.map((item, idx) => (
                      <div key={idx} className="flex items-center justify-between p-4 border border-gray-100 rounded-2xl bg-white">
                        <div className="flex items-center gap-4">
                          <div className="w-10 h-10 bg-gray-50 rounded-xl flex items-center justify-center text-gray-400">
                            <ShoppingBag className="w-5 h-5" />
                          </div>
                          <div>
                            <p className="text-[10px] font-black text-gray-900 uppercase">CÓD. {item.cProd}</p>
                            <p className="text-[10px] font-bold text-gray-400 uppercase tracking-tight truncate max-w-[240px]">
                              {item.xProd}
                            </p>
                          </div>
                        </div>
                        <div className="text-right">
                          <p className="text-xs font-black text-gray-900">x {item.qCom}</p>
                          <p className="text-[9px] font-bold text-gray-400">
                            {item.vUnCom.toLocaleString('pt-BR', { style: 'currency', currency: 'BRL' })} un.
                          </p>
                          <p className="text-[10px] font-black text-gray-800">
                            {item.vProd.toLocaleString('pt-BR', { style: 'currency', currency: 'BRL' })}
                          </p>
                        </div>
                      </div>
                    ))}
                  </div>
                </div>

                <div className="mt-8 pt-6 border-t border-gray-50 flex justify-between items-center">
                  <div className="flex items-center gap-3">
                    {!isSaleAlreadyCreated(selectedInvoice.nNF) ? (
                      <button
                        onClick={() => {
                          handleCreateSaleFromInvoice(selectedInvoice);
                          setSelectedInvoice(null);
                        }}
                        className="px-6 py-4 bg-emerald-600 text-white rounded-2xl font-black uppercase tracking-widest text-xs hover:bg-emerald-700 transition-all flex items-center gap-2"
                      >
                        <Plus className="w-4 h-4" /> Integrar Venda no Financeiro
                      </button>
                    ) : (
                      <span className="text-[10px] font-black text-emerald-600 uppercase tracking-widest bg-emerald-50 px-3 py-2 rounded-full flex items-center gap-1.5">
                        <CheckCircle2 className="w-4 h-4" /> Já integrado no Contas de Receber
                      </span>
                    )}

                    {selectedInvoice.xmlContent && (
                      <button
                        onClick={() => handleDownloadXml(selectedInvoice)}
                        className="px-6 py-4 bg-teal-600 hover:bg-teal-700 text-white rounded-2xl font-black uppercase tracking-widest text-xs transition-all flex items-center gap-2"
                        title="Baixar arquivo XML completo"
                      >
                        <Download className="w-4 h-4" /> Baixar XML Original
                      </button>
                    )}
                  </div>
                  <button
                    onClick={() => setSelectedInvoice(null)}
                    className="px-8 py-4 bg-gray-900 text-white rounded-2xl font-black uppercase tracking-widest text-xs hover:bg-accent transition-all"
                  >
                    Fechar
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

export default FinanceiroNfeSaida;
