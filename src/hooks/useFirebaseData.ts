import { useState, useEffect } from 'react';
import { 
  collection, 
  onSnapshot, 
  query, 
  orderBy, 
  doc,
  limit 
} from 'firebase/firestore';
import { db, handleFirestoreError, OperationType, registerQuotaListener, triggerQuotaLimitReached, isQuotaLimitReached, isFirebaseQuotaError } from '../lib/firebase';
import { safeLocalStorageSet } from '../utils/helpers';
import { 
  Product, 
  Sale, 
  NfeData, 
  PurchaseOrder, 
  InterBranchTransaction, 
  UserProfile, 
  AppRole, 
  XMLMapping,
  ProductPhoto,
  Customer,
  Supplier,
  Vehicle,
  Expense,
  Company
} from '../types';

// Precise offline mock data representing the demonstration dataset (given entry matching EstoqueFiliais)
const MOCK_PRODUCTS: Product[] = [
  {
    id: "pim_prod_001",
    sku: "PIM-001",
    skuRelated: "",
    description: "PASTILHA DE FREIO DIANTEIRA BOSCH",
    group: "Freio",
    quantity: 140,
    address: "PISO 1 / PRATELEIRA A3",
    cost: 85,
    profitMargin: 64.7,
    sellingPrice: 140,
    isActive: true,
    brand: "Bosch",
    stockBreakdown: { "Irmãos Pimenta": 90, "Desk On Click": 50 },
    createdAt: new Date().toISOString(),
    updatedAt: new Date().toISOString()
  },
  {
    id: "pim_prod_002",
    sku: "PIM-002",
    skuRelated: "",
    description: "DISCO DE FREIO VENTILADO FREMAX",
    group: "Freio",
    quantity: 80,
    address: "PISO 1 / PRATELEIRA A4",
    cost: 120,
    profitMargin: 75,
    sellingPrice: 210,
    isActive: true,
    brand: "Fremax",
    stockBreakdown: { "Irmãos Pimenta": 50, "Desk On Click": 30 },
    createdAt: new Date().toISOString(),
    updatedAt: new Date().toISOString()
  },
  {
    id: "pim_prod_003",
    sku: "PIM-003",
    skuRelated: "",
    description: "FILTRO DE OLEO TECFIL",
    group: "Filtros",
    quantity: 320,
    address: "PISO 1 / PRATELEIRA B1",
    cost: 18,
    profitMargin: 94.4,
    sellingPrice: 35,
    isActive: true,
    brand: "Tecfil",
    stockBreakdown: { "Irmãos Pimenta": 200, "Desk On Click": 120 },
    createdAt: new Date().toISOString(),
    updatedAt: new Date().toISOString()
  },
  {
    id: "pim_prod_004",
    sku: "PIM-004",
    skuRelated: "",
    description: "AMORTECEDOR TRASEIRO COFAP",
    group: "Suspensão",
    quantity: 45,
    address: "PISO 1 / PRATELEIRA C2",
    cost: 190,
    profitMargin: 63.2,
    sellingPrice: 310,
    isActive: true,
    brand: "Cofap",
    stockBreakdown: { "Irmãos Pimenta": 25, "Desk On Click": 20 },
    createdAt: new Date().toISOString(),
    updatedAt: new Date().toISOString()
  },
  {
    id: "pim_prod_005",
    sku: "PIM-005",
    skuRelated: "",
    description: "OLEO LUBRIFICANTE MOBIL 5W30 SINTETICO",
    group: "Lubrificantes",
    quantity: 180,
    address: "PISO 1 / PRATELEIRA B5",
    cost: 28,
    profitMargin: 78.2,
    sellingPrice: 49.9,
    isActive: true,
    brand: "Mobil",
    stockBreakdown: { "Irmãos Pimenta": 100, "Desk On Click": 80 },
    createdAt: new Date().toISOString(),
    updatedAt: new Date().toISOString()
  }
];

