export interface VehicleCompatibility {
  manufacturer: string;
  model: string;
  startYear: string;
  endYear: string;
}

export interface Product {
  id: string;
  sku: string;
  skuRelated: string;
  description: string;
  group: string;
  quantity: number;
  address: string;
  cost: number;
  profitMargin: number;
  sellingPrice: number;
  isActive: boolean;
  imageUrl?: string;
  imageName?: string;
  brand?: string;
  manufacturer?: string;
  vehicle?: string;
  yearStart?: string;
  yearEnd?: string;
  measures?: string;
  weight?: string;
  warranty?: string;
  originalCode?: string;
  stockBreakdown?: Record<string, number>;
  ncm?: string;
  cfop?: string;
  unit?: string;
  ean?: string;
  cest?: string;
  compatibility?: VehicleCompatibility[];
  createdAt: any;
  updatedAt: any;
}

export interface NfeItem {
  cProd: string;
  xProd: string;
  NCM: string;
  CFOP: string;
  uCom: string;
  qCom: string;
  vUnCom: string;
  vProd: string;
  cEAN: string;
  CEST: string;
  skuInterno?: string;
  linkedProductId?: string;
}

export interface NfeData {
  id: string;
  name: string;
  date: string;
  status: string;
  nNF: string;
  natOp?: string;
  dhEmi?: string;
  cobr?: {
    fat?: {
      nFat?: string;
      vOrig?: string;
      vDesc?: string;
      vLiq?: string;
    };
    dup?: Array<{
      nDup?: string;
      dVenc?: string;
      vDup?: string;
    }>;
  };
  emit: {
    xNome: string;
    CNPJ: string;
    IE: string;
  };
  dest: {
    xNome: string;
    CNPJ: string;
  };
  items: NfeItem[];
  vBC: string;
  vIPI: string;
  vNF: string;
  destinationBranch?: string;
  empresa_id?: string;
  empresa_nome?: string;
  tipo_empresa?: 'Matriz' | 'Filial';
  createdAt?: any;
  updatedAt?: any;
}

export interface ProductPhoto {
  id: string;
  sku: string;
  url: string;
  fileName: string;
  uploadedAt: any;
}

export type ProductInput = Omit<Product, 'id' | 'createdAt' | 'updatedAt'>;

export interface SaleItem {
  productId: string;
  sku: string;
  description: string;
  quantity: number;
  unitPrice: number;
  totalPrice: number;
  sourceBranch?: string;
  mlOriginalSku?: string;
  mlOriginalDescription?: string;
  isExplicitlyUnlinked?: boolean;
  isKit?: boolean;
  kitComponents?: { productId: string; quantity: number }[];
}

export interface Sale {
  id: string;
  saleNumber: number;
  date: string;
  customer: string;
  seller: string;
  branch: string;
  paymentMethod: string;
  costCenter: string;
  dueDate: string;
  status: 'Vendido' | 'Devolvido' | 'Cancelado' | 'Orçamento' | 'Concluída' | 'Em trânsito' | 'Em mediação' | 'Em preparação';
  nfeStatus?: 'Pendente' | 'Emitida' | 'Cancelada' | 'Efetivada';
  occurrence?: string;
  returnCost?: number;
  items: SaleItem[];
  subtotal: number;
  discount: number;
  total: number;
  mlSaleId?: string;
  mlSaleUrl?: string;
  mlSalePrice?: number;
  mlTaxAndFees?: number;
  mlShippingFee?: number;
  mlNetTotal?: number;
  mlDeliveryDate?: string;
  mlComplaintOpen?: boolean;
  mlInMediation?: boolean;
  mlReturnStartedAt?: string;
  mlReturnArrivedAt?: string;
  mlReturnReviewed?: boolean;
  mlReturnReviewDeadline?: string;
  origin?: string;
  efetivada?: boolean;
  itemsRemoved?: boolean;
  shippedDate?: string;
  labelPrinted?: boolean;
  labelPrintedAt?: any;
  nfeXmlId?: string;
  nfeXmlNumber?: string;
  createdAt: any;
  updatedAt: any;
}

