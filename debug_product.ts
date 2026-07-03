import { initializeApp } from 'firebase/app';
import { getFirestore, collection, getDocs, query, where } from 'firebase/firestore';
import { readFileSync } from 'fs';

const firebaseConfig = JSON.parse(readFileSync('./firebase-applet-config.json', 'utf8'));

async function main() {
  const app = initializeApp(firebaseConfig);
  const db = getFirestore(app, firebaseConfig.firestoreDatabaseId);

  console.log("=== DIAGNOSTICS FOR SKU NK311139 ===");

  // 1. Get Product Document
  console.log("\n1. Fetching product in 'products':");
  const prodSnap = await getDocs(query(collection(db, 'products'), where('sku', '==', 'NK311139')));
  if (prodSnap.empty) {
    console.log("Product with SKU NK311139 not found.");
  } else {
    prodSnap.docs.forEach(docSnap => {
      console.log(`Product ID: ${docSnap.id}`);
      console.log(JSON.stringify(docSnap.data(), null, 2));
    });
  }

  // 2. Fetch importedNotes (XML NF-e Entrada)
  console.log("\n2. Fetching importedNotes (Incoming XMLs):");
  const notesSnap = await getDocs(collection(db, 'importedNotes'));
  let foundInNotes = 0;
  notesSnap.docs.forEach(docSnap => {
    const data = docSnap.data();
    const items = data.items || [];
    const matchedItems = items.filter((it: any) => 
      (it.sku && it.sku === 'NK311139') || 
      (it.xProd && it.xProd.includes('NK311139')) ||
      (it.cProd && it.cProd.includes('NK311139'))
    );
    if (matchedItems.length > 0) {
      foundInNotes++;
      console.log(`- Note nNF: ${data.nNF} | Emitente: ${data.emit?.xNome || 'N/A'} | Data: ${data.dhEmi || 'N/A'}`);
      matchedItems.forEach((it: any, index: number) => {
        console.log(`   [Item ${index}] SKU: ${it.sku} | Código: ${it.cProd} | Nome: ${it.xProd} | Qtd: ${it.qCom} | Valor: ${it.vUnCom}`);
      });
    }
  });
  if (foundInNotes === 0) {
    console.log("No NF-e Entrada found for NK311139 in importedNotes.");
  }

  // 3. Fetch purchase_orders (Incoming Manual Orders)
  console.log("\n3. Fetching purchase_orders (Manual Entries):");
  const poSnap = await getDocs(collection(db, 'purchaseOrders'));
  let foundInPOs = 0;
  poSnap.docs.forEach(docSnap => {
    const data = docSnap.data();
    const items = data.items || [];
    const matchedItems = items.filter((it: any) => it.sku === 'NK311139');
    if (matchedItems.length > 0) {
      foundInPOs++;
      console.log(`- Purchase Order #${data.id || docSnap.id} | Status: ${data.status} | Data: ${data.createdAt || 'N/A'}`);
      matchedItems.forEach((it: any, index: number) => {
        console.log(`   [Item ${index}] SKU: ${it.sku} | Qtd: ${it.quantity} | Rec: ${it.receivedQuantity || 0}`);
      });
    }
  });
  if (foundInPOs === 0) {
    console.log("No Purchase Orders found for NK311139.");
  }

  // 4. Fetch sales (Outgoing Sales)
  console.log("\n4. Fetching 'sales' matching SKU:");
  const salesSnap = await getDocs(collection(db, 'sales'));
  let foundInSales = 0;
  salesSnap.docs.forEach(docSnap => {
    const data = docSnap.data();
    const items = data.items || [];
    const matchedItems = items.filter((it: any) => it.sku === 'NK311139');
    if (matchedItems.length > 0) {
      foundInSales++;
      console.log(`- Sale #${data.saleNumber || data.id} | Status: ${data.status} | NFe Status: ${data.nfeStatus || 'N/A'} | Data: ${data.date || 'N/A'}`);
      matchedItems.forEach((it: any, index: number) => {
        console.log(`   [Item ${index}] SKU: ${it.sku} | Qtd: ${it.quantity} | Preço: ${it.price}`);
      });
    }
  });
  if (foundInSales === 0) {
    console.log("No sales found for NK311139.");
  }

  // 5. Fetch stock movements / history
  console.log("\n5. Fetching stock_movements / stockReconciliations / stockHistory:");
  const movesSnap = await getDocs(collection(db, 'stockHistory'));
  let matchedHistory = 0;
  movesSnap.docs.forEach(docSnap => {
    const data = docSnap.data();
    if (data.sku === 'NK311139' || data.productSku === 'NK311139') {
      matchedHistory++;
      console.log(`- History: ID ${docSnap.id} | SKU: ${data.sku || data.productSku} | Qtd: ${data.difference || data.quantity || data.qtd || 0} | Tipo: ${data.type || data.tipo || 'N/A'} | Motivo: ${data.reason || data.description || 'N/A'} | Data: ${data.timestamp || data.uploadedAt || data.date || 'N/A'}`);
    }
  });
  if (matchedHistory === 0) {
    console.log("No stockHistory records found for NK311139.");
  }

  process.exit(0);
}

main().catch(err => {
  console.error("Error running script:", err);
  process.exit(1);
});
