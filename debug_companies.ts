import { initializeApp } from 'firebase/app';
import { getFirestore, collection, getDocs } from 'firebase/firestore';
import { readFileSync } from 'fs';

const firebaseConfig = JSON.parse(readFileSync('./firebase-applet-config.json', 'utf8'));

async function main() {
  const app = initializeApp(firebaseConfig);
  const db = getFirestore(app, firebaseConfig.firestoreDatabaseId);

  console.log("=== CHECKING COMPANIES ===");
  const snap = await getDocs(collection(db, 'companies'));
  snap.docs.forEach(docSnap => {
    console.log(`Company ID: ${docSnap.id}`);
    console.log(JSON.stringify(docSnap.data(), null, 2));
    console.log('-------------------');
  });
}

main().catch(console.error);
