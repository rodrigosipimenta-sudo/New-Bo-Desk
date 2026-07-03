import { initializeApp, cert, getApp, getApps } from 'firebase-admin/app';
import { getFirestore, FieldValue } from 'firebase-admin/firestore';
import { readFileSync } from 'fs';

const config = JSON.parse(readFileSync('./firebase-applet-config.json', 'utf8'));

if (!getApps().length) {
  initializeApp({
    projectId: config.projectId,
  });
}

const db = getFirestore();
db.settings({ databaseId: config.firestoreDatabaseId });

async function seed() {
  const productsCol = db.collection('products');
  
  const skus = ['NK460864', 'NK233037'];
  const productsMap: Record<string, any> = {};

  for (const sku of skus) {
    const snap = await productsCol.where('sku', '==', sku).get();
    if (!snap.empty) {
      productsMap[sku] = { id: snap.docs[0].id, ...snap.docs[0].data() };
    }
  }

  const purchaseOrdersCol = db.collection('purchase_orders');

  // NK460864 - Matriz (40)
  if (productsMap['NK460864']) {
    await purchaseOrdersCol.add({
      orderNumber: 'ENT-NK46-M',
      date: new Date().toISOString().split('T')[0],
      supplier: 'FORNECEDOR INICIAL',
      branch: 'Irmãos Pimenta',
      status: 'Concluído',
      items: [{
        productId: productsMap['NK460864'].id,
        sku: 'NK460864',
        description: productsMap['NK460864'].description,
        quantity: 40,
        unitPrice: 0,
        totalPrice: 0
      }],
      total: 0,
      createdAt: FieldValue.serverTimestamp(),
      updatedAt: FieldValue.serverTimestamp()
    });
    console.log('Added NK460864 Matriz entry');

    // NK460864 - Filial (30)
    await purchaseOrdersCol.add({
      orderNumber: 'ENT-NK46-F',
      date: new Date().toISOString().split('T')[0],
      supplier: 'FORNECEDOR INICIAL',
      branch: 'Desk On Click',
      status: 'Concluído',
      items: [{
        productId: productsMap['NK460864'].id,
        sku: 'NK460864',
        description: productsMap['NK460864'].description,
        quantity: 30,
        unitPrice: 0,
        totalPrice: 0
      }],
      total: 0,
      createdAt: FieldValue.serverTimestamp(),
      updatedAt: FieldValue.serverTimestamp()
    });
    console.log('Added NK460864 Filial entry');
  } else {
    console.warn('NK460864 not found in products');
  }

  // NK233037 - Matriz (5)
  if (productsMap['NK233037']) {
     await purchaseOrdersCol.add({
      orderNumber: 'ENT-NK23-M',
      date: new Date().toISOString().split('T')[0],
      supplier: 'FORNECEDOR INICIAL',
      branch: 'Irmãos Pimenta',
      status: 'Concluído',
      items: [{
        productId: productsMap['NK233037'].id,
        sku: 'NK233037',
        description: productsMap['NK233037'].description,
        quantity: 5,
        unitPrice: 0,
        totalPrice: 0
      }],
      total: 0,
      createdAt: FieldValue.serverTimestamp(),
      updatedAt: FieldValue.serverTimestamp()
    });
    console.log('Added NK233037 Matriz entry');
  } else {
    console.warn('NK233037 not found in products');
  }
}

seed().catch(console.error);
