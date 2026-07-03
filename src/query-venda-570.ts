import { initializeApp } from 'firebase/app';
import { getFirestore, collection, getDocs, query, where } from 'firebase/firestore';
import firebaseConfig from '../firebase-applet-config.json';

const app = initializeApp(firebaseConfig);
const db = getFirestore(app, firebaseConfig.firestoreDatabaseId);

async function run() {
  console.log("Searching for sale 0570 or saleNumber 570...");
  const salesRef = collection(db, 'sales');
  
  // Try saleNumber 570 as number
  let q = query(salesRef, where('saleNumber', '==', 570));
  let snap = await getDocs(q);
  if (snap.empty) {
    // Try saleNumber as string
    q = query(salesRef, where('saleNumber', '==', '570'));
    snap = await getDocs(q);
  }
  if (snap.empty) {
    // Try mlSaleId as 570
    q = query(salesRef, where('mlSaleId', '==', '570'));
    snap = await getDocs(q);
  }
  if (snap.empty) {
    // Try searching by document ID or scan
    q = query(salesRef);
    const allSnap = await getDocs(q);
    const foundDoc = allSnap.docs.find(d => d.id.includes('0570') || (d.data().saleNumber && String(d.data().saleNumber).includes('570')));
    if (foundDoc) {
      console.log("Found by scan:", foundDoc.id, foundDoc.data());
      process.exit(0);
    }
    console.log("No sale found with number 570 or ID containing 0570");
    process.exit(1);
  }

  for (const doc of snap.docs) {
    console.log("Found sale:", doc.id, JSON.stringify(doc.data(), null, 2));
  }
  process.exit(0);
}

run().catch(console.error);
