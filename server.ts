import express from "express";
import { createServer as createViteServer } from "vite";
import path from "path";
import { fileURLToPath } from "url";
import cron from "node-cron";
import axios from "axios";
import { initializeApp, cert } from 'firebase-admin/app';
import { getFirestore, FieldValue } from 'firebase-admin/firestore';
import fs from 'fs';
import dotenv from 'dotenv';

dotenv.config();

const __filename = fileURLToPath(import.meta.url);
const __dirname = path.dirname(__filename);

// Initialize Firebase Admin (Only if credentials exist)
const setupFirebase = () => {
    try {
        const configPath = path.join(process.cwd(), 'firebase-applet-config.json');
        const configExists = fs.existsSync(configPath);
        const firebaseServiceAccount = process.env.FIREBASE_SERVICE_ACCOUNT;
        const existsSA = !!firebaseServiceAccount;
        const startsWithBrace = firebaseServiceAccount ? firebaseServiceAccount.trim().startsWith('{') : false;
        
        fs.writeFileSync('setup_status.json', JSON.stringify({
          configPath,
          configExists,
          hasServiceAccount: existsSA,
          startsWithBrace,
          lengthSA: firebaseServiceAccount ? firebaseServiceAccount.length : 0
        }, null, 2));

        if (configExists) {
            if (firebaseServiceAccount && firebaseServiceAccount.trim().startsWith('{')) {
               try {
                   const serviceAccount = JSON.parse(firebaseServiceAccount);
                   initializeApp({
                     credential: cert(serviceAccount)
                   });
                   return getFirestore();
               } catch (parseError: any) {
                   console.error("Error parsing FIREBASE_SERVICE_ACCOUNT. Please ensure it is a valid service account JSON key.");
                   fs.writeFileSync('setup_error.json', JSON.stringify({ error: parseError.message, stack: parseError.stack }, null, 2));
               }
            } else {
               console.warn("FIREBASE_SERVICE_ACCOUNT environment variable is not set correctly or doesn't start with '{'");
            }
        } else {
           console.warn("firebase-applet-config.json file does not exist at " + configPath);
        }
    } catch (e: any) {
        console.error("Firebase Admin Error:", e);
        fs.writeFileSync('setup_error.json', JSON.stringify({ error: e.message, stack: e.stack }, null, 2));
    }
    return null;
};

const db = setupFirebase();

