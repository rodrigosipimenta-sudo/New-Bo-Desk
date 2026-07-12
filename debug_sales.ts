import { initializeApp } from 'firebase/app';
import { getFirestore, collection, getDocs, limit, query } from 'firebase/firestore';
import { readFileSync } from 'fs';

const firebaseConfig = JSON.parse(readFileSync('./firebase-applet-config.json', 'utf8'));

async function main() {
  const app = initializeApp(firebaseConfig);
  const db = getFirestore(app, firebaseConfig.firestoreDatabaseId);

  console.log("=== CHECKING SALES IN THE SYSTEM ===");
  const salesSnap = await getDocs(query(collection(db, 'sales'), limit(30)));
  
  const branchCounts: Record<string, number> = {};
  
  salesSnap.docs.forEach(docSnap => {
    const data = docSnap.data();
    const branch = data.branch || 'N/A';
    branchCounts[branch] = (branchCounts[branch] || 0) + 1;
    console.log(`- Sale #${data.saleNumber || docSnap.id} | Branch: ${data.branch} | Efetivada: ${data.efetivada} | Seller: ${data.seller} | Date: ${data.date}`);
  });
  
  console.log("\nBranch counts:", branchCounts);
}

main().catch(console.error);
