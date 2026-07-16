import { NfeData, Company, Product } from '../types';
import { MATRIZ_CNPJ, FILIAL_CNPJ, FILIAL_NFS_OVERRIDE } from '../constants';

export const getProductStockForCompany = (product: Product | undefined | null, company: Company | undefined | null): number => {
  if (!product || !product.stockBreakdown || !company) return 0;
  
  // Choose standard friendly name based on company type
  const standardKey = company.type === 'filial' ? 'Desk On Click' : 'Irmãos Pimenta';
  
  // 1. Prioritize standard Friendly name key which is the write target of resolveStockKey
  if (product.stockBreakdown[standardKey] !== undefined) {
    return Number(product.stockBreakdown[standardKey]) || 0;
  }

  // 2. Fallback check with company ID
  if (product.stockBreakdown[company.id] !== undefined) {
    return Number(product.stockBreakdown[company.id]) || 0;
  }
  
  // 3. Fallback check by name (razaoSocial or nomeFantasia)
  if (company.nomeFantasia && product.stockBreakdown[company.nomeFantasia] !== undefined) {
    return Number(product.stockBreakdown[company.nomeFantasia]) || 0;
  }
  if (company.razaoSocial && product.stockBreakdown[company.razaoSocial] !== undefined) {
    return Number(product.stockBreakdown[company.razaoSocial]) || 0;
  }
  
  // 4. Fallback check by type list
  if (company.type === 'matriz') {
    const listMatriz = ['Irmãos Pimenta', 'Irmãos Pimenta Ltda', 'Matriz', 'Irmao Pimenta', 'Irmãos Pimenta S.A.', 'Irmaos Pimenta'];
    for (const key of listMatriz) {
      if (product.stockBreakdown[key] !== undefined) {
        return Number(product.stockBreakdown[key]) || 0;
      }
    }
  } else if (company.type === 'filial') {
    const listFilial = ['Desk On Click', 'Desk On Click Ltda', 'Filial', 'DeskOnClick'];
    for (const key of listFilial) {
      if (product.stockBreakdown[key] !== undefined) {
        return Number(product.stockBreakdown[key]) || 0;
      }
    }
  }
  
  // 4. Case-insensitive lower match of name or type keywords
  const keys = Object.keys(product.stockBreakdown);
  const companyNomeLower = (company.nomeFantasia || company.razaoSocial || '').toLowerCase();
  for (const k of keys) {
    if (k.toLowerCase() === companyNomeLower) {
      return Number(product.stockBreakdown[k]) || 0;
    }
    if (company.type === 'matriz' && (k.toLowerCase().includes('matriz') || k.toLowerCase().includes('pimenta') || k.toLowerCase().includes('irmao'))) {
      return Number(product.stockBreakdown[k]) || 0;
    }
    if (company.type === 'filial' && (k.toLowerCase().includes('filial') || k.toLowerCase().includes('desk') || k.toLowerCase().includes('click'))) {
      return Number(product.stockBreakdown[k]) || 0;
    }
  }
  
  return 0;
};

export const resolveCompanyFromBranch = (branch: string | undefined | null, companies: Company[] | undefined | null): Company | undefined => {
  if (!branch || !companies || companies.length === 0) return undefined;
  
  // 1. Direct match by id
  let found = companies.find(c => c.id === branch);
  if (found) return found;
  
  // 2. Direct match by name (case-insensitive)
  const normBranch = branch.trim().toLowerCase();
  found = companies.find(c => 
    (c.nomeFantasia || '').toLowerCase() === normBranch || 
    (c.razaoSocial || '').toLowerCase() === normBranch
  );
  if (found) return found;

  // 3. Typo/Partial matching rules
  if (normBranch.includes('click') || normBranch.includes('filial')) {
    found = companies.find(c => c.type === 'filial');
    if (found) return found;
  }
  if (normBranch.includes('pimenta') || normBranch.includes('matriz') || normBranch.includes('rota')) {
    found = companies.find(c => c.type === 'matriz');
    if (found) return found;
  }

  // Fallback to type matches for legacy names
  if (branch === 'Filial' || branch === 'Desk On Click') {
    return companies.find(c => c.type === 'filial');
  }
  
  return companies.find(c => c.type === 'matriz') || companies[0];
};

