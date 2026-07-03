import { initializeApp } from 'firebase/app';
import { getFirestore, collection, getDocs } from 'firebase/firestore';
import firebaseConfig from '../firebase-applet-config.json';

const app = initializeApp(firebaseConfig);
const db = getFirestore(app, firebaseConfig.firestoreDatabaseId);

async function run() {
  console.log("Listing some documents from likely collections to search for Washington or sale 570...");
  
  const collections = ['sales', 'nfes', 'xmls', 'uploadedNfes', 'nfeXmls', 'nfeDocs', 'salesInvoices'];
  for (const colName of collections) {
    try {
      const snap = await getDocs(collection(db, colName));
      console.log(`Collection '${colName}': ${snap.size} documents`);
      snap.forEach(doc => {
        const data = doc.data();
        const str = JSON.stringify(data);
        if (str.includes('2000013646253933') || str.includes('Washington') || str.includes('570')) {
          console.log(`  MATCH in ${colName}/${doc.id}:`, str.slice(0, 500));
        }
      });
    } catch (e: any) {
      console.log(`Collection '${colName}' not found or error: ${e.message}`);
    }
  }
  process.exit(0);
}

run().catch(console.error);
