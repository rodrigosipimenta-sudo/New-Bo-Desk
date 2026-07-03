import { initializeApp } from 'firebase/app';
import { getFirestore, collection, getDocs, query, where, limit } from 'firebase/firestore';
import { readFileSync } from 'fs';

const firebaseConfig = JSON.parse(readFileSync('./firebase-applet-config.json', 'utf8'));

async function main() {
  const app = initializeApp(firebaseConfig);
  const db = getFirestore(app, firebaseConfig.firestoreDatabaseId);

  console.log("Fetching Sale #87...");
  const q87 = query(collection(db, 'sales'), where('saleNumber', '==', 87), limit(1));
  const snap87 = await getDocs(q87);
  if (snap87.empty) {
    console.log("Sale #87 not found");
  } else {
    snap87.docs.forEach(docSnap => {
      console.log(`Doc ID: ${docSnap.id}`);
      console.log(JSON.stringify(docSnap.data(), null, 2));
    });
  }

  console.log("\nFetching Sale #934...");
  const q934 = query(collection(db, 'sales'), where('saleNumber', '==', 934), limit(1));
  const snap934 = await getDocs(q934);
  if (snap934.empty) {
    console.log("Sale #934 not found");
  } else {
    snap934.docs.forEach(docSnap => {
      console.log(`Doc ID: ${docSnap.id}`);
      console.log(JSON.stringify(docSnap.data(), null, 2));
    });
  }

  process.exit(0);
}

main().catch(console.error);