export const getDetectedCompany = (nfe: NfeData, companies?: Company[]): Company | undefined => {
  const destCnpj = nfe.dest?.CNPJ?.replace(/\D/g, '') || '';
  const destNomeUpper = (nfe.dest?.xNome || '').toUpperCase();
  const destIe = (nfe.dest as any)?.IE?.replace(/\D/g, '') || '';

  const isFilialMatch = 
    destCnpj === '42333647000185' || 
    destCnpj.includes('42333647000185') ||
    destNomeUpper.includes('DESK ON CLICK') || 
    destNomeUpper.includes('DESK ON CLICK SERVICOS ADMINISTRATIVOS') ||
    destIe === '134826515118';

  if (!companies || companies.length === 0) {
    if (isFilialMatch) {
      return { id: 'filial-fallback', type: 'filial', razaoSocial: 'Desk On Click Ltda', nomeFantasia: 'Desk On Click', cnpj: '42.333.647/0001-85', createdAt: null, updatedAt: null };
    }
    return undefined;
  }

  // 1. Rule based on XML 0627381-ProcNFE recipient information
  if (isFilialMatch) {
    const filial = companies.find(c => c.type === 'filial');
    if (filial) return filial;
    return { id: 'filial-fallback', type: 'filial', razaoSocial: 'Desk On Click Ltda', nomeFantasia: 'Desk On Click', cnpj: '42.333.647/0001-85', createdAt: null, updatedAt: null };
  }

  // 2. If NFe already has manual empresa_id, return that company
  if (nfe.empresa_id) {
    const found = companies.find(c => c.id === nfe.empresa_id);
    if (found) return found;
  }

  // 3. Try exact CNPJ matching
  if (destCnpj) {
    const found = companies.find(c => c.cnpj?.replace(/\D/g, '') === destCnpj);
    if (found) return found;
  }

  // 4. Try override NFe numbers
  const nNf = String(nfe.nNF || '').trim();
  const nNfNoZeros = nNf.replace(/^0+/, '');
  if (FILIAL_NFS_OVERRIDE.includes(nNf) || FILIAL_NFS_OVERRIDE.includes(nNfNoZeros)) {
    const filial = companies.find(c => c.type === 'filial');
    if (filial) return filial;
  }

  // 5. Try name matching
  // Try matching registered companies' names
  for (const c of companies) {
    const rfName = (c.razaoSocial || '').toUpperCase();
    const nfName = (c.nomeFantasia || '').toUpperCase();
    if ((rfName && destNomeUpper.includes(rfName)) || (nfName && destNomeUpper.includes(nfName))) {
      return c;
    }
  }

  // Generic keyword match
  if (destNomeUpper.includes('CLICK') || destNomeUpper.includes('DESK ON CLICK') || destNomeUpper.includes('FILIAL')) {
    const filial = companies.find(c => c.type === 'filial');
    if (filial) return filial;
  }

  if (destNomeUpper.includes('RODRIGO') || destNomeUpper.includes('PIMENTA') || destNomeUpper.includes('IRMÃOS PIMENTA') || destNomeUpper.includes('ROTA')) {
    const matriz = companies.find(c => c.type === 'matriz');
    if (matriz) return matriz;
  }

  // Default
  return companies.find(c => c.type === 'matriz') || companies[0];
};

export const getDetectedBranch = (nfe: NfeData, companies?: Company[]): string => {
  if (nfe.destinationBranch) return nfe.destinationBranch;

  // Exact recipient-based detection for Desk On Click
  const destCnpj = nfe.dest?.CNPJ?.replace(/\D/g, '') || '';
  const destNomeUpper = (nfe.dest?.xNome || '').toUpperCase();
  const destIe = (nfe.dest as any)?.IE?.replace(/\D/g, '') || '';
  
  if (
    destCnpj === '42333647000185' || 
    destCnpj.includes('42333647000185') ||
    destNomeUpper.includes('DESK ON CLICK') || 
    destNomeUpper.includes('DESK ON CLICK SERVICOS ADMINISTRATIVOS') ||
    destIe === '134826515118'
  ) {
    return 'Desk On Click';
  }

  const comp = getDetectedCompany(nfe, companies);
  return comp ? (comp.nomeFantasia || comp.razaoSocial) : 'Irmãos Pimenta';
};

/**
 * Returns the branch that SHOULD have received the NFe based strictly on rules, 
 * ignoring what is currently saved in destinationBranch.
 * Useful for audit.
 */
export const getIdealBranch = (nfe: NfeData, companies?: Company[]): string => {
  const destCnpj = nfe.dest?.CNPJ?.replace(/\D/g, '') || '';
  const destNomeUpper = (nfe.dest?.xNome || '').toUpperCase();
  const destIe = (nfe.dest as any)?.IE?.replace(/\D/g, '') || '';
  
  if (
    destCnpj === '42333647000185' || 
    destCnpj.includes('42333647000185') ||
    destNomeUpper.includes('DESK ON CLICK') || 
    destNomeUpper.includes('DESK ON CLICK SERVICOS ADMINISTRATIVOS') ||
    destIe === '134826515118'
  ) {
    return 'Desk On Click';
  }

  const comp = getDetectedCompany({ ...nfe, destinationBranch: undefined, empresa_id: undefined }, companies);
  return comp ? (comp.nomeFantasia || comp.razaoSocial) : 'Irmãos Pimenta';
};

/**
 * Checks if the given delivery date string is a true, valid confirmation of a completed delivery.
 * If the string contains instructions, status reports for dispatch, or future-tense delivery projections,
 * it returns false.
 */
