import { initializeApp } from 'firebase/app';
import { getFirestore, collection, getDocs, query, limit } from 'firebase/firestore';
import firebaseConfig from './firebase-applet-config.json';

const app = initializeApp(firebaseConfig);
const db = getFirestore(app, firebaseConfig.firestoreDatabaseId);

async function run() {
  try {
    console.log("=== BILLING CONFIGS ===");
    const cfgsSnap = await getDocs(query(collection(db, 'supplier_billing_configs'), limit(10)));
    const configs = cfgsSnap.docs.map(d => ({ id: d.id, ...d.data() }));
    console.log(JSON.stringify(configs, null, 2));

    console.log("\n=== SAMPLING A FEW NOTAS ===");
    const notesSnap = await getDocs(query(collection(db, 'importedNotes'), limit(10)));
    const notesSample = notesSnap.docs.map(d => {
      const data = d.data();
      return { id: d.id, nNF: data.nNF, emit: { xNome: data.emit?.xNome, CNPJ: data.emit?.CNPJ }, dhEmi: data.dhEmi };
    });
    console.log(JSON.stringify(notesSample, null, 2));

  } catch (error) {
    console.error("Error in read_db script:", error);
  }
}

run();
