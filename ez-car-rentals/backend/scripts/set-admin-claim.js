/**
 * Helper documentation script to grant an existing Firebase user the `admin` role.
 * Run locally with Node.js after installing `firebase-admin`:
 *   npm install firebase-admin
 *   GOOGLE_APPLICATION_CREDENTIALS=./service-account.json node scripts/set-admin-claim.js admin@ezcarrentals.lk
 */

import admin from 'firebase-admin';

const email = process.argv[2];
if (!email) {
  console.error('Usage: node scripts/set-admin-claim.js <admin-email>');
  process.exit(1);
}

admin.initializeApp({
  credential: admin.credential.applicationDefault(),
});

const user = await admin.auth().getUserByEmail(email);
await admin.auth().setCustomUserClaims(user.uid, { admin: true, role: 'admin' });
await admin.firestore().collection('users').doc(user.uid).set(
  {
    email: user.email,
    role: 'admin',
    updatedAt: new Date().toISOString(),
  },
  { merge: true }
);

console.log(`Granted admin role to ${email} (UID: ${user.uid})`);
process.exit(0);