const MOCK_NFES: NfeData[] = [
  {
    id: "pim_nfe_45902",
    name: "NFE_45902_AUTO_PECAS_BOSCH.xml",
    date: new Date().toISOString(),
    status: "Efetivada",
    nNF: "45902",
    natOp: "VENDA DE MERCADORIA",
    emit: {
      xNome: "AUTO PECAS BOSCH DISTRIB",
      CNPJ: "12345678000199",
      IE: "110220330"
    },
    dest: {
      xNome: "Irmãos Pimenta Ltda",
      CNPJ: "39.985.001/0001-78"
    },
    vBC: "20400.00",
    vIPI: "1020.00",
    vNF: "21420.00",
    destinationBranch: "Irmãos Pimenta",
    items: [
      {
        cProd: "BOSCH-850",
        xProd: "PASTILHA DE FREIO DIANTEIRA BOSCH",
        NCM: "87083019",
        CFOP: "5405",
        uCom: "UN",
        qCom: "40.0000",
        vUnCom: "85.0000",
        vProd: "3400.00",
        cEAN: "7891002003004",
        CEST: "0100200",
        skuInterno: "PIM-001",
        linkedProductId: "pim_prod_001"
      },
      {
        cProd: "FREM-920",
        xProd: "DISCO DE FREIO VENTILADO FREMAX",
        NCM: "87083021",
        CFOP: "5405",
        uCom: "UN",
        qCom: "20.0000",
        vUnCom: "120.0000",
        vProd: "2400.00",
        cEAN: "7892003004005",
        CEST: "0100300",
        skuInterno: "PIM-002",
        linkedProductId: "pim_prod_002"
      }
    ],
    createdAt: new Date().toISOString()
  },
  {
    id: "pim_nfe_45903",
    name: "NFE_45903_MOTO_PARTS.xml",
    date: new Date().toISOString(),
    status: "Efetivada",
    nNF: "45903",
    natOp: "VENDA INTERESTADUAL DE AUTOPEÇAS",
    emit: {
      xNome: "MOTO PARTS NACIONAL DISTRIB",
      CNPJ: "98765432000188",
      IE: "998877665"
    },
    dest: {
      xNome: "Desk On Click",
      CNPJ: "42.333.647/0001-85"
    },
    vBC: "15000.00",
    vIPI: "750.00",
    vNF: "15750.00",
    destinationBranch: "Desk On Click",
    items: [
      {
        cProd: "MOBIL-30",
        xProd: "OLEO LUBRIFICANTE MOBIL 5W30 SINTETICO",
        NCM: "27101932",
        CFOP: "6102",
        uCom: "UN",
        qCom: "50.0000",
        vUnCom: "28.0000",
        vProd: "1400.00",
        cEAN: "7893004005006",
        CEST: "0100400",
        skuInterno: "PIM-005",
        linkedProductId: "pim_prod_005"
      }
    ],
    createdAt: new Date().toISOString()
  }
];

const MOCK_COMPANIES: Company[] = [
  { id: 'matriz-fallback', type: 'matriz', razaoSocial: 'Irmãos Pimenta Ltda', nomeFantasia: 'Irmãos Pimenta', cnpj: '39.985.001/0001-78', createdAt: null, updatedAt: null },
  { id: 'filial-fallback', type: 'filial', razaoSocial: 'Desk On Click Ltda', nomeFantasia: 'Desk On Click', cnpj: '42.333.647/0001-85', createdAt: null, updatedAt: null }
];

const MOCK_BRANCHES = [
  { id: 'matriz', name: 'Irmãos Pimenta' },
  { id: 'filial', name: 'Desk On Click' }
];

const MOCK_SALES: Sale[] = [
  {
    id: "sale_001",
    saleNumber: 1001,
    date: new Date().toISOString(),
    customer: "AUTO MECANICA SILVA",
    seller: "Rodrigo Administrador",
    branch: "Irmãos Pimenta",
    paymentMethod: "A Vista",
    costCenter: "DIVERSOS",
    dueDate: new Date().toISOString(),
    status: "Vendido",
    items: [
      {
        productId: "pim_prod_001",
        sku: "PIM-001",
        description: "PASTILHA DE FREIO DIANTEIRA BOSCH",
        quantity: 2,
        unitPrice: 140,
        totalPrice: 280
      }
    ],
    subtotal: 280,
    discount: 0,
    total: 280,
    createdAt: new Date().toISOString(),
    updatedAt: new Date().toISOString()
  }
];

const MOCK_PURCHASE_ORDERS: PurchaseOrder[] = [
  {
    id: "po_001",
    orderNumber: "OC-101",
    date: new Date().toISOString(),
    supplier: "AUTO PECAS BOSCH DISTRIB",
    branch: "Irmãos Pimenta",
    status: "Concluído",
    items: [
      {
        productId: "pim_prod_004",
        sku: "PIM-004",
        description: "AMORTECEDOR TRASEIRO COFAP",
        quantity: 10,
        unitPrice: 190,
        totalPrice: 1900
      }
    ],
    total: 1900,
    createdAt: new Date().toISOString(),
    updatedAt: new Date().toISOString()
  }
];

const MOCK_USER_PROFILES: UserProfile[] = [
  {
    id: "user_001",
    displayName: "RODRIGO PIMENTA",
    email: "rodrigosi.pimenta@gmail.com",
    role: "Administrador",
    roleId: "Administrador",
    active: true,
    password: "123",
    createdAt: new Date().toISOString()
  },
  {
    id: "user_002",
    displayName: "JOÃO DA SILVA",
    email: "vendas@deskonclick.com.br",
    role: "Vendedor",
    roleId: "vendedor",
    active: true,
    password: "123",
    createdAt: new Date().toISOString()
  },
  {
    id: "user_003",
    displayName: "MARIA SOUZA",
    email: "gerente@deskonclick.com.br",
    role: "Gerente",
    roleId: "Gerente",
    active: true,
    password: "123",
    createdAt: new Date().toISOString()
  },
  {
    id: "user_004",
    displayName: "CARLOS ALVES",
    email: "expedicao@deskonclick.com.br",
    role: "Estoquista",
    roleId: "estoquista",
    active: true,
    password: "123",
    createdAt: new Date().toISOString()
  },
  {
    id: "user_005",
    displayName: "GEOVANA",
    email: "geovana@deskonclick.com.br",
    role: "Vendedor",
    roleId: "vendedor",
    active: true,
    password: "123",
    createdAt: new Date().toISOString()
  }
];

