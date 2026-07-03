import { Timestamp } from 'firebase/firestore';

export const cleanData = (data: any): any => {
  if (data === null || typeof data !== 'object') return data;
  if (Array.isArray(data)) {
    return data.map(item => cleanData(item));
  }
  const clean: any = {};
  Object.keys(data).forEach(key => {
    if (data[key] !== undefined) {
      clean[key] = cleanData(data[key]);
    }
  });
  return clean;
};

export const smartParseFloat = (val: any): number => {
  if (val === undefined || val === null || val === '') return 0;
  if (typeof val === 'number') return val;
  const s = String(val).trim();
  // Remove currency symbol and whitespace
  const clean = s.replace(/R\$/gi, '').replace(/\s/g, '');
  
  // Handle Brazilian format with comma as decimal
  if (clean.includes(',') && (clean.toUpperCase().includes('E+') || !clean.includes('.'))) {
    return parseFloat(clean.replace(',', '.')) || 0;
  }
  
  if (clean.includes(',') && clean.includes('.')) {
    if (clean.indexOf('.') < clean.indexOf(',')) {
      return parseFloat(clean.replace(/\./g, '').replace(',', '.')) || 0;
    }
  }
  
  if (clean.includes(',') && !clean.includes('.')) {
    return parseFloat(clean.replace(',', '.')) || 0;
  }
  
  return parseFloat(clean) || 0;
};

export const parseXmlNumber = (val: any) => {
  if (typeof val === 'number') return val;
  if (!val) return 0;
  return parseFloat(String(val).replace(',', '.') || '0');
};

export const getFirebaseTimestampDate = (ts: any): Date => {
  if (!ts) return new Date();
  if (ts instanceof Date) return ts;
  if (ts.toDate && typeof ts.toDate === 'function') return ts.toDate();
  if (typeof ts === 'string') return new Date(ts);
  if (ts.seconds) return new Date(ts.seconds * 1000);
  return new Date();
};

export const safeLocalStorageSet = (key: string, value: string): void => {
  try {
    localStorage.setItem(key, value);
  } catch (e: any) {
    if (e.name === 'QuotaExceededError' || e.code === 22 || e.code === 1014) {
      console.warn(`[localStorage] Limit exceeded setting key: "${key}". Skipping cache.`);
    } else {
      console.error(`[localStorage] Error setting key: "${key}":`, e);
    }
  }
};

export const normalizeSku = (sku: string | undefined | null): string => {
  if (!sku) return '';
  return String(sku).replace(/[\s\.\-_]/g, '').trim().toUpperCase();
};

export const getSaleAccountingDate = (sale: any): string => {
  if (!sale) return '';
  
  // If we have an explicit shippedDate already set, respect it!
  if (sale.shippedDate) {
    return sale.shippedDate;
  }
  
  // Check if the sale date is in May 2026
  if (sale.date) {
    const saleDateStr = String(sale.date);
    // May matches e.g. "2026-05"
    if (saleDateStr.startsWith('2026-05')) {
      // Default dispatch / accounting month is June 2026 as requested
      return '2026-06-01T03:00:00.000Z';
    }
  }
  
  return sale.date || '';
};


