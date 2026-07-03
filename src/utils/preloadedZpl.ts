/**
 * ZPL Label processing and preloaded database
 */

// We preload the specific sale ZPL requested by the user so it works instantly.
export const PRELOADED_ZPL: Record<string, string> = {};

/**
 * Extracts the Mercado Livre Sale ID from a standard raw ZPL string context
 */
export function extractMlSaleIdFromZpl(zpl: string): string | null {
  // 1. Try to find "Pack ID: <digits>" or "Venda: <digits>" - gets the prefix (e.g. 20000)
  const prefixMatch = zpl.match(/(?:Pack ID:|Venda:)\s*(\d+)/i);
  const prefix = prefixMatch ? prefixMatch[1].trim() : "";

  // 2. Try to find the 10-12 digit sub-order number inside ^FD...^FS near it (usually starting with 13 or 16)
  // We can scan all ^FD(\d+)^FS blocks and find the one that is between 10 and 12 digits
  const matches = [...zpl.matchAll(/\^FD(\d{10,12})\^FS/g)];
  if (matches.length > 0) {
    // Return the first matched long digits string combined with prefix
    const orderNum = matches[0][1];
    return prefix + orderNum;
  }

  // Fallback: search for numbers of length 11 directly
  const rawNumMatch = zpl.match(/\b(13\d{9}|16\d{9})\b/);
  if (rawNumMatch) {
    return prefix + rawNumMatch[1];
  }

  // If we had no prefix but found any long digits, we can return that
  const anyLongMatch = zpl.match(/\b(13\d{9,11}|16\d{9,11}|20000\d{10,12})\b/);
  if (anyLongMatch) {
    return anyLongMatch[1];
  }

  return null;
}

/**
 * Robustly matches a sale with its linked ZPL label inside a registry,
 * ignoring format/prefix discrepancies.
 */
export function findLinkedZpl(
  sale: { mlSaleId?: string; saleNumber?: number; id?: string } | null,
  zplRegistry: Record<string, string>
): string | null {
  if (!sale) return null;
  const mlId = String(sale.mlSaleId || '').trim();
  const saleNum = String(sale.saleNumber || '').trim();
  
  if (mlId && zplRegistry[mlId]) {
    return zplRegistry[mlId];
  }
  if (saleNum && zplRegistry[saleNum]) {
    return zplRegistry[saleNum];
  }
  
  const cleanMlId = mlId.replace(/\D/g, '');
  const cleanSaleNum = saleNum.replace(/\D/g, '');
  
  if (!cleanMlId && !cleanSaleNum) return null;

  for (const key of Object.keys(zplRegistry)) {
    const cleanKey = key.replace(/\D/g, '');
    if (!cleanKey) continue;
    
    if (cleanMlId && (cleanKey.includes(cleanMlId) || cleanMlId.includes(cleanKey))) {
      return zplRegistry[key];
    }
    if (cleanSaleNum && (cleanKey.includes(cleanSaleNum) || cleanSaleNum.includes(cleanKey))) {
      return zplRegistry[key];
    }
  }
  return null;
}

/**
 * Splits a batch ZPL content by ^XZ and maps them to their extracted Mercado Livre Sale IDs
 */
export function parseZplBatch(batchText: string): Record<string, string> {
  const result: Record<string, string> = {};
  if (!batchText) return result;

  // Split by label end delimiter
  const parts = batchText.split(/\^XZ/g);

  for (let part of parts) {
    let clean = part.trim();
    if (!clean) continue;

    // Ensure it has opening tag
    if (!clean.includes('^XA')) {
      const xaIndex = clean.indexOf('^XA');
      if (xaIndex !== -1) {
        clean = clean.substring(xaIndex);
      } else {
        // Skip invalid blocks
        continue;
      }
    }

    // Re-attach ^XZ
    const fullZpl = clean + '\n^XZ';
    const saleId = extractMlSaleIdFromZpl(fullZpl);
    if (saleId) {
      result[saleId] = fullZpl;
    }
  }

  return result;
}
