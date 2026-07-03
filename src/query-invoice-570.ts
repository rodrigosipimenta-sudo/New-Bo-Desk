import { initializeApp } from 'firebase/app';
import { getFirestore, collection, getDocs, query, where } from 'firebase/firestore';
import firebaseConfig from '../firebase-applet-config.json';

const app = initializeApp(firebaseConfig);
const db = getFirestore(app, firebaseConfig.firestoreDatabaseId);

async function run() {
  console.log("Searching for NFe / salesInvoices related to sale 570...");
  
  // Let's check salesInvoices collection
  const invoicesRef = collection(db, 'salesInvoices');
  const snap = await getDocs(invoicesRef);
  console.log(`Total invoices: ${snap.size}`);
  for (const doc of snap.docs) {
    const data = doc.data();
    if (String(data.saleNumber) === '570' || String(data.id).includes('570') || JSON.stringify(data).includes('570')) {
      console.log("Found invoice match:", doc.id, JSON.stringify(data, null, 2));
    }
  }

  // Let's check uploadedNFes
  const uploadedRef = collection(db, 'uploadedNfes');
  try {
    const upSnap = await getDocs(uploadedRef);
    console.log(`Total uploaded NFes: ${upSnap.size}`);
    for (const doc of upSnap.docs) {
      const data = doc.data();
      if (JSON.stringify(data).includes('570')) {
        console.log("Found uploaded NFe match:", doc.id, JSON.stringify(data, null, 2));
      }
    }
  } catch (e) {
    console.log("uploadedNfes collection not accessible or empty.");
  }

  process.exit(0);
}

run().catch(console.error);
