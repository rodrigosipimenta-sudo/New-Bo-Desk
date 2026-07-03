import { initializeApp } from 'firebase/app';
import { getFirestore, collection, getDocs, query, where } from 'firebase/firestore';
import firebaseConfig from '../firebase-applet-config.json';

const app = initializeApp(firebaseConfig);
const db = getFirestore(app, firebaseConfig.firestoreDatabaseId);

async function run() {
  console.log("Searching for 'Washington' or 'Pinto' in database...");
  const invoicesRef = collection(db, 'salesInvoices');
  const snapInvoices = await getDocs(invoicesRef);
  for (const doc of snapInvoices.docs) {
    const data = doc.data();
    if (JSON.stringify(data).toLowerCase().includes('washington') || JSON.stringify(data).toLowerCase().includes('pinto')) {
      console.log("Found in salesInvoices:", doc.id, JSON.stringify(data, null, 2));
    }
  }

  const salesRef = collection(db, 'sales');
  const snapSales = await getDocs(salesRef);
  for (const doc of snapSales.docs) {
    const data = doc.data();
    if (data.id !== '2000013646253933' && (JSON.stringify(data).toLowerCase().includes('washington') || JSON.stringify(data).toLowerCase().includes('pinto'))) {
      console.log("Found in other sales:", doc.id, JSON.stringify(data, null, 2));
    }
  }
  process.exit(0);
}

run().catch(console.error);
