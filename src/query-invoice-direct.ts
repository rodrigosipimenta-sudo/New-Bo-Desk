import { initializeApp } from 'firebase/app';
import { getFirestore, collection, getDocs, query, where } from 'firebase/firestore';
import firebaseConfig from '../firebase-applet-config.json';

const app = initializeApp(firebaseConfig);
const db = getFirestore(app, firebaseConfig.firestoreDatabaseId);

async function run() {
  const saleId = '2000013646253933';
  console.log(`Searching for salesInvoices with saleLinkedId = '${saleId}'...`);
  
  const invoicesRef = collection(db, 'salesInvoices');
  const q = query(invoicesRef, where('saleLinkedId', '==', saleId));
  const snap = await getDocs(q);
  
  if (snap.empty) {
    console.log("No invoice found specifically linked to sale ID " + saleId);
    // Let's search for any invoice matching saleNumber 570
    const q2 = query(invoicesRef, where('saleNumber', '==', 570));
    const snap2 = await getDocs(q2);
    if (!snap2.empty) {
      snap2.forEach(doc => {
        console.log("Found by saleNumber 570:", doc.id, JSON.stringify(doc.data(), null, 2));
      });
    } else {
      console.log("No invoice found by saleNumber 570 either.");
    }
  } else {
    snap.forEach(doc => {
      console.log("Found invoice linked to sale:", doc.id, JSON.stringify(doc.data(), null, 2));
    });
  }
  process.exit(0);
}

run().catch(console.error);