export const isTrueDeliveryDate = (dateStr: string | undefined | null): boolean => {
  if (!dateStr) return false;
  const lower = dateStr.toLowerCase().trim();
  
  // Specific keywords indicating dispatch instructions, pending transit, shipping methods, or future projection
  const dispatchKeywords = [
    'despachar', 'despachado', 'enviar', 'enviado', 'coletar', 'coletado', 'postar', 'postado', 
    'agência', 'agencia', 'pacote', 'atraso', 'atrasos', 'hoje antes', 'receberá', 'recebera', 
    'receberia', 'chegará', 'chegara', 'chegaria', 'pendente', 'entregador a caminho', 'a caminho', 
    'em trânsito', 'em transito', 'trânsito', 'transito', 'coleta', 'etiqueta', 'imprimir',
    'chega', 'chegar', 'chegando', 'preparando', 'preparação', 'preparacao', 'caminho',
    'envios', 'mercado envios', 'flex', 'normal', 'expresso', 'standard', 'correios',
    'transportadora', 'combinar', 'vendedor', 'retirar', 'retira'
  ];
  
  if (dispatchKeywords.some(kw => lower.includes(kw))) {
    return false;
  }
  
  // If the string contains no digits (numbers) and does not contain explicit delivery keywords, it is not a true delivery date.
  // This avoids treating strings like "Sim" or "Não" or arbitrary non-date texts as valid delivery dates.
  const hasDigits = /\d/.test(lower);
  const hasDeliveryKeyword = ['entregue', 'entregado', 'concluído', 'concluido', 'chegou'].some(kw => lower.includes(kw));
  
  if (!hasDigits && !hasDeliveryKeyword) {
    return false;
  }
  
  return true;
};

export let globalCompaniesCache: any[] = [];

export const updateGlobalCompaniesCache = (companies: any[]) => {
  if (companies && companies.length > 0) {
    globalCompaniesCache = companies;
  }
};

export const getBranchType = (branch: string | undefined | null, companies?: any[] | null): 'matriz' | 'filial' => {
  const b = String(branch || '').toLowerCase().trim();
  if (b.includes('filial') || b.includes('desk') || b.includes('click')) {
    return 'filial';
  }
  const comps = (companies && companies.length > 0) ? companies : globalCompaniesCache;
  if (comps && comps.length > 0) {
    const found = comps.find(c => c.id === branch || String(c.id).toLowerCase() === b);
    if (found && found.type) {
      return found.type as 'matriz' | 'filial';
    }
  }
  return 'matriz';
};

/**
 * Returns the exact key in the product's stockBreakdown map that corresponds to the given target branch or company.
 * Maps legacy string values to actual company IDs or names dynamically if company IDs are not present.
 */
export const resolveStockKey = (
  product: Product | undefined | null,
  targetBranch: string | undefined | null,
  companies: Company[] | undefined | null
): string => {
  if (!targetBranch) return 'Irmãos Pimenta';

  const comps = (companies && companies.length > 0) ? companies : globalCompaniesCache;
  const type = getBranchType(targetBranch, comps);
  const standardKey = type === 'filial' ? 'Desk On Click' : 'Irmãos Pimenta';

  if (!product || !product.stockBreakdown) {
    if (comps && comps.length > 0) {
      const comp = comps.find(c => c.type === type);
      if (comp) {
        return comp.nomeFantasia || comp.razaoSocial || standardKey;
      }
    }
    return standardKey;
  }

  const breakdown = product.stockBreakdown;

  // 1. Check if there is an exact match (case-insensitive) of targetBranch in existing breakdown keys
  const exactKey = Object.keys(breakdown).find(
    k => k.toLowerCase() === targetBranch.toLowerCase().trim()
  );
  if (exactKey !== undefined) {
    return exactKey;
  }

  // 2. Scan breakdown to find any key that represents the SAME branch type (Matriz vs Filial)
  // This is essential to prevent duplicating stock entries under different name variations!
  for (const key of Object.keys(breakdown)) {
    if (getBranchType(key, comps) === type) {
      return key;
    }
  }

  // 3. Try to use matching company's name if companies list is provided
  if (comps && comps.length > 0) {
    const comp = comps.find(c => c.type === type);
    if (comp) {
      const name = comp.nomeFantasia || comp.razaoSocial;
      if (name) return name;
    }
  }

  return standardKey;
};

/**
 * Returns the stock for a given branch for a product safely, matching any alternate names or key spellings.
 */
export const getProductStockForBranch = (
  product: Product | undefined | null,
  branchName: string | undefined | null,
  companies: Company[] | undefined | null = null
): number => {
  if (!product || !branchName) return 0;
  
  const comps = (companies && companies.length > 0) ? companies : globalCompaniesCache;

  if (!product.stockBreakdown) {
    const type = getBranchType(branchName, comps);
    if (type === 'matriz') {
      return product.quantity || 0;
    }
    return 0;
  }
  
  const key = resolveStockKey(product, branchName, comps);
  return Number(product.stockBreakdown[key]) || 0;
};

