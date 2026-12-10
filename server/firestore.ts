import { cert, getApps, initializeApp } from 'firebase-admin/app';
import { getFirestore } from 'firebase-admin/firestore';
import type { ServiceAccount } from 'firebase-admin';

export function getFirestoreDatabase() {
  const serviceAccountJson = process.env.FIREBASE_SERVICE_ACCOUNT_JSON?.trim();
  if (!serviceAccountJson) throw new Error('MISSING_FIREBASE_SERVICE_ACCOUNT_JSON');

  let accountJson: { project_id?: string; private_key?: string; client_email?: string };
  try {
    accountJson = JSON.parse(serviceAccountJson) as {
      project_id?: string;
      private_key?: string;
      client_email?: string;
    };
  } catch {
    throw new Error('INVALID_FIREBASE_SERVICE_ACCOUNT_JSON');
  }
  if (!accountJson.project_id || !accountJson.private_key || !accountJson.client_email) {
    throw new Error('INVALID_FIREBASE_SERVICE_ACCOUNT_JSON');
  }

  const account: ServiceAccount = {
    projectId: accountJson.project_id,
    privateKey: accountJson.private_key.replace(/\\n/g, '\n'),
    clientEmail: accountJson.client_email,
  };
  const appName = 'iutirla-suite';
  const existing = getApps().find((app) => app.name === appName);
  const app =
    existing ??
    initializeApp(
      {
        credential: cert(account),
        projectId: accountJson.project_id,
      },
      appName,
    );
  const databaseId = process.env.FIREBASE_DATABASE_ID?.trim();
  return databaseId ? getFirestore(app, databaseId) : getFirestore(app);
}
