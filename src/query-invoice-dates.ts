import { initializeApp } from 'firebase/app';
import { getFirestore, collection, getDocs, query, where } from 'firebase/firestore';
import firebaseConfig from '../firebase-applet-config.json';

const app = initializeApp(firebaseConfig);
const db = getFirestore(app, firebaseConfig.firestoreDatabaseId);

async function run() {
  console.log("Searching for invoices around June 22-25, 2026...");
  const invoicesRef = collection(db, 'salesInvoices');
  const snap = await getDocs(invoicesRef);
  
  const matches: any[] = [];
  snap.forEach(doc => {
    const data = doc.data();
    if (data.date && (data.date.includes('22/06') || data.date.includes('23/06') || data.date.includes('24/06') || data.date.includes('25/06') || data.date.includes('26/06'))) {
      matches.push({ id: doc.id, ...data });
    }
  });
  
  console.log(`Found ${matches.length} invoices in that range:`);
  matches.forEach(m => {
    console.log(`- ${m.id} | Date: ${m.date} | Customer: ${m.dest?.xNome || m.customer} | Value: ${m.vNF} | Items: ${JSON.stringify(m.items)}`);
  });
  process.exit(0);
}

run().catch(console.error);
