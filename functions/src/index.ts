import * as functions from 'firebase-functions';
import * as admin from 'firebase-admin';

admin.initializeApp();

// 1. Cloud Function for Daily Stats
export const aggregateDailyStats = functions.firestore
  .document('sales/{saleId}')
  .onCreate(async (snap, context) => {
    const saleData = snap.data();
    if (!saleData) return;

    const date = new Date(saleData.timestamp);
    const dateString = `${date.getFullYear()}-${String(date.getMonth() + 1).padStart(2, '0')}-${String(date.getDate()).padStart(2, '0')}`;
    
    const statsRef = admin.firestore().collection('daily_stats').doc(`stats_${dateString}`);

    await admin.firestore().runTransaction(async (transaction) => {
      const statsDoc = await transaction.get(statsRef);
      
      // Calculate profit (assuming we have purchase price in the future, for now just an example)
      // In a real scenario, we'd calculate profit based on items' purchasePrice vs selling price
      const profit = saleData.total * 0.2; // 20% margin placeholder

      if (!statsDoc.exists) {
        transaction.set(statsRef, {
          date: dateString,
          totalSales: saleData.total,
          totalProfit: profit,
          numberOfInvoices: 1,
        });
      } else {
        const currentStats = statsDoc.data()!;
        transaction.update(statsRef, {
          totalSales: currentStats.totalSales + saleData.total,
          totalProfit: currentStats.totalProfit + profit,
          numberOfInvoices: currentStats.numberOfInvoices + 1,
        });
      }
    });
  });

// 2. Custom Claims for Roles
export const onCreateUser = functions.auth.user().onCreate(async (user) => {
  // Determine role based on email or other criteria
  // For this example, if email ends with @admin.nexus.com, set as admin
  // Otherwise, set as pharmacist
  
  let role = 'pharmacist';
  if (user.email && user.email.endsWith('@admin.nexus.com')) {
    role = 'admin';
  }

  try {
    await admin.auth().setCustomUserClaims(user.uid, { role });
    // Also create a user document in Firestore
    await admin.firestore().collection('users').doc(user.uid).set({
      email: user.email,
      name: user.displayName || 'مستخدم جديد',
      role: role,
      createdAt: admin.firestore.FieldValue.serverTimestamp(),
    });
  } catch (error) {
    console.error('Error setting custom claims:', error);
  }
});

// 3. Callable function to create a new user from Admin panel
export const createUser = functions.https.onCall(async (data, context) => {
  // Check if the user is authenticated and is an admin
  if (!context.auth || context.auth.token.role !== 'admin') {
    throw new functions.https.HttpsError(
      'permission-denied',
      'Only administrators can create new users.'
    );
  }

  const { email, password, name, role } = data;

  if (!email || !password || !name || !role) {
    throw new functions.https.HttpsError(
      'invalid-argument',
      'Missing required fields: email, password, name, role.'
    );
  }

  try {
    // Create the user in Firebase Auth
    const userRecord = await admin.auth().createUser({
      email,
      password,
      displayName: name,
    });

    // Set custom claims for the role
    await admin.auth().setCustomUserClaims(userRecord.uid, { role });

    // Create the user document in Firestore
    await admin.firestore().collection('users').doc(userRecord.uid).set({
      email,
      name,
      role,
      createdAt: admin.firestore.FieldValue.serverTimestamp(),
    });

    return { success: true, uid: userRecord.uid };
  } catch (error: any) {
    console.error('Error creating user:', error);
    throw new functions.https.HttpsError('internal', error.message || 'Error creating user.');
  }
});

// 4. Callable function to update user role
export const updateUserRole = functions.https.onCall(async (data, context) => {
  // Check if the user is authenticated and is an admin
  if (!context.auth || context.auth.token.role !== 'admin') {
    throw new functions.https.HttpsError(
      'permission-denied',
      'Only administrators can update user roles.'
    );
  }

  const { uid, role } = data;

  if (!uid || !role) {
    throw new functions.https.HttpsError(
      'invalid-argument',
      'Missing required fields: uid, role.'
    );
  }

  try {
    // Update custom claims
    await admin.auth().setCustomUserClaims(uid, { role });

    // Update the user document in Firestore
    await admin.firestore().collection('users').doc(uid).update({
      role,
    });

    return { success: true };
  } catch (error: any) {
    console.error('Error updating user role:', error);
    throw new functions.https.HttpsError('internal', error.message || 'Error updating user role.');
  }
});

// 5. Registration Functions
export * from './registrations';
