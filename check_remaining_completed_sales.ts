import { initializeApp } from 'firebase/app';
import { getFirestore, collection, getDocs } from 'firebase/firestore';
import { readFileSync } from 'fs';

const isTrueDeliveryDate = (dateStr: string | undefined | null): boolean => {
  if (!dateStr) return false;
  const lower = dateStr.toLowerCase();
  
  const dispatchKeywords = [
    'despachar', 'enviar', 'coletar', 'postar', 'agência', 'agencia', 'pacote', 'atraso', 'atrasos',
    'hoje antes', 'receberá', 'recebera', 'receberia', 'chegará', 'chegara', 'chegaria', 'pendente',
    'entregador a caminho', 'a caminho', 'em trânsito', 'em transito', 'coleta', 'etiqueta', 'imprimir',
    'chega', 'chegar', 'chegando'
  ];
  
  if (dispatchKeywords.some(kw => lower.includes(kw))) {
    return false;
  }
  
  return true;
};

const config = JSON.parse(readFileSync('./firebase-applet-config.json', 'utf8'));
const app = initializeApp(config);
const db = getFirestore(app, config.firestoreDatabaseId);

async function checkRemaining() {
  console.log('=== CHECKING ALL CURRENT "Concluída" SALES ===');
  try {
    const salesSnap = await getDocs(collection(db, 'sales'));
    let totalCompleted = 0;
    let mismatchCount = 0;

    salesSnap.forEach(docSnap => {
      const data = docSnap.data();
      const status = data.status || '';
      const mlDeliveryDate = data.mlDeliveryDate || '';
      
      const isCompleted = ['concluída', 'concluido', 'concluida', 'concluído'].includes(status.toLowerCase());
      if (isCompleted) {
        totalCompleted++;
        const isTrueDelivery = isTrueDeliveryDate(mlDeliveryDate);
        if (!isTrueDelivery && mlDeliveryDate) {
          mismatchCount++;
          console.log(`Mismatch #${mismatchCount} -> Sale #${data.saleNumber} (${data.customer})`);
          console.log(`  - status: ${status}`);
          console.log(`  - mlDeliveryDate: "${mlDeliveryDate}"`);
        }
      }
    });

    console.log(`\nTotal completed sales evaluated: ${totalCompleted}`);
    console.log(`Total mismatch found: ${mismatchCount}`);
    process.exit(0);
  } catch (err) {
    console.error(err);
    process.exit(1);
  }
}

checkRemaining();
