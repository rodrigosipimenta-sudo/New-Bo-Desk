import { initializeApp } from 'firebase/app';
import { getFirestore, collection, getDocs } from 'firebase/firestore';
import firebaseConfig from '../firebase-applet-config.json';

const app = initializeApp(firebaseConfig);
const db = getFirestore(app, firebaseConfig.firestoreDatabaseId);

async function run() {
  console.log("Searching for saleId in all documents of all collections...");
  const collections = ['sales', 'nfeXmls', 'nfeDocs', 'xmls', 'uploadedNfes', 'nfeLogs', 'history'];
  for (const col of collections) {
    try {
      const snap = await getDocs(collection(db, col));
      snap.forEach(doc => {
        const str = JSON.stringify(doc.data());
        if (str.includes('2000013646253933')) {
          console.log(`FOUND in collection '${col}', doc ID '${doc.id}':`);
          console.log(str.slice(0, 1000));
        }
      });
    } catch (e: any) {
      // ignore
    }
  }
  process.exit(0);
}

run().catch(console.error);