export type SaleInput = Omit<Sale, 'id' | 'createdAt' | 'updatedAt'>;

export interface UserProfile {
  id: string;
  email: string;
  displayName: string;
  password?: string;
  role: string;
  roleId?: string;
  active: boolean;
  createdAt: any;
}

export interface AppPermissions {
  dashboard: boolean;
  estoque: boolean;
  vendas: boolean;
  nfe: boolean;
  fotos: boolean;
  importar: boolean;
  anuncios: boolean;
  marketplace: boolean;
  tabelas: boolean;
  financeiro: boolean;
  config: boolean;
  usuarios: boolean;
  clientes: boolean;
  fornecedores: boolean;
  veiculos: boolean;
  empresas: boolean;
  nfe_emissao: boolean;
  financeiro_despesas: boolean;
}

export interface AppRole {
  id: string;
  name: string;
  description: string;
  permissions: AppPermissions;
  priceTableId?: string;
  createdAt: any;
  updatedAt: any;
}

export type UserProfileInput = Omit<UserProfile, 'id' | 'createdAt'>;

export interface Customer {
  id: string;
  name: string;
  address: string;
  phone: string;
  createdAt: any;
  updatedAt: any;
}

export interface Supplier {
  id: string;
  name: string;
  address: string;
  phone: string;
  createdAt: any;
  updatedAt: any;
}

export interface Company {
  id: string;
  type: 'matriz' | 'filial';
  razaoSocial: string;
  nomeFantasia?: string;
  cnpj: string;
  ie?: string;
  im?: string;
  regimeTributario?: string;
  email?: string;
  phone?: string;
  zipCode?: string;
  street?: string;
  number?: string;
  complement?: string;
  neighborhood?: string;
  city?: string;
  state?: string;
  createdAt: any;
  updatedAt: any;
}

export interface Vehicle {
  id: string;
  manufacturer: string;
  model: string;
  startYear: string;
  endYear: string;
  notes?: string;
  createdAt: any;
  updatedAt: any;
}

export interface InterBranchTransaction {
  id: string;
  date: string;
  fromBranch: string; // Branch providing the stock
  toBranch: string;   // Branch using the stock
  productId: string;
  productSku: string;
  description: string;
  quantity: number;
  unitPrice: number;
  totalValue: number;
  saleId?: string;
  status: 'Pendente' | 'Liquidado' | 'Em aberto' | 'Parcial' | 'Quitado' | 'Cancelado';
  createdAt: any;
  updatedAt: any;
}

export interface SupplierBillingConfig {
  id: string;
  supplierCnpj: string;
  supplierName: string;
  billingCycle: 'weekly' | 'monthly';
  closingDay: number; // For monthly: day of month (1-31). For weekly: weekday (0-6, 0=Sunday)
  paymentTerms: number[]; // e.g. [28, 35, 42]
  updatedAt: any;
}

export interface PurchaseOrderItem {
  productId: string;
  sku: string;
  description: string;
  quantity: number;
  unitPrice: number;
  totalPrice: number;
}

export interface PurchaseOrder {
  id: string;
  orderNumber: string;
  date: string;
  supplier: string;
  branch: string;
  status: 'Pendente' | 'Concluído' | 'Cancelado';
  items: PurchaseOrderItem[];
  total: number;
  notes?: string;
  createdAt: any;
  updatedAt: any;
}

export interface XMLMapping {
  id: string;
  supplierCnpj: string;
  externalCode: string;
  internalSku: string;
  productId: string;
  updatedAt: any;
}

export interface Expense {
  id: string;
  description: string;
  amount: number;
  date: string;
  branch: 'Matriz' | 'Filial';
  category: string; // e.g. 'Embalagem', 'Fita', 'Material Escritório'
  expenseType?: 'Fixo' | 'Variável';
  attachmentUrl?: string;
  attachmentName?: string;
  createdAt: any;
  updatedAt: any;
}