const MOCK_ROLES: AppRole[] = [
  {
    id: "vendedor",
    name: "Vendedor",
    description: "Acesso a vendas e catálogo de produtos",
    permissions: {
      dashboard: true,
      estoque: true,
      vendas: true,
      nfe: false,
      fotos: false,
      importar: false,
      anuncios: false,
      marketplace: false,
      tabelas: false,
      financeiro: false,
      config: false,
      usuarios: false,
      clientes: true,
      fornecedores: false,
      veiculos: false,
      empresas: false,
      nfe_emissao: false,
      financeiro_despesas: false
    },
    createdAt: new Date().toISOString(),
    updatedAt: new Date().toISOString()
  },
  {
    id: "estoquista",
    name: "Estoquista",
    description: "Controle de estoque e movimentações",
    permissions: {
      dashboard: true,
      estoque: true,
      vendas: false,
      nfe: true,
      fotos: true,
      importar: true,
      anuncios: false,
      marketplace: false,
      tabelas: false,
      financeiro: false,
      config: false,
      usuarios: false,
      clientes: false,
      fornecedores: true,
      veiculos: true,
      empresas: false,
      nfe_emissao: false,
      financeiro_despesas: false
    },
    createdAt: new Date().toISOString(),
    updatedAt: new Date().toISOString()
  }
];

