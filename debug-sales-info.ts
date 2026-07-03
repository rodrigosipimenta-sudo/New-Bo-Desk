import { initializeApp } from 'firebase/app';
import { getFirestore, collection, getDocs, query, where } from 'firebase/firestore';
import { readFileSync } from 'fs';

const config = JSON.parse(readFileSync('./firebase-applet-config.json', 'utf8'));
const app = initializeApp(config);
const db = getFirestore(app, config.firestoreDatabaseId);

async function inspectDoc() {
  try {
    const salesSnap = await getDocs(collection(db, 'sales'));
    console.log(`Total sales in Firestore: ${salesSnap.size}`);
    
    const allSales: any[] = [];
    salesSnap.forEach(doc => {
      const data = doc.data();
      let createdDate = '';
      if (data.createdAt) {
        if (data.createdAt.seconds) {
          createdDate = new Date(data.createdAt.seconds * 1000).toISOString();
        } else if (typeof data.createdAt === 'string') {
          createdDate = data.createdAt;
        } else {
          createdDate = JSON.stringify(data.createdAt);
        }
      }
      allSales.push({ id: doc.id, saleNumber: data.saleNumber, status: data.status, origin: data.origin, createdAtStr: createdDate, data });
    });

    // Sort by createdAt descending
    allSales.sort((a, b) => {
      const da = new Date(a.createdAtStr || 0).getTime();
      const dbVal = new Date(b.createdAtStr || 0).getTime();
      return dbVal - da;
    });

    console.log("\nLast 30 created sales in DB:");
    allSales.slice(0, 30).forEach(s => {
      console.log(`- ID: ${s.id} | SaleNumber: ${s.saleNumber} | Status: "${s.status}" | Origin: "${s.origin}" | CreatedAt: ${s.createdAtStr}`);
    });

    process.exit(0);
  } catch (err) {
    console.error('Error:', err);
    process.exit(1);
  }
}

inspectDoc().catch(console.error);












