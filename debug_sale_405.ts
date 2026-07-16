import { initializeApp } from 'firebase/app';
import { getFirestore, doc, getDoc } from 'firebase/firestore';
import { readFileSync } from 'fs';

const firebaseConfig = JSON.parse(readFileSync('./firebase-applet-config.json', 'utf8'));

async function main() {
  const app = initializeApp(firebaseConfig);
  const db = getFirestore(app, firebaseConfig.firestoreDatabaseId);

  const saleId = '2000013995297001';
  console.log(`\nFetching sale ${saleId}...`);
  const saleSnap = await getDoc(doc(db, 'sales', saleId));
  if (!saleSnap.exists()) {
    console.error('Sale not found!');
    return;
  }
  const saleData = saleSnap.data();
  console.log(`Sale Number: ${saleData.saleNumber}`);
  console.log(`Branch: ${saleData.branch}`);
  console.log(`Status: ${saleData.status}`);
  console.log(`nfeStatus / Efetivada:`, saleData.nfeStatus, '/', saleData.efetivada);
  console.log(`Items:`, JSON.stringify(saleData.items, null, 2));
}

main().catch(console.error);