export const useFirebaseData = (user: any) => {
  const [products, setProducts] = useState<Product[]>([]);

  const syncOfflineProducts = async (remoteProducts: Product[]) => {
    if (isQuotaLimitReached) return;
    const cachedStr = localStorage.getItem('cached_pim_products');
    if (!cachedStr) return;
    try {
      const cachedProducts: Product[] = JSON.parse(cachedStr);
      const offlineProducts = cachedProducts.filter(p => {
        const idStr = String(p.id || '');
        const isTempId = idStr.startsWith('pim_temp_') || idStr.startsWith('temp_') || idStr.startsWith('prod_local_') || idStr.startsWith('0.');
        const notInRemoteBySku = !remoteProducts.some(rp => rp.sku && p.sku && rp.sku.toUpperCase().trim() === p.sku.toUpperCase().trim());
        const notInRemoteById = !remoteProducts.some(rp => rp.id === p.id);
        return isTempId && notInRemoteBySku && notInRemoteById;
      });

      if (offlineProducts.length > 0) {
        console.log(`[Sync] Sincronizando ${offlineProducts.length} produtos offline com o Firestore...`);
        const { addDoc, collection } = await import('firebase/firestore');
        for (const prod of offlineProducts) {
          try {
            const { id, ...cleanProd } = prod;
            const docRef = await addDoc(collection(db, 'products'), {
              ...cleanProd,
              sku: (cleanProd.sku || '').toUpperCase().trim(),
              createdAt: new Date().toISOString(),
              updatedAt: new Date().toISOString()
            });
            console.log(`[Sync] Sincronizado produto ${prod.sku} como documento ID: ${docRef.id}`);
          } catch (err) {
            console.warn(`[Sync] Falha ao sincronizar produto ${prod.sku}:`, err);
          }
        }
      }
    } catch (err) {
      console.error("[Sync] Erro na sincronização automática de produtos:", err);
    }
  };

  const syncOfflineNfes = async (remoteNfes: NfeData[]) => {
    if (isQuotaLimitReached) return;
    const cachedStr = localStorage.getItem('cached_pim_nfes');
    if (!cachedStr) return;
    try {
      const cachedNfes: NfeData[] = JSON.parse(cachedStr);
      const offlineNfes = cachedNfes.filter(n => {
        const idStr = String(n.id || '');
        const isLocalId = idStr.startsWith('pim_temp_') || idStr.startsWith('local_') || idStr.startsWith('0.');
        const notInRemote = !remoteNfes.some(rn => rn.nNF === n.nNF && (rn.emit?.CNPJ || '').replace(/\D/g, '') === (n.emit?.CNPJ || '').replace(/\D/g, ''));
        return isLocalId && notInRemote;
      });

      if (offlineNfes.length > 0) {
        console.log(`[Sync] Sincronizando ${offlineNfes.length} NF-es offline com o Firestore...`);
        const { addDoc, collection } = await import('firebase/firestore');
        for (const nfe of offlineNfes) {
          try {
            const { id, ...cleanNfe } = nfe;
            const docRef = await addDoc(collection(db, 'importedNotes'), {
              ...cleanNfe,
              createdAt: new Date().toISOString(),
              updatedAt: new Date().toISOString()
            });
            console.log(`[Sync] Sincronizada NF-e n° ${nfe.nNF} como documento ID: ${docRef.id}`);
          } catch (err) {
            console.warn(`[Sync] Falha ao sincronizar NF-e ${nfe.nNF}:`, err);
          }
        }
      }
    } catch (err) {
      console.error("[Sync] Erro na sincronização automática de NF-es:", err);
    }
  };
  const [sales, setSalesState] = useState<Sale[]>([]);
  const setSales = (newSales: Sale[] | ((prev: Sale[]) => Sale[])) => {
    if (typeof newSales === 'function') {
      setSalesState(prev => newSales(prev));
    } else {
      setSalesState(newSales);
    }
  };
  const [uploadedNfes, setUploadedNfes] = useState<NfeData[]>([]);
  const [purchaseOrders, setPurchaseOrders] = useState<PurchaseOrder[]>([]);
  const [interBranchTransactions, setInterBranchTransactions] = useState<InterBranchTransaction[]>([]);
  const [userProfiles, setUserProfiles] = useState<UserProfile[]>([]);
  const [roles, setRoles] = useState<AppRole[]>([]);
  const [xmlMappings, setXmlMappings] = useState<XMLMapping[]>([]);
  const [productPhotos, setProductPhotos] = useState<ProductPhoto[]>([]);
  const [branches, setBranches] = useState<{id: string, name: string}[]>([]);
  const [customers, setCustomers] = useState<Customer[]>([]);
  const [suppliers, setSuppliers] = useState<Supplier[]>([]);
  const [vehicles, setVehicles] = useState<Vehicle[]>([]);
  const [expenses, setExpenses] = useState<Expense[]>([]);
  const [companies, setCompanies] = useState<Company[]>([]);
  const [quotaError, setQuotaError] = useState<string | null>(null);
  const [loading, setLoading] = useState(true);

  const isSimulationOlderThan24h = (item: any): boolean => {
    if (!item) return false;
    const isSimulated = 
      (item.id && (
        String(item.id).startsWith('prod_local_') || 
        String(item.id).startsWith('pim_temp_') || 
        String(item.id).startsWith('temp_') ||
        String(item.id).startsWith('po_local_') ||
        String(item.id).startsWith('local-')
      )) || 
      (item.orderNumber && String(item.orderNumber).includes('SIM')) ||
      item.isSimulation === true ||
      item.simulation === true;

    if (!isSimulated) return false;

    const oneDayAgo = Date.now() - 24 * 60 * 60 * 1000;

    // Try to parse timestamp from ID
    if (item.id) {
      const idStr = String(item.id);
      const tsMatch = idStr.match(/\d{10,13}/);
      if (tsMatch) {
        const ts = parseInt(tsMatch[0], 10);
        const ms = ts < 9999999999 ? ts * 1000 : ts;
        if (ms < oneDayAgo) return true;
      }
    }

    // Try to parse from createdAt
    if (item.createdAt) {
      const ts = Date.parse(item.createdAt);
      if (!isNaN(ts) && ts < oneDayAgo) return true;
    }

    // Try to parse from updatedAt
    if (item.updatedAt) {
      const ts = Date.parse(item.updatedAt);
      if (!isNaN(ts) && ts < oneDayAgo) return true;
    }

    return false;
  };

  const filterOutOldSimulations = <T>(list: T[]): T[] => {
    if (!list) return [];
    return list.filter(item => !isSimulationOlderThan24h(item));
  };

  const applyProductsCorrection = (list: Product[]): Product[] => {
    return filterOutOldSimulations(list);
  };

  const applyPurchaseOrdersCorrection = (list: PurchaseOrder[]): PurchaseOrder[] => {
    return filterOutOldSimulations(list);
  };

  // Purge any simulated or temporary offline data that is older than 24 hours on app startup
  useEffect(() => {
    if (!user) return;
    
    const purgeOldSimulationsFromLocalStorage = () => {
      const keys = ['cached_pim_products', 'backup_manual_products', 'cached_pim_purchase_orders', 'backup_manual_purchase_orders'];
      keys.forEach(key => {
        const val = localStorage.getItem(key);
        if (val) {
          try {
            const arr = JSON.parse(val);
            if (Array.isArray(arr)) {
              const filtered = arr.filter(item => !isSimulationOlderThan24h(item));
              if (filtered.length !== arr.length) {
                localStorage.setItem(key, JSON.stringify(filtered));
                console.log(`[Simulation Purge] Purged ${arr.length - filtered.length} old simulation items from ${key}`);
              }
            }
          } catch (e) {
            console.warn("Failed to parse local storage key for purge:", key, e);
          }
        }
      });
    };

    purgeOldSimulationsFromLocalStorage();
  }, [user]);

  // Synchronize offline products and NFes once on app startup (after a short delay to ensure initial load completed)
  useEffect(() => {
    if (!user || loading || isQuotaLimitReached) return;

    const timer = setTimeout(() => {
      console.log("[Sync] Executando sincronização inicial única de dados offline...");
      syncOfflineProducts(products);
      syncOfflineNfes(uploadedNfes);
    }, 12000); // Wait 12 seconds to make sure everything is stable

    return () => clearTimeout(timer);
  }, [user, loading]);

  useEffect(() => {
    // If user is absent or specifically in demo-user, we load mockup data quickly and bypass blocks
    if (!user) {
       setLoading(false);
       return;
    }
    
    const loadOfflineFallbackData = () => {
      const cachedProducts = localStorage.getItem('cached_pim_products');
      let productsList: Product[] = cachedProducts ? JSON.parse(cachedProducts) : MOCK_PRODUCTS;
      const backupProdsStr = localStorage.getItem('backup_manual_products');
      if (backupProdsStr) {
        try {
          const backups: Product[] = JSON.parse(backupProdsStr);
          const nonDupes = backups.filter(b => !productsList.some(p => p.id === b.id || (p.sku && p.sku === b.sku)));
          productsList = [...productsList, ...nonDupes];
        } catch (e) {
          console.error("Error merging backup products offline:", e);
        }
      }
      setProducts(applyProductsCorrection(productsList));

      const cachedSales = localStorage.getItem('cached_pim_sales');
      setSales(cachedSales ? JSON.parse(cachedSales) : MOCK_SALES);

      const cachedNfes = localStorage.getItem('cached_pim_nfes');
      setUploadedNfes(cachedNfes ? JSON.parse(cachedNfes) : MOCK_NFES);

      const cachedPOs = localStorage.getItem('cached_pim_purchase_orders');
      let poList: PurchaseOrder[] = cachedPOs ? JSON.parse(cachedPOs) : MOCK_PURCHASE_ORDERS;
      const backupPOsStr = localStorage.getItem('backup_manual_purchase_orders');
      if (backupPOsStr) {
        try {
          const backups: PurchaseOrder[] = JSON.parse(backupPOsStr);
          const nonDupes = backups.filter(b => !poList.some(po => po.id === b.id || po.orderNumber === b.orderNumber));
          poList = [...nonDupes, ...poList];
        } catch (e) {
          console.error("Error merging backup POs offline:", e);
        }
      }
      setPurchaseOrders(applyPurchaseOrdersCorrection(poList));

      const cachedIbt = localStorage.getItem('cached_pim_ibt');
      setInterBranchTransactions(cachedIbt ? JSON.parse(cachedIbt) : []);

      const cachedProfiles = localStorage.getItem('cached_pim_profiles');
      setUserProfiles(cachedProfiles ? JSON.parse(cachedProfiles) : MOCK_USER_PROFILES);

      const cachedRoles = localStorage.getItem('cached_pim_roles');
      setRoles(cachedRoles ? JSON.parse(cachedRoles) : MOCK_ROLES);
      setXmlMappings([]);
      setProductPhotos([]);

      const cachedBranches = localStorage.getItem('cached_pim_branches');
      setBranches(cachedBranches ? JSON.parse(cachedBranches) : MOCK_BRANCHES);

      setCustomers([]);
      setSuppliers([]);
      setVehicles([]);
      const cachedExpenses = localStorage.getItem('cached_pim_expenses');
      setExpenses(cachedExpenses ? JSON.parse(cachedExpenses) : []);

      const cachedCompanies = localStorage.getItem('cached_pim_companies');
      setCompanies(cachedCompanies ? JSON.parse(cachedCompanies) : MOCK_COMPANIES);

      setLoading(false);
    };

    registerQuotaListener((reached) => {
      setQuotaError(null);
    });

    if (false) {
      loadOfflineFallbackData();
      return;
    }
    
    setLoading(true);
    let activeListeners = 0;
    const totalListeners = 15;

    const decrementLoading = () => {
      activeListeners++;
      if (activeListeners >= totalListeners) {
        setLoading(false);
      }
    };

    const handleLocalError = (e: any, colName: string) => {
      const errMsg = e instanceof Error ? e.message : String(e);
      if (isFirebaseQuotaError(e)) {
        console.warn(`Firestore quota limit exceeded on collection load details: ${colName}`, e);
        triggerQuotaLimitReached();
        loadOfflineFallbackData();
        decrementLoading();
      } else {
        try {
          // Swallow any secondary crash that might occur from unhandled throws in async list contexts
          console.warn(`Non-quota Firestore error handled on ${colName}:`, errMsg);
          decrementLoading();
        } catch (err) {
          decrementLoading();
        }
      }
    };

    // 1. Products with normalization & cache-bindings
    const unsubProducts = onSnapshot(collection(db, 'products'), (snap) => {
      if (snap.empty) {
        const cached = localStorage.getItem('cached_pim_products');
        setProducts(applyProductsCorrection(cached ? JSON.parse(cached) : MOCK_PRODUCTS));
      } else {
        const docs = snap.docs.map(doc => {
          const data = doc.data();
          const baseBreakdown = data.stockBreakdown || {};
          const fallbackQty = data.quantity !== undefined ? Number(data.quantity) : (data.stock !== undefined ? Number(data.stock) : (data.estoque !== undefined ? Number(data.estoque) : 0));
          const finalBreakdown = {
            ...baseBreakdown,
            'Irmãos Pimenta': baseBreakdown['Irmãos Pimenta'] !== undefined ? Number(baseBreakdown['Irmãos Pimenta']) || 0 : fallbackQty || 0,
            'Desk On Click': baseBreakdown['Desk On Click'] !== undefined ? Number(baseBreakdown['Desk On Click']) || 0 : 0
          };
          
          let computedQty = 0;
          Object.entries(finalBreakdown).forEach(([k, val]) => {
            computedQty += Number(val) || 0;
          });
          const qty = computedQty > 0 ? computedQty : fallbackQty;
          
          return {
            id: doc.id,
            ...data,
            sku: data.sku || '',
            skuRelated: data.skuRelated || '',
            description: data.description || '',
            group: data.group || 'Outros',
            address: data.address || '',
            cost: data.cost || 0,
            profitMargin: data.profitMargin || 0,
            sellingPrice: data.sellingPrice || 0,
            isActive: data.isActive !== undefined ? data.isActive : true,
            imageUrl: data.imageUrl || '',
            unit: data.unit || 'UN',
            stockBreakdown: finalBreakdown,
            quantity: qty
          } as unknown as Product;
        });

        // Merge with local simulated products to prevent them from being wiped out
        const cachedStr = localStorage.getItem('cached_pim_products');
        const backupStr = localStorage.getItem('backup_manual_products');
        let finalDocs = [...docs];
        let localProds: Product[] = [];
        if (cachedStr) {
          try {
            const cachedDocs: Product[] = JSON.parse(cachedStr);
            const localOnly = cachedDocs.filter(p => p.id && (String(p.id).startsWith('prod_local_') || String(p.id).startsWith('pim_temp_') || String(p.id).startsWith('temp_')));
            localProds = [...localProds, ...localOnly];
          } catch (err) {
            console.error("Error reading cached products:", err);
          }
        }
        if (backupStr) {
          try {
            const backupDocs: Product[] = JSON.parse(backupStr);
            localProds = [...localProds, ...backupDocs];
          } catch (err) {
            console.error("Error reading backup products:", err);
          }
        }
        
        // Deduplicate
        const uniqueLocalProds = localProds.filter(b => !docs.some(d => d.id === b.id || (d.sku && b.sku && d.sku.toUpperCase().trim() === b.sku.toUpperCase().trim())));
        const seenIds = new Set<string>();
        const deDupedArr: Product[] = [];
        for (const item of uniqueLocalProds) {
          if (item && item.id && !seenIds.has(item.id)) {
            seenIds.add(item.id);
            deDupedArr.push(item);
          }
        }
        finalDocs = [...finalDocs, ...deDupedArr];

        const correctedDocs = applyProductsCorrection(finalDocs);
        setProducts(correctedDocs);
        safeLocalStorageSet('cached_pim_products', JSON.stringify(correctedDocs));
      }
      decrementLoading();
    }, (e) => {
      const cached = localStorage.getItem('cached_pim_products');
      setProducts(applyProductsCorrection(cached ? JSON.parse(cached) : MOCK_PRODUCTS));
      handleLocalError(e, 'products');
    });

    // 2. Sales Normalization & caching
    const unsubSales = onSnapshot(query(collection(db, 'sales'), orderBy('createdAt', 'desc')), (snap) => {
      if (snap.empty) {
        const cached = localStorage.getItem('cached_pim_sales');
        const parsed = (cached ? JSON.parse(cached) : MOCK_SALES) as Sale[];
        const normalized = parsed.map(s => {
          const statusStr = String(s.status || '');
          let normalizedStatus = s.status;
          if (statusStr === 'Cancelada' || statusStr.toLowerCase() === 'cancelada') {
            normalizedStatus = 'Cancelado';
          } else if (statusStr === 'Concluido' || statusStr === 'Concluído') {
            normalizedStatus = 'Concluída';
          }
          return { ...s, status: normalizedStatus };
        });
        setSales(normalized);
      } else {
        const docs = snap.docs.map(d => {
          const data = d.data() as Sale;
          const statusStr = String(data.status || '');
          let normalizedStatus = data.status;
          if (statusStr === 'Cancelada' || statusStr.toLowerCase() === 'cancelada') {
            normalizedStatus = 'Cancelado';
          } else if (statusStr === 'Concluido' || statusStr === 'Concluído') {
            normalizedStatus = 'Concluída';
          }
          return { id: d.id, ...data, status: normalizedStatus } as Sale;
        });
        setSales(docs);
        safeLocalStorageSet('cached_pim_sales', JSON.stringify(docs));
      }
      decrementLoading();
    }, (e) => {
      const cached = localStorage.getItem('cached_pim_sales');
      const parsed = (cached ? JSON.parse(cached) : MOCK_SALES) as Sale[];
      const normalized = parsed.map(s => {
        const statusStr = String(s.status || '');
        let normalizedStatus = s.status;
        if (statusStr === 'Cancelada' || statusStr.toLowerCase() === 'cancelada') {
          normalizedStatus = 'Cancelado';
        } else if (statusStr === 'Concluido' || statusStr === 'Concluído') {
          normalizedStatus = 'Concluída';
        }
        return { ...s, status: normalizedStatus };
      });
      setSales(normalized);
      handleLocalError(e, 'sales');
    });

    // 3. UploadedNfes (importedNotes) - limit to 200 elements, fallback to MOCK
    const unsubNfes = onSnapshot(query(collection(db, 'importedNotes'), orderBy('createdAt', 'desc'), limit(200)), (snap) => {
      if (snap.empty) {
        const cached = localStorage.getItem('cached_pim_nfes');
        setUploadedNfes(cached ? JSON.parse(cached) : MOCK_NFES);
      } else {
        const docs = snap.docs.map(d => ({ id: d.id, ...d.data() } as NfeData));
        setUploadedNfes(docs);
        safeLocalStorageSet('cached_pim_nfes', JSON.stringify(docs));
      }
      decrementLoading();
    }, (e) => {
      const cached = localStorage.getItem('cached_pim_nfes');
      setUploadedNfes(cached ? JSON.parse(cached) : MOCK_NFES);
      handleLocalError(e, 'importedNotes');
    });

    // 4. Purchase Orders
    const unsubPOs = onSnapshot(query(collection(db, 'purchase_orders'), orderBy('createdAt', 'desc'), limit(150)), (snap) => {
      if (snap.empty) {
        const cached = localStorage.getItem('cached_pim_purchase_orders');
        setPurchaseOrders(applyPurchaseOrdersCorrection(cached ? JSON.parse(cached) : MOCK_PURCHASE_ORDERS));
      } else {
        const docs = snap.docs.map(d => ({ id: d.id, ...d.data() } as PurchaseOrder));

        // Merge with local simulated purchase orders to prevent them from being wiped out
        const cachedStr = localStorage.getItem('cached_pim_purchase_orders');
        const backupStr = localStorage.getItem('backup_manual_purchase_orders');
        let finalDocs = [...docs];
        let localPOs: PurchaseOrder[] = [];
        
        if (cachedStr) {
          try {
            const cachedDocs: PurchaseOrder[] = JSON.parse(cachedStr);
            const localOnly = cachedDocs.filter(po => po.id && (String(po.id).startsWith('po_local_') || String(po.id).startsWith('local-') || String(po.orderNumber).includes('SIM')));
            localPOs = [...localPOs, ...localOnly];
          } catch (e) {
            console.error(e);
          }
        }
        if (backupStr) {
          try {
            const backupDocs: PurchaseOrder[] = JSON.parse(backupStr);
            localPOs = [...localPOs, ...backupDocs];
          } catch (e) {
            console.error(e);
          }
        }
        
        // Deduplicate by ID and Order Number
        const uniqueLocalPOs = localPOs.filter(l => !docs.some(d => d.id === l.id || d.orderNumber === l.orderNumber));
        const seenIds = new Set<string>();
        const deDupedArr: PurchaseOrder[] = [];
        for (const item of uniqueLocalPOs) {
          if (item && item.id && !seenIds.has(item.id)) {
            seenIds.add(item.id);
            deDupedArr.push(item);
          }
        }
        
        finalDocs = [...deDupedArr, ...finalDocs];

        const correctedPOs = applyPurchaseOrdersCorrection(finalDocs);
        setPurchaseOrders(correctedPOs);
        safeLocalStorageSet('cached_pim_purchase_orders', JSON.stringify(correctedPOs));
      }
      decrementLoading();
    }, (e) => {
      const cached = localStorage.getItem('cached_pim_purchase_orders');
      setPurchaseOrders(applyPurchaseOrdersCorrection(cached ? JSON.parse(cached) : MOCK_PURCHASE_ORDERS));
      handleLocalError(e, 'purchase_orders');
    });

    // 5. Inter-branch Transactions
    const unsubIBT = onSnapshot(query(collection(db, 'interBranchTransactions'), orderBy('createdAt', 'desc'), limit(200)), (snap) => {
      if (snap.empty) {
        const cached = localStorage.getItem('cached_pim_ibt');
        setInterBranchTransactions(cached ? JSON.parse(cached) : []);
      } else {
        const docs = snap.docs.map(d => ({ id: d.id, ...d.data() } as InterBranchTransaction));
        setInterBranchTransactions(docs);
        safeLocalStorageSet('cached_pim_ibt', JSON.stringify(docs));
      }
      decrementLoading();
    }, (e) => {
      const cached = localStorage.getItem('cached_pim_ibt');
      setInterBranchTransactions(cached ? JSON.parse(cached) : []);
      handleLocalError(e, 'interBranchTransactions');
    });

    // 6. User Profiles
    const unsubProfiles = onSnapshot(query(collection(db, 'userProfiles')), (snap) => {
      if (snap.empty) {
        const cached = localStorage.getItem('cached_pim_profiles');
        setUserProfiles(cached ? JSON.parse(cached) : MOCK_USER_PROFILES);
      } else {
        const docs = snap.docs.map(d => ({ id: d.id, ...d.data() } as UserProfile));
        setUserProfiles(docs);
        safeLocalStorageSet('cached_pim_profiles', JSON.stringify(docs));
      }
      decrementLoading();
    }, (e) => {
      const cached = localStorage.getItem('cached_pim_profiles');
      setUserProfiles(cached ? JSON.parse(cached) : MOCK_USER_PROFILES);
      handleLocalError(e, 'userProfiles');
    });

    // 7. Roles
    const unsubRoles = onSnapshot(query(collection(db, 'roles')), (snap) => {
      if (snap.empty) {
        const cached = localStorage.getItem('cached_pim_roles');
        setRoles(cached ? JSON.parse(cached) : MOCK_ROLES);
      } else {
        const docs = snap.docs.map(d => ({ id: d.id, ...d.data() } as AppRole));
        setRoles(docs);
        safeLocalStorageSet('cached_pim_roles', JSON.stringify(docs));
      }
      decrementLoading();
    }, (e) => {
      const cached = localStorage.getItem('cached_pim_roles');
      setRoles(cached ? JSON.parse(cached) : MOCK_ROLES);
      handleLocalError(e, 'roles');
    });

    // 8. XML Mappings
    const unsubMappings = onSnapshot(query(collection(db, 'xmlMappings')), (snap) => {
      if (snap.empty) {
        setXmlMappings([]);
      } else {
        setXmlMappings(snap.docs.map(d => ({ id: d.id, ...d.data() } as XMLMapping)));
      }
      decrementLoading();
    }, (e) => {
      setXmlMappings([]);
      handleLocalError(e, 'xmlMappings');
    });

    // 9. Product Photos
    const unsubPhotos = onSnapshot(query(collection(db, 'productPhotos'), orderBy('uploadedAt', 'desc'), limit(1000)), (snap) => {
      if (snap.empty) {
        setProductPhotos([]);
      } else {
        setProductPhotos(snap.docs.map(d => ({ id: d.id, ...d.data() } as ProductPhoto)));
      }
      decrementLoading();
    }, (e) => {
      setProductPhotos([]);
      handleLocalError(e, 'productPhotos');
    });

    // 10. Branches config
    const unsubBranches = onSnapshot(doc(db, 'configs', 'branches'), (snap) => {
      if (snap.exists()) {
        const list = snap.data().list || [];
        if (list.length === 0) {
          setBranches(MOCK_BRANCHES);
        } else {
          setBranches(list);
          safeLocalStorageSet('cached_pim_branches', JSON.stringify(list));
        }
      } else {
        const cached = localStorage.getItem('cached_pim_branches');
        setBranches(cached ? JSON.parse(cached) : MOCK_BRANCHES);
      }
      decrementLoading();
    }, (e) => {
      const cached = localStorage.getItem('cached_pim_branches');
      setBranches(cached ? JSON.parse(cached) : MOCK_BRANCHES);
      handleLocalError(e, 'configs/branches');
    });

    // 11. Customers
    const unsubCustomers = onSnapshot(query(collection(db, 'customers'), orderBy('name', 'asc'), limit(400)), (snap) => {
      if (snap.empty) {
        setCustomers([]);
      } else {
        setCustomers(snap.docs.map(d => ({ id: d.id, ...d.data() } as Customer)));
      }
      decrementLoading();
    }, (e) => {
      setCustomers([]);
      handleLocalError(e, 'customers');
    });

    // 12. Suppliers
    const unsubSuppliers = onSnapshot(query(collection(db, 'suppliers'), orderBy('name', 'asc'), limit(300)), (snap) => {
      if (snap.empty) {
        setSuppliers([]);
      } else {
        setSuppliers(snap.docs.map(d => ({ id: d.id, ...d.data() } as Supplier)));
      }
      decrementLoading();
    }, (e) => {
      setSuppliers([]);
      handleLocalError(e, 'suppliers');
    });

    // 13. Vehicles
    const unsubVehicles = onSnapshot(query(collection(db, 'vehicles'), orderBy('manufacturer', 'asc')), (snap) => {
      if (snap.empty) {
        setVehicles([]);
      } else {
        setVehicles(snap.docs.map(d => ({ id: d.id, ...d.data() } as Vehicle)));
      }
      decrementLoading();
    }, (e) => {
      setVehicles([]);
      handleLocalError(e, 'vehicles');
    });

    // 14. Expenses
    const unsubExpenses = onSnapshot(query(collection(db, 'expenses'), orderBy('date', 'desc'), limit(300)), (snap) => {
      if (snap.empty) {
        const cached = localStorage.getItem('cached_pim_expenses');
        setExpenses(cached ? JSON.parse(cached) : []);
      } else {
        const docs = snap.docs.map(d => ({ id: d.id, ...d.data() } as Expense));
        setExpenses(docs);
        safeLocalStorageSet('cached_pim_expenses', JSON.stringify(docs));
      }
      decrementLoading();
    }, (e) => {
      const cached = localStorage.getItem('cached_pim_expenses');
      setExpenses(cached ? JSON.parse(cached) : []);
      handleLocalError(e, 'expenses');
    });

    // 15. Companies
    const unsubCompanies = onSnapshot(query(collection(db, 'companies'), orderBy('razaoSocial', 'asc')), (snap) => {
      if (snap.empty) {
        const cached = localStorage.getItem('cached_pim_companies');
        setCompanies(cached ? JSON.parse(cached) : MOCK_COMPANIES);
      } else {
        const docs = snap.docs.map(d => ({ id: d.id, ...d.data() } as Company));
        setCompanies(docs);
        safeLocalStorageSet('cached_pim_companies', JSON.stringify(docs));
      }
      decrementLoading();
    }, (e) => {
      const cached = localStorage.getItem('cached_pim_companies');
      setCompanies(cached ? JSON.parse(cached) : MOCK_COMPANIES);
      handleLocalError(e, 'companies');
    });

    return () => {
      unsubProducts();
      unsubSales();
      unsubNfes();
      unsubPOs();
      unsubIBT();
      unsubProfiles();
      unsubRoles();
      unsubMappings();
      unsubPhotos();
      unsubBranches();
      unsubCustomers();
      unsubSuppliers();
      unsubVehicles();
      unsubExpenses();
      unsubCompanies();
    };
  }, [user, quotaError]);

  return {
    products,
    setProducts,
    sales,
    setSales,
    uploadedNfes,
    setUploadedNfes,
    purchaseOrders,
    setPurchaseOrders,
    interBranchTransactions,
    setInterBranchTransactions,
    userProfiles,
    setUserProfiles,
    roles,
    setRoles,
    xmlMappings,
    setXmlMappings,
    productPhotos,
    setProductPhotos,
    branches,
    setBranches,
    customers,
    setCustomers,
    suppliers,
    setSuppliers,
    vehicles,
    setVehicles,
    expenses,
    setExpenses,
    companies,
    setCompanies,
    quotaError,
    loading
  };
};