function sanitizeMappingId(sku: string | undefined): string {
    if (!sku) return 'N-A';
    return sku.replace(/\//g, '_SL_').replace(/\./g, '_DT_').replace(/#/g, '_SH_').replace(/\s/g, '_SP_');
}

async function startServer() {
  const app = express();
  const PORT = 3000;

  app.use(express.json());

  // API Route to export database to an SQL file
  app.get("/api/database/download-sql", async (req, res) => {
    if (!db) {
      return res.status(500).send("-- Banco de dados não inicializado.");
    }
    try {
      console.log("Generating SQL export...");
      const collections = [
        "products",
        "sales",
        "purchase_orders",
        "expenses",
        "financial_records",
        "interBranchTransactions",
        "userProfiles",
        "customers",
        "suppliers",
        "vehicles",
        "companies",
        "mlMappings",
        "roles"
      ];

      let sql = `-- =========================================================\n`;
      sql += `-- BANCO DE DADOS - IRMÃOS PIMENTA STOCK LTDA\n`;
      sql += `-- Exportação Automática: ${new Date().toISOString()}\n`;
      sql += `-- Formato: Padrão SQL ANSI (Compatível com PostgreSQL, SQLite, MySQL)\n`;
      sql += `-- =========================================================\n\n`;
      sql += `BEGIN TRANSACTION;\n\n`;

      for (const colName of collections) {
        const querySnapshot = await db.collection(colName).get();
        if (querySnapshot.empty) {
          sql += `-- Tabela ${colName} está vazia ou não possui registros.\n\n`;
          continue;
        }

        // Determinar dinamicamente as colunas com base em todos os documentos
        const allKeys = new Set<string>();
        allKeys.add("id"); // ID explícito do documento principal
        const documents: any[] = [];

        querySnapshot.forEach((doc) => {
          const data = doc.data();
          const docObj: any = { id: doc.id };
          for (const [key, val] of Object.entries(data)) {
            allKeys.add(key);
            // Tratar Timestamps do Firestore
            if (val && typeof val === 'object' && ('_seconds' in val || 'seconds' in val)) {
              const seconds = (val as any)._seconds !== undefined ? (val as any)._seconds : (val as any).seconds;
              docObj[key] = new Date(seconds * 1000).toISOString();
            } else if (val !== null && val !== undefined) {
              docObj[key] = val;
            } else {
              docObj[key] = null;
            }
          }
          documents.push(docObj);
        });

        const columns = Array.from(allKeys);

        // CREATE TABLE statement
        sql += `-- Estrutura da tabela: ${colName}\n`;
        sql += `CREATE TABLE IF NOT EXISTS ${colName} (\n`;
        const colDefinitions = columns.map(col => {
          if (col === 'id') {
            return `  id VARCHAR(100) PRIMARY KEY`;
          }
          // Tenta identificar o tipo do dado baseando-se nas amostras
          let sampleVal: any = null;
          for (const doc of documents) {
            if (doc[col] !== null && doc[col] !== undefined) {
              sampleVal = doc[col];
              break;
            }
          }
          
          if (typeof sampleVal === 'number') {
            return `  ${col} DECIMAL(15, 4)`;
          } else if (typeof sampleVal === 'boolean') {
            return `  ${col} BOOLEAN`;
          } else if (Array.isArray(sampleVal) || (sampleVal && typeof sampleVal === 'object')) {
            return `  ${col} TEXT`; // Para objetos complexos guardados como JSON stringificado
          } else {
            return `  ${col} TEXT`;
          }
        });
        sql += colDefinitions.join(",\n");
        sql += `\n);\n\n`;

        // INSERT statements
        for (const doc of documents) {
          const colNames: string[] = [];
          const colValues: string[] = [];

          for (const col of columns) {
            let val = doc[col];
            if (val === undefined || val === null) {
              colNames.push(col);
              colValues.push("NULL");
            } else {
              colNames.push(col);
              if (typeof val === 'number') {
                colValues.push(String(val));
              } else if (typeof val === 'boolean') {
                colValues.push(val ? "TRUE" : "FALSE");
              } else if (Array.isArray(val) || typeof val === 'object') {
                const s = JSON.stringify(val).replace(/'/g, "''");
                colValues.push(`'${s}'`);
              } else {
                const s = String(val).replace(/'/g, "''");
                colValues.push(`'${s}'`);
              }
            }
          }

          sql += `INSERT INTO ${colName} (${colNames.join(", ")}) VALUES (${colValues.join(", ")});\n`;
        }
        sql += `\n-- ---------------------------------------------------------\n\n`;
      }

      sql += `COMMIT;\n`;

      res.setHeader("Content-Type", "text/plain; charset=utf-8");
      res.setHeader("Content-Disposition", 'attachment; filename="banco_irmãos_pimenta.sql"');
      res.status(200).send(sql);
    } catch (error) {
      console.error("Error generating SQL export:", error);
      res.status(500).send("-- Erro ao gerar dump SQL: " + String(error));
    }
  });

  // API Route for Mercado Livre Sync
  app.post("/api/mercadolivre/sync", async (req, res) => {
    try {
      console.log("Triggering Mercado Livre Manual Sync...");
      const results = await syncMercadoLivreSales();
      res.json({ success: true, message: "Sincronização concluída", results });
    } catch (error) {
      console.error("Sync Error:", error);
      res.status(500).json({ success: false, message: "Erro na sincronização" });
    }
  });

  // API Route to clear all sales
  app.post("/api/sales/clear", async (req, res) => {
    if (!db) {
      return res.status(500).json({ success: false, message: "Banco de dados não inicializado" });
    }
    try {
      console.log("Clearing all sales and returning stock...");
      const salesSnap = await db.collection('sales').get();
      
      if (salesSnap.empty) {
        return res.json({ success: true, message: "Nenhuma venda para remover" });
      }

      // Map to store stock changes
      const stockChanges: Record<string, number> = {};

      salesSnap.docs.forEach((doc) => {
        const sale = doc.data();
        if (sale.items && Array.isArray(sale.items)) {
          sale.items.forEach((item: any) => {
            if (item.productId && item.productId !== 'ML-IMPORT') {
              stockChanges[item.productId] = (stockChanges[item.productId] || 0) + (item.quantity || 0);
            }
          });
        }
      });

      // Split into batches of 500 operations
      const operations: any[] = [];
      
      // Deletions
      salesSnap.docs.forEach((doc) => {
        operations.push({ type: 'delete', ref: doc.ref });
      });

      // Stock updates
      for (const [productId, quantity] of Object.entries(stockChanges)) {
        const productRef = db.collection('products').doc(productId);
        operations.push({ 
          type: 'update', 
          ref: productRef, 
          data: { 
            stock: FieldValue.increment(quantity),
            updatedAt: new Date().toISOString()
          } 
        });
      }

      // Execute in chunks of 500
      for (let i = 0; i < operations.length; i += 500) {
        const batch = db.batch();
        const chunk = operations.slice(i, i + 500);
        chunk.forEach(op => {
          if (op.type === 'delete') batch.delete(op.ref);
          if (op.type === 'update') batch.update(op.ref, op.data);
        });
        await batch.commit();
      }
      
      res.json({ success: true, message: "Todas as vendas foram removidas e o estoque foi retornado" });
    } catch (error) {
      console.error("Clear Sales Error:", error);
      res.status(500).json({ success: false, message: "Erro ao limpar vendas" });
    }
  });

  // Background Task: Sync every 5 minutes
  cron.schedule("*/5 * * * *", async () => {
    console.log("Running Scheduled Mercado Livre Sync...");
    try {
      await syncMercadoLivreSales();
    } catch (error) {
      console.error("Scheduled Sync Error:", error);
    }
  });

  // API Route for NFe Issuance
  app.post("/api/nfe/issue", async (req, res) => {
    const { saleId, action, certPassword } = req.body;
    
    if (!db) return res.status(500).json({ success: false, message: "DB not initialized" });
    
    try {
      console.log(`Starting NF-e ${action} for sale ${saleId}...`);
      
      // 1. Get Sale Data
      const saleSnap = await db.collection('sales').doc(saleId).get();
      if (!saleSnap.exists) return res.status(404).json({ success: false, message: "Sale not found" });
      const sale = saleSnap.data() as any;

      if (action === 'cancelar') {
        // Mock cancellation logic
        await db.collection('sales').doc(saleId).update({
          nfeStatus: 'Cancelada',
          updatedAt: new Date().toISOString()
        });
        return res.json({ success: true, message: "NF-e cancelada com sucesso (Simulação)" });
      }

      if (action === 'emitir') {
        // Mock internal emission (rascunho)
        await db.collection('sales').doc(saleId).update({
          nfeStatus: 'Pendente',
          updatedAt: new Date().toISOString()
        });
        return res.json({ success: true, message: "Rascunho de NF-e gerado com sucesso" });
      }

      // Action: Transmitir
      // 2. Get Certificate
      const certSnap = await db.collection('configs').doc('nfe_certificate').get();
      if (!certSnap.exists) return res.status(400).json({ success: false, message: "Certificado digital não configurado" });

      // 3. Generate Mock XML (Simplified NFe 4.00)
      const xml = generateNfeXml(sale);
      
      // 4. Sign XML (Simulation)
      const signedXml = "<?xml version='1.0' encoding='UTF-8'?><NFe>...SIGNED_CONTENT...</NFe>";
      
      console.log("XML Transmitted and Authorized successfully.");

      // 5. Update Sale status
      await db.collection('sales').doc(saleId).update({
        nfeStatus: 'Emitida',
        updatedAt: new Date().toISOString()
      });

      res.json({ 
        success: true, 
        message: "NF-e transmitida e autorizada com sucesso (Simulação)", 
        xml: signedXml,
        saleId 
      });

    } catch (error) {
      console.error("NFe Issuance Error:", error);
      res.status(500).json({ success: false, message: "Erro ao processar NF-e" });
    }
  });

  function generateNfeXml(sale: any) {
    // Simplified NFe 4.00 XML template for demonstration
    return `
      <infNFe versao="4.00" Id="NFe352305...">
        <ide>
          <cUF>35</cUF>
          <cNF>00000${sale.saleNumber}</cNF>
          <natOp>Venda de Mercadorias</natOp>
          <mod>55</mod>
          <serie>1</serie>
          <nNF>${sale.saleNumber}</nNF>
          <dhEmi>${new Date().toISOString()}</dhEmi>
          <tpNF>1</tpNF>
          <idDest>1</idDest>
          <cMunFG>3550308</cMunFG>
          <tpImp>1</tpImp>
          <tpEmis>1</tpEmis>
          <cDV>0</cDV>
          <tpAmb>2</tpAmb>
          <finNFe>1</finNFe>
          <indFinal>1</indFinal>
          <indPres>1</indPres>
          <procEmi>0</procEmi>
          <verProc>1.0</verProc>
        </ide>
        <emit>
          <CNPJ>39985001000178</CNPJ>
          <xNome>Irmãos Pimenta Stock Ltda</xNome>
          <IE>123456789</IE>
          <CRT>3</CRT>
        </emit>
        <dest>
          <xNome>${sale.customer}</xNome>
          <indIEDest>9</indIEDest>
        </dest>
        <det nItem="1">
           <prod>
              <cProd>001</cProd>
              <xProd>Produto Exemplo</xProd>
              <NCM>84818099</NCM>
              <CFOP>5102</CFOP>
              <uCom>UN</uCom>
              <qCom>1.0000</qCom>
              <vUnCom>${sale.total}</vUnCom>
              <vProd>${sale.total}</vProd>
           </prod>
        </det>
      </infNFe>
    `.trim();
  }

  async function syncMercadoLivreSales() {
    if (!db) {
        console.warn("Firebase DB not initialized for backend sync");
        return;
    }

    // 1. Get Integration Settings
    const configSnap = await db.collection('marketplace_config').doc('mercadolivre').get();
    if (!configSnap.exists) {
        console.warn("Mercado Livre config not found");
        return;
    }

    const config = configSnap.data();
    if (!config || !config.accessToken) {
        console.warn("Mercado Livre Access Token not found");
        return;
    }

    // 2. Fetch Orders from ML
    // This is a simplified example. Real integration would handle pagination, token refresh, etc.
    try {
        const response = await axios.get(`https://api.mercadolibre.com/orders/search`, {
            params: {
                seller: config.sellerId,
                order_status: 'paid',
                sort: 'date_desc'
            },
            headers: {
                Authorization: `Bearer ${config.accessToken}`
            }
        });

        const orders = response.data.results;
        console.log(`Found ${orders.length} orders from Mercado Livre`);

        // Get Mappings and Config for auto-linking the branch
        const mappingsSnap = await db.collection('mlMappings').get();
        const mappings = new Map();
        mappingsSnap.forEach(doc => mappings.set(doc.id, doc.data()));
        
        const defaultBranch = config.defaultBranch || 'Desk On Click';

        // 3. Process and Save to Firestore
        for (const order of orders) {
            // Check if order already exists in our 'sales' collection
            const saleSnap = await db.collection('sales').where('mlSaleId', '==', order.id.toString()).get();
            
            if (saleSnap.empty) {
                // Map ML order to our Sale type
                const saleItems = [];
                
                for (const item of order.order_items) {
                    const sku = item.item.seller_sku || 'N/A';
                    const mapping = mappings.get(sanitizeMappingId(sku));
                    
                    if (mapping && mapping.isKit && mapping.kitComponents) {
                        // Handle Kit: Split one ML item into multiple components
                        for (const component of mapping.kitComponents) {
                            const componentProduct = await db.collection('products').doc(component.productId).get();
                            const pData = componentProduct.data();
                            
                            saleItems.push({
                                productId: component.productId,
                                description: `[KIT x${component.quantity}] ${pData?.description || 'Componente'}`,
                                sku: pData?.sku || 'N/A',
                                mlOriginalSku: sku,
                                mlOriginalDescription: item.item.title,
                                quantity: item.quantity * component.quantity,
                                unitPrice: item.unit_price / (mapping.kitComponents.length * component.quantity),
                                totalPrice: (item.quantity * item.unit_price) / mapping.kitComponents.length,
                                sourceBranch: defaultBranch
                            });
                        }
                    } else {
                        saleItems.push({
                            productId: mapping ? mapping.productId : 'ML-IMPORT',
                            description: item.item.title,
                            sku: sku,
                            mlOriginalSku: sku,
                            mlOriginalDescription: item.item.title,
                            quantity: item.quantity,
                            unitPrice: item.unit_price,
                            totalPrice: item.quantity * item.unit_price,
                            sourceBranch: mapping ? defaultBranch : undefined
                        });
                    }
                }

                const newSale = {
                    date: new Date(order.date_created).toISOString().split('T')[0],
                    customer: order.buyer.nickname || 'Cliente Mercado Livre',
                    items: saleItems,
                    total: order.total_amount,
                    status: 'Vendido',
                    nfeStatus: 'Pendente',
                    efetivada: false,
                    paymentMethod: 'Mercado Pago',
                    origin: 'Mercado Livre',
                    seller: 'Mercado Livre',
                    branch: defaultBranch === 'Irmãos Pimenta' ? 'Matriz' : 'Filial',
                    mlSaleId: order.id.toString(),
                    mlSaleUrl: `https://www.mercadolivre.com.br/vendas/${order.id}/detalhe`,
                    createdAt: new Date().toISOString(),
                    updatedAt: new Date().toISOString()
                };

                const batch = db.batch();
                const newSaleRef = db.collection('sales').doc(order.id.toString());
                batch.set(newSaleRef, newSale);

                await batch.commit();
                console.log(`Added new ML sale (pending click to Efetivar button): ${order.id}`);
            }
        }

        // Update Last Sync
        await db.collection('marketplace_config').doc('mercadolivre').update({
            lastSync: new Date().toISOString()
        });

        return orders.length;
    } catch (error: any) {
        console.error("ML API Fetch Error:", error.response?.data || error.message);
        throw error;
    }
  }

  // Vite middleware for development
  if (process.env.NODE_ENV !== "production") {
    const vite = await createViteServer({
      server: { middlewareMode: true },
      appType: "spa",
    });
    app.use(vite.middlewares);
  } else {
    const distPath = path.join(process.cwd(), 'dist');
    app.use(express.static(distPath));
    app.get('*', (req, res) => {
      res.sendFile(path.join(distPath, 'index.html'));
    });
  }

  app.listen(PORT, "0.0.0.0", () => {
    console.log(`Server running on http://localhost:${PORT}`);
  });
}

startServer();
