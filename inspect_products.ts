import { initializeApp } from 'firebase/app';
import { getFirestore, collection, getDocs, query, limit } from 'firebase/firestore';
import { readFileSync } from 'fs';

const firebaseConfig = JSON.parse(readFileSync('./firebase-applet-config.json', 'utf8'));

async function main() {
  const app = initializeApp(firebaseConfig);
  const db = getFirestore(app, firebaseConfig.firestoreDatabaseId);

  console.log("Fetching a sample of products...");
  const snap = await getDocs(query(collection(db, 'products'), limit(5)));
  if (snap.empty) {
    console.log("No products found in the collection!");
  } else {
    snap.docs.forEach(docSnap => {
      console.log(`Product ID: ${docSnap.id}`);
      console.log(JSON.stringify(docSnap.data(), null, 2));
      console.log("-----------------------------------------");
    });
  }
}

main().catch(console.error);
