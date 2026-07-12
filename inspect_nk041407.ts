import { initializeApp } from 'firebase/app';
import { getFirestore, collection, query, where, getDocs } from 'firebase/firestore';
import { readFileSync } from 'fs';

const firebaseConfig = JSON.parse(readFileSync('./firebase-applet-config.json', 'utf8'));

async function main() {
  const app = initializeApp(firebaseConfig);
  const db = getFirestore(app, firebaseConfig.firestoreDatabaseId);

  console.log("=== CHECKING PRODUCT NK041407 ===");
  const productsSnap = await getDocs(query(collection(db, 'products'), where('sku', '==', 'NK041407')));
  if (productsSnap.empty) {
    console.log("Product NK041407 not found.");
    return;
  }
  
  productsSnap.docs.forEach(docSnap => {
    console.log(`Product ID: ${docSnap.id}`);
    console.log(JSON.stringify(docSnap.data(), null, 2));
  });

  console.log("\n=== CHECKING STOCK MOVEMENTS FOR NK041407 ===");
  const movementsSnap = await getDocs(query(collection(db, 'stockMovements'), where('sku', '==', 'NK041407')));
  movementsSnap.docs.forEach(docSnap => {
    const data = docSnap.data();
    console.log(`- Date: ${data.date} | Qty: ${data.qty} | Branch: ${data.branch} | Ref: ${data.ref}`);
  });
}

main().catch(console.error);
