import { initializeApp } from 'firebase/app';
import { getFirestore, collection, getDocs, query, where } from 'firebase/firestore';
import { readFileSync } from 'fs';

const firebaseConfig = JSON.parse(readFileSync('./firebase-applet-config.json', 'utf8'));

async function main() {
  const app = initializeApp(firebaseConfig);
  const db = getFirestore(app, firebaseConfig.firestoreDatabaseId);

  console.log("=== DIAGNOSTICS FOR SKU NK041407 ===");

  // 1. Get Product Document
  console.log("\n1. Fetching product in 'products':");
  const prodSnap = await getDocs(query(collection(db, 'products'), where('sku', '==', 'NK041407')));
  if (prodSnap.empty) {
    console.log("Product with SKU NK041407 not found.");
  } else {
    prodSnap.docs.forEach(docSnap => {
      console.log(`Product ID: ${docSnap.id}`);
      console.log(JSON.stringify(docSnap.data(), null, 2));
    });
  }

  // 2. Fetch importedNotes (XML NF-e Entrada) matching 630797 or 630578
  console.log("\n2. Fetching importedNotes (Incoming XMLs):");
  const notesSnap = await getDocs(collection(db, 'importedNotes'));
  notesSnap.docs.forEach(docSnap => {
    const data = docSnap.data();
    const nNF = String(data.nNF || '').trim();
    if (nNF.includes('630797') || nNF.includes('630578') || nNF.includes('0630797') || nNF.includes('0630578')) {
      console.log(`- Note nNF: ${data.nNF} | ID: ${docSnap.id} | Status: ${data.status} | Dest Branch: ${data.destinationBranch || 'N/A'} | Emitente: ${data.emit?.xNome || 'N/A'}`);
      const items = data.items || [];
      items.forEach((it: any, index: number) => {
        console.log(`   [Item ${index}] SKU: ${it.skuInterno || it.sku} | cProd: ${it.cProd} | xProd: ${it.xProd} | Qtd: ${it.qCom} | vUnCom: ${it.vUnCom}`);
      });
    }
  });

  // 3. Fetch stock movements
  console.log("\n3. Fetching stock movements (stockMovements):");
  const movesSnap = await getDocs(collection(db, 'stockMovements'));
  let matchedMovements = 0;
  movesSnap.docs.forEach(docSnap => {
    const data = docSnap.data();
    if (data.sku === 'NK041407' || data.productSku === 'NK041407') {
      matchedMovements++;
      console.log(`- Movement: ID ${docSnap.id} | SKU: ${data.sku || data.productSku} | Qty: ${data.qty || data.quantity || 0} | Prev: ${data.prevQuantity || 0} | New: ${data.newQuantity || 0} | Ref: ${data.ref || 'N/A'} | Branch: ${data.branch || 'N/A'} | Date: ${data.date || 'N/A'}`);
    }
  });
  if (matchedMovements === 0) {
    console.log("No stockMovements found for NK041407.");
  }
}

main().catch(console.error);
