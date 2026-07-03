import { initializeApp } from 'firebase/app';
import { getFirestore, collection, getDocs } from 'firebase/firestore';
import { readFileSync } from 'fs';

const config = JSON.parse(readFileSync('./firebase-applet-config.json', 'utf8'));
const app = initializeApp(config);
const db = getFirestore(app, config.firestoreDatabaseId);

async function inspectSales() {
  console.log('=== INSPECTING SALES FOR DATE 05/06/2026 ===');
  try {
    const salesSnap = await getDocs(collection(db, 'sales'));
    salesSnap.forEach(docSnap => {
      const data = docSnap.data();
      const str = JSON.stringify(data);
      // Let's filter for anything containing '05/06', '5/6', '5 de junho', 'junho'
      if (str.includes('2026-06-05') || str.includes('05/06') || str.includes('5 de junho')) {
        console.log(`\nSale #${data.saleNumber} (ID: ${docSnap.id}) - Status: ${data.status}`);
        console.log(`  - Customer: ${data.customer}`);
        console.log(`  - Date: ${data.date}`);
        console.log(`  - mlDeliveryDate: "${data.mlDeliveryDate}"`);
        console.log(`  - mlReturnStartedAt: "${data.mlReturnStartedAt}"`);
        console.log(`  - occurrence: "${data.occurrence}"`);
        console.log(`  - subtotal: ${data.subtotal}`);
      }
    });
    process.exit(0);
  } catch (err) {
    console.error(err);
    process.exit(1);
  }
}

inspectSales();
