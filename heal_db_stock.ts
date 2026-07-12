import { initializeApp } from 'firebase/app';
import { getFirestore, collection, getDocs, doc, updateDoc, writeBatch } from 'firebase/firestore';
import { readFileSync } from 'fs';

const firebaseConfig = JSON.parse(readFileSync('./firebase-applet-config.json', 'utf8'));

const getBranchType = (branch: string | undefined | null): 'matriz' | 'filial' => {
  const b = String(branch || '').toLowerCase().trim();
  if (b === 'filial' || b.includes('desk') || b.includes('click') || b === 'filial-fallback') {
    return 'filial';
  }
  return 'matriz';
};

async function main() {
  const app = initializeApp(firebaseConfig);
  const db = getFirestore(app, firebaseConfig.firestoreDatabaseId);

  console.log("=== HEALING PRODUCTS STOCK BREAKDOWN IN FIRESTORE ===");
  const productsSnap = await getDocs(collection(db, 'products'));
  console.log(`Found ${productsSnap.size} products.`);

  let updatedCount = 0;
  const batch = writeBatch(db);

  productsSnap.docs.forEach(docSnap => {
    const data = docSnap.data();
    const originalBreakdown = data.stockBreakdown || {};
    
    let hasNonStandardKey = false;
    const newBreakdown: Record<string, number> = {
      'Irmãos Pimenta': 0,
      'Desk On Click': 0
    };

    // Populate with existing standard keys first if present
    if (originalBreakdown['Irmãos Pimenta'] !== undefined) {
      newBreakdown['Irmãos Pimenta'] = Number(originalBreakdown['Irmãos Pimenta']) || 0;
    }
    if (originalBreakdown['Desk On Click'] !== undefined) {
      newBreakdown['Desk On Click'] = Number(originalBreakdown['Desk On Click']) || 0;
    }

    // Inspect all keys
    Object.entries(originalBreakdown).forEach(([key, val]) => {
      const numVal = Number(val) || 0;
      if (key !== 'Irmãos Pimenta' && key !== 'Desk On Click') {
        hasNonStandardKey = true;
        const targetStandardKey = getBranchType(key) === 'filial' ? 'Desk On Click' : 'Irmãos Pimenta';
        newBreakdown[targetStandardKey] += numVal;
        console.log(`Product SKU ${data.sku}: Migrating key "${key}" (value: ${numVal}) to "${targetStandardKey}"`);
      }
    });

    const newTotalQty = Object.values(newBreakdown).reduce((acc, v) => acc + v, 0);

    // If there were non-standard keys, or the breakdown standard keys didn't match the quantity, update
    if (hasNonStandardKey || data.quantity !== newTotalQty) {
      console.log(`Product SKU ${data.sku} - Updating breakdown from:`, originalBreakdown, `to:`, newBreakdown, `Total Qty: ${newTotalQty}`);
      batch.update(doc(db, 'products', docSnap.id), {
        stockBreakdown: newBreakdown,
        quantity: newTotalQty
      });
      updatedCount++;
    }
  });

  if (updatedCount > 0) {
    console.log(`Commiting healing updates for ${updatedCount} products...`);
    await batch.commit();
    console.log("Successfully committed all updates!");
  } else {
    console.log("No products needed healing in Firestore.");
  }
}

main().catch(console.error);
