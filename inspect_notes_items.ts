import { initializeApp } from 'firebase/app';
import { getFirestore, collection, getDocs } from 'firebase/firestore';
import { readFileSync } from 'fs';

const firebaseConfig = JSON.parse(readFileSync('./firebase-applet-config.json', 'utf8'));

async function main() {
  const app = initializeApp(firebaseConfig);
  const db = getFirestore(app, firebaseConfig.firestoreDatabaseId);

  console.log("=== CHECKING IMPORTED NOTES ITEMS ===");
  const notesSnap = await getDocs(collection(db, 'importedNotes'));
  
  notesSnap.docs.forEach(docSnap => {
    const data = docSnap.data();
    const nnf = String(data.nNF || '');
    if (nnf.includes('630797') || nnf.includes('630578')) {
      console.log(`\nNote ID: ${docSnap.id} | nNF: ${data.nNF} | Status: ${data.status}`);
      console.log(`DestinationBranch: ${data.destinationBranch}`);
      
      const items = data.items || [];
      console.log(`Items (${items.length}):`);
      items.forEach((item: any, idx: number) => {
        console.log(`  [Item ${idx + 1}] cProd: ${item.cProd} | xProd: ${item.xProd} | qCom: ${item.qCom} | skuInterno: ${item.skuInterno} | linkedProductId: ${item.linkedProductId}`);
      });
      console.log('-------------------');
    }
  });
}

main().catch(console.error);
