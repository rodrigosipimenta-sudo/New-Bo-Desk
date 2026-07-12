import { initializeApp } from 'firebase/app';
import { getFirestore, collection, getDocs } from 'firebase/firestore';
import { readFileSync } from 'fs';

const firebaseConfig = JSON.parse(readFileSync('./firebase-applet-config.json', 'utf8'));

async function main() {
  const app = initializeApp(firebaseConfig);
  const db = getFirestore(app, firebaseConfig.firestoreDatabaseId);

  console.log("=== CHECKING SALES FOR NK041407 ===");
  const salesSnap = await getDocs(collection(db, 'sales'));
  console.log(`Total sales found: ${salesSnap.size}`);

  let totalSoldFilial = 0;
  let totalSoldMatriz = 0;
  let matches = 0;

  salesSnap.docs.forEach(docSnap => {
    const sale = docSnap.data();
    const items = sale.items || [];
    items.forEach((item: any) => {
      const isMatch = item.sku === 'NK041407' || item.productId === 'tna9UdPhn6dFZFBrpYqe';
      if (isMatch) {
        matches++;
        console.log(`\nSale ID: ${docSnap.id} | SaleNum: ${sale.saleNumber || 'N/A'} | Status: ${sale.status} | Branch: ${sale.branch}`);
        console.log(`Item - SKU: ${item.sku} | Quantity: ${item.quantity} | SourceBranch: ${(item as any).sourceBranch}`);
        
        if (sale.status !== 'Cancelado' && sale.status !== 'Devolvido' && sale.status !== 'Orçamento') {
          const actualBranch = (sale.branch === 'Filial' || sale.branch === 'Desk On Click') ? 'Desk On Click' : 'Irmãos Pimenta';
          const qty = item.quantity || 0;
          if (actualBranch === 'Desk On Click') {
            totalSoldFilial += qty;
          } else {
            totalSoldMatriz += qty;
          }
        }
      }
    });
  });

  console.log(`\n=== SUMMARY FOR NK041407 ===`);
  console.log(`Total Sales matching: ${matches}`);
  console.log(`Total Sold (Filial): ${totalSoldFilial}`);
  console.log(`Total Sold (Matriz): ${totalSoldMatriz}`);
}

main().catch(console.error);
