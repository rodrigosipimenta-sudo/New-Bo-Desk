import admin from 'firebase-admin';
import { getFirestore } from 'firebase-admin/firestore';
import { readFileSync } from 'fs';

const config = JSON.parse(readFileSync('./firebase-applet-config.json', 'utf8'));

admin.initializeApp({
  projectId: config.projectId,
});

const db = getFirestore(config.firestoreDatabaseId);

async function runDiagnostics() {
  const targetSku = 'NK600194';
  console.log(`=== DIAGNÓSTICO PARA O SKU/PRODUTO: ${targetSku} ===`);

  try {
    // 1. Buscar na coleção 'products' por sku
    console.log('\n--- 1. BUSCANDO NA SEÇÃO DE PRODUTOS ---');
    const pSnap1 = await db.collection('products').where('sku', '==', targetSku).get();
    console.log(`Encontrados por 'sku == ${targetSku}': ${pSnap1.size}`);
    pSnap1.forEach(doc => {
      console.log(`ID: ${doc.id}`);
      console.log(JSON.stringify(doc.data(), null, 2));
    });

    // 2. Buscar por SKU de forma insensível em toda a coleção
    const allProductsSnap = await db.collection('products').get();
    console.log(`\nAnálise geral de todos os ${allProductsSnap.size} produtos...`);
    let foundGeneral = false;
    allProductsSnap.forEach(doc => {
      const data = doc.data();
      const sku = (data.sku || '').toUpperCase().trim();
      const skuRelated = (data.skuRelated || '').toUpperCase().trim();
      if (sku === targetSku.toUpperCase() || skuRelated === targetSku.toUpperCase() || doc.id.toUpperCase() === targetSku.toUpperCase()) {
        foundGeneral = true;
        console.log(`[Coincidência Geral/Related] ID: ${doc.id}`);
        console.log(JSON.stringify(data, null, 2));
      }
    });
    if (!foundGeneral) {
      console.log(`Nenhum produto correspondente a '${targetSku}' encontrado em toda a coleção.`);
    }

    // 3. Buscar na coleção xmlMappings
    console.log('\n--- 2. BUSCANDO EM XML MAPPINGS ---');
    const mapsSnap = await db.collection('xmlMappings').get();
    console.log(`Total de xmlMappings: ${mapsSnap.size}`);
    let foundMap = false;
    mapsSnap.forEach(doc => {
      const data = doc.data();
      const internalSku = (data.internalSku || '').toUpperCase().trim();
      const externalCode = (data.externalCode || '').toUpperCase().trim();
      if (internalSku === targetSku.toUpperCase() || externalCode === targetSku.toUpperCase()) {
        foundMap = true;
        console.log(`[Mapping Encontrado] ID: ${doc.id}`);
        console.log(JSON.stringify(data, null, 2));
      }
    });
    if (!foundMap) {
      console.log(`Nenhum xmlMapping encontrado relacionado a '${targetSku}'.`);
    }

    // 4. Buscar em 'importedNotes'
    console.log('\n--- 3. BUSCANDO EM IMPORTEDNOTES ---');
    const notesSnap = await db.collection('importedNotes').get();
    console.log(`Total de importedNotes (Notas Fiscais importadas): ${notesSnap.size}`);
    let notesFoundCount = 0;
    notesSnap.forEach(doc => {
      const data = doc.data();
      const items = data.items || [];
      const nNF = data.nNF;
      const emitName = data.emit?.xNome || data.supplierName || '';
      
      // Procurar se algum item tem cProd ou xProd relacionado ao SKU
      const matchedItems = items.filter((item: any) => {
        const cProd = (item.cProd || '').toUpperCase().trim();
        const xProd = (item.xProd || '').toUpperCase().trim();
        const skuInterno = (item.skuInterno || '').toUpperCase().trim();
        return cProd === targetSku.toUpperCase() || 
               xProd.includes(targetSku.toUpperCase()) || 
               skuInterno === targetSku.toUpperCase();
      });

      if (matchedItems.length > 0) {
        notesFoundCount++;
        console.log(`\nNota Fiscal nº ${nNF} encontrada (Emitente: ${emitName}) - Documento ID: ${doc.id}`);
        console.log(`Itens correspondentes nesta nota:`);
        console.log(JSON.stringify(matchedItems, null, 2));
      }
    });
    console.log(`Total de notas fiscais com referência a '${targetSku}': ${notesFoundCount}`);

    process.exit(0);
  } catch (err) {
    console.error('Erro na execução do diagnóstico:', err);
    process.exit(1);
  }
}

runDiagnostics();
