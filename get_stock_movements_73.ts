import { initializeApp } from 'firebase/app';
import { getFirestore, collection, getDocs } from 'firebase/firestore';
import { readFileSync } from 'fs';

const firebaseConfig = JSON.parse(readFileSync('./firebase-applet-config.json', 'utf8'));

async function main() {
  const app = initializeApp(firebaseConfig);
  const db = getFirestore(app, firebaseConfig.firestoreDatabaseId);

  console.log("=== FETCHING STOCK MOVEMENTS FOR SALE #73 or SALE #87 ===");
  const movesSnap = await getDocs(collection(db, 'stockMovements'));
  movesSnap.docs.forEach(docSnap => {
    const data = docSnap.data();
    const ref = data.ref || '';
    if (ref.includes('#73') || ref.includes('#87') || ref.includes('73') || ref.includes('87')) {
      console.log(`Document ID: ${docSnap.id}`);
      console.log(JSON.stringify(data, null, 2));
      console.log("-----------------------------------------");
    }
  });

  process.exit(0);
}

main().catch(console.error);
