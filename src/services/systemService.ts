import { 
  collection, 
  query, 
  getDocs, 
  writeBatch, 
  doc, 
  increment, 
  serverTimestamp 
} from 'firebase/firestore';
import { WipeOptions } from '../components/SystemWipeModal';
import { Sale, PurchaseOrder } from '../types';
import { safeLocalStorageSet } from '../utils/helpers';

export interface SystemWipeSetters {
  setProducts: (data: any[]) => void;
  setUploadedNfes: (data: any[]) => void;
  setSales: (data: any[]) => void;
  setPurchaseOrders: (data: any[]) => void;
  setInterBranchTransactions: (data: any[]) => void;
  setRoles: (data: any[]) => void;
  setUserProfiles: (data: any[]) => void;
  setExpenses: (data: any[]) => void;
  setCustomers: (data: any[]) => void;
  setSuppliers: (data: any[]) => void;
  setVehicles: (data: any[]) => void;
  setXmlMappings: (data: any[]) => void;
  setProductPhotos: (data: any[]) => void;
  setBranches: (data: any[]) => void;
  setCompanies: (data: any[]) => void;
  setIsSystemWipeModalOpen: (open: boolean) => void;
  setIsWipingSystem: (wiping: boolean) => void;
}

export const handleSystemWipe = async (
  options: WipeOptions, 
  db: any, 
  setters: SystemWipeSetters
) => {
  setters.setIsWipingSystem(true);
  let firebaseFailed = false;
  let lastFirebaseErrorMessage = '';

  try {
    const collectionsSet = new Set<string>();
    
    if (options.products) collectionsSet.add('products');
    if (options.notes) collectionsSet.add('importedNotes');
    if (options.sales) collectionsSet.add('sales');
    if (options.purchaseOrders) collectionsSet.add('purchase_orders');
    
    if (options.reports) {
      collectionsSet.add('sales');
      collectionsSet.add('importedNotes');
      collectionsSet.add('purchase_orders');
      collectionsSet.add('interBranchTransactions');
    }

    if (options.registrations) {
      collectionsSet.add('customers');
      collectionsSet.add('suppliers');
      collectionsSet.add('vehicles');
    }
    if (options.financial) {
      collectionsSet.add('financial_records');
      collectionsSet.add('supplier_billing_configs');
      collectionsSet.add('expenses');
    }
    if (options.photos) collectionsSet.add('productPhotos');
    if (options.transfers) collectionsSet.add('interBranchTransactions');
    if (options.mappings) {
      collectionsSet.add('mlMappings');
      collectionsSet.add('xmlMappings');
    }
    if (options.settings) {
      collectionsSet.add('configs');
      collectionsSet.add('cities');
      collectionsSet.add('marketplace_config');
    }
    if (options.users) {
      collectionsSet.add('userProfiles');
      collectionsSet.add('roles');
      collectionsSet.add('admins');
    }

    const collectionsToClear = Array.from(collectionsSet);
    const stockToReturn: Record<string, number> = {};

    for (const colName of collectionsToClear) {
      try {
        const q = query(collection(db, colName));
        const snap = await getDocs(q);
        const docs = snap.docs;
        
        if (colName === 'sales' && !options.products) {
          docs.forEach(docSnap => {
            const sale = docSnap.data() as Sale;
            if (sale.items && Array.isArray(sale.items)) {
              sale.items.forEach(item => {
                if (item.productId && item.productId !== 'ML-IMPORT') {
                  stockToReturn[item.productId] = (stockToReturn[item.productId] || 0) + (item.quantity || 0);
                }
              });
            }
          });
        }

        if (colName === 'purchase_orders' && !options.products) {
          docs.forEach(docSnap => {
            const po = docSnap.data() as PurchaseOrder;
            if (po.items && Array.isArray(po.items)) {
              po.items.forEach(item => {
                if (item.productId && item.productId !== 'MANUAL-ENTRY') {
                  stockToReturn[item.productId] = (stockToReturn[item.productId] || 0) - (item.quantity || 0);
                }
              });
            }
          });
        }

        const chunks = [];
        for (let i = 0; i < docs.length; i += 500) {
          chunks.push(docs.slice(i, i + 500));
        }

        for (const chunk of chunks) {
          const batch = writeBatch(db);
          chunk.forEach((docSnap: any) => {
            batch.delete(docSnap.ref);
          });
          await batch.commit();
        }
      } catch (colErr: any) {
        console.error(`Error clearing Firebase collection '${colName}':`, colErr);
        firebaseFailed = true;
        lastFirebaseErrorMessage = colErr?.message || String(colErr);
      }
    }

    const returnProductIds = Object.keys(stockToReturn);
    if (returnProductIds.length > 0) {
      for (let i = 0; i < returnProductIds.length; i += 500) {
        try {
          const batch = writeBatch(db);
          const currentBatchIds = returnProductIds.slice(i, i + 500);
          currentBatchIds.forEach(pid => {
            batch.update(doc(db, 'products', pid), {
              quantity: increment(stockToReturn[pid]),
              updatedAt: serverTimestamp()
            });
          });
          await batch.commit();
        } catch (stockErr) {
          console.error("Error returning stock in Firebase during wipe:", stockErr);
        }
      }
    }
  } catch (error: any) {
    console.error("General Firebase wipe staging error:", error);
    firebaseFailed = true;
    lastFirebaseErrorMessage = error?.message || String(error);
  }

  // --- LOCAL / STATE AND LOCALSTORAGE ACTIONS ---
  // We execute these strictly EVEN if Firestore throws errors, ensuring the user gets a local wipe.
  
  if (options.products) {
    setters.setProducts([]);
    safeLocalStorageSet('cached_pim_products', '[]');
    safeLocalStorageSet('backup_manual_products', '[]');
  }
  if (options.notes || options.reports) {
    setters.setUploadedNfes([]);
    safeLocalStorageSet('cached_pim_nfes', '[]');
  }
  if (options.sales || options.reports) {
    setters.setSales([]);
    safeLocalStorageSet('cached_pim_sales', '[]');
    localStorage.removeItem('lastReturnAlertDate');
  }
  if (options.purchaseOrders || options.reports) {
    setters.setPurchaseOrders([]);
    safeLocalStorageSet('cached_pim_purchase_orders', '[]');
    safeLocalStorageSet('backup_manual_purchase_orders', '[]');
    localStorage.removeItem('purchase_orders_seeded_v1');
  }
  if (options.transfers || options.reports) {
    setters.setInterBranchTransactions([]);
    safeLocalStorageSet('cached_pim_ibt', '[]');
  }
  if (options.financial) {
    setters.setExpenses([]);
    safeLocalStorageSet('cached_pim_expenses', '[]');
  }
  if (options.registrations) {
    setters.setCustomers([]);
    setters.setSuppliers([]);
    setters.setVehicles([]);
  }
  if (options.photos) {
    setters.setProductPhotos([]);
  }
  if (options.mappings) {
    setters.setXmlMappings([]);
  }
  if (options.users) {
    setters.setRoles([]);
    setters.setUserProfiles([]);
    safeLocalStorageSet('cached_pim_roles', '[]');
  }
  if (options.settings) {
    setters.setBranches([]);
    setters.setCompanies([]);
    safeLocalStorageSet('cached_pim_branches', '[]');
    safeLocalStorageSet('cached_pim_companies', '[]');
  }

  setters.setIsSystemWipeModalOpen(false);
  setters.setIsWipingSystem(false);

  if (firebaseFailed) {
    // If Firebase failed, let the app notify beautifully but proceed in single use local
    console.warn("Wiped locally but some cloud updates failed due to cloud quota/network:", lastFirebaseErrorMessage);
    alert(`Nota: A limpeza de estoque e de dados foi realizada localmente com sucesso! Porém, não foi possível atualizar o banco de dados em nuvem devido ao limite diário atingido da cota ou indisponibilidade de rede (Erro: ${lastFirebaseErrorMessage}).`);
  } else {
    alert("Sistema limpo com sucesso!");
  }

  return true;
};
