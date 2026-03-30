const { initializeApp, cert } = require('firebase-admin/app');
const { getFirestore } = require('firebase-admin/firestore');
const fs = require('fs');

// Load your service account key
// const serviceAccount = require('./serviceAccountKey.json');

// initializeApp({
//   credential: cert(serviceAccount)
// });

// const db = getFirestore();

async function seedProducts(tenantId, count = 1500) {
  const batch = db.batch();
  const productsRef = db.collection('tenants').doc(tenantId).collection('products');

  const categories = ['Antibiotics', 'Analgesics', 'Vitamins', 'Cardiovascular', 'Dermatology'];
  const activeIngredients = ['Paracetamol', 'Amoxicillin', 'Ibuprofen', 'Atorvastatin', 'Metformin'];

  for (let i = 1; i <= count; i++) {
    const productRef = productsRef.doc();
    const product = {
      barcode: `622${Math.floor(1000000000 + Math.random() * 9000000000)}`,
      tradeName: `Product ${i} ${String.fromCharCode(65 + (i % 26))}`,
      activeIngredient: activeIngredients[i % activeIngredients.length],
      officialPrice: Math.floor(Math.random() * 500) + 10,
      requiresRx: Math.random() > 0.8,
      category: categories[i % categories.length],
      avgDailySales: Math.random() * 10,
      tenantId: tenantId
    };
    
    batch.set(productRef, product);

    if (i % 500 === 0) {
      await batch.commit();
      console.log(`Seeded ${i} products...`);
    }
  }

  if (count % 500 !== 0) {
    await batch.commit();
  }
  
  console.log('Seeding completed!');
}

// Usage: seedProducts('your-tenant-id');
