import { initializeApp } from 'firebase/app';
import { getFirestore, collection, getDocs, doc, writeBatch } from 'firebase/firestore';
import { readFileSync } from 'fs';

const firebaseConfig = JSON.parse(readFileSync('./firebase-applet-config.json', 'utf8'));

async function main() {
  const app = initializeApp(firebaseConfig);
  const db = getFirestore(app, firebaseConfig.firestoreDatabaseId);

  let csvContent = "";
  try {
    csvContent = readFileSync('spreadsheet_eans.csv', 'utf8');
  } catch (e) {
    console.error("Erro: arquivo spreadsheet_eans.csv nao encontrado. Use the shell commands to populate it first.");
    process.exit(1);
  }

  const lines = csvContent.split('\n');
  const eanMap = new Map<string, string>();
  for (const line of lines) {
    const trimmed = line.trim();
    if (!trimmed || trimmed.startsWith('CÓDIGO') || trimmed.startsWith('SKU')) continue;
    
    // Split by semicolon or comma
    const delimiter = trimmed.includes(';') ? ';' : ',';
    const parts = trimmed.split(delimiter);
    if (parts.length >= 2) {
      const sku = parts[0].trim().toUpperCase();
      const ean = parts[1].trim();
      if (sku && ean && ean !== '0' && ean !== '0000000000000' && ean !== '00000000000000') {
        eanMap.set(sku, ean);
      }
    }
  }

  console.log(`Total SKUs parsed from spreadsheet: ${eanMap.size}`);

  console.log("Fetching registered products from Firestore...");
  const prodSnap = await getDocs(collection(db, 'products'));
  console.log(`Total registered products in system: ${prodSnap.size}`);

  const productsMap = new Map<string, { id: string; currentEan?: string }>();
  prodSnap.docs.forEach(docSnap => {
    const data = docSnap.data();
    if (data.sku) {
      productsMap.set(data.sku.trim().toUpperCase(), {
        id: docSnap.id,
        currentEan: data.ean
      });
    }
  });

  let matchedCount = 0;
  let updatedCount = 0;
  let sameCount = 0;
  let ignoredCount = 0;

  let currentBatch = writeBatch(db);
  let opCount = 0;
  const BATCH_LIMIT = 400;

  for (const [sku, ean] of eanMap.entries()) {
    const matched = productsMap.get(sku);
    if (matched) {
      matchedCount++;
      if (!matched.currentEan || matched.currentEan.trim() !== ean) {
        currentBatch.update(doc(db, 'products', matched.id), {
          ean: ean,
          updatedAt: new Date().toISOString()
        });
        updatedCount++;
        opCount++;

        if (opCount >= BATCH_LIMIT) {
          console.log(`- Writing batch of updates to Firestore...`);
          await currentBatch.commit();
          currentBatch = writeBatch(db);
          opCount = 0;
        }
      } else {
        sameCount++;
      }
    } else {
      ignoredCount++;
    }
  }

  if (opCount > 0) {
    await currentBatch.commit();
  }

  console.log("\n=== EXECUTION SUCCESS ===");
  console.log(`Total SKUs from spreadsheet: ${eanMap.size}`);
  console.log(`SKUs in spreadsheet also registered in system: ${matchedCount}`);
  console.log(`- EANs updated/substituted: ${updatedCount}`);
  console.log(`- EANs already matched / skipped: ${sameCount}`);
  console.log(`SKUs ignored (not registered in system): ${ignoredCount}`);
  process.exit(0);
}

main().catch(err => {
  console.error(err);
  process.exit(1);
});
