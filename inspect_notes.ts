import { initializeApp } from 'firebase/app';
import { getFirestore, collection, query, where, getDocs } from 'firebase/firestore';
import { readFileSync } from 'fs';

const firebaseConfig = JSON.parse(readFileSync('./firebase-applet-config.json', 'utf8'));

async function main() {
  const app = initializeApp(firebaseConfig);
  const db = getFirestore(app, firebaseConfig.firestoreDatabaseId);

  console.log("=== CHECKING IMPORTED NOTES 630797 AND 630578 ===");
  const notesSnap = await getDocs(collection(db, 'importedNotes'));
  console.log(`Total notes found: ${notesSnap.size}`);
  
  notesSnap.docs.forEach(docSnap => {
    const data = docSnap.data();
    const nnf = String(data.nNF || '');
    if (nnf.includes('630797') || nnf.includes('630578')) {
      console.log(`Note ID: ${docSnap.id}`);
      console.log(`nNF: ${data.nNF} | Status: ${data.status} | DestinationBranch: ${data.destinationBranch}`);
      console.log('-------------------');
    }
  });
}

main().catch(console.error);
