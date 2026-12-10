import type { AssistantArea } from './assistantArea';
import { getFirestoreDatabase } from './firestore';

const WORKSPACE_PREFERENCES_COLLECTION = 'workspacePreferences';

export async function getAssistantAreaPreference(email: string): Promise<unknown> {
  const snapshot = await getFirestoreDatabase()
    .collection(WORKSPACE_PREFERENCES_COLLECTION)
    .doc(email.trim().toLowerCase())
    .get();
  return snapshot.data()?.assistantArea;
}

export async function setAssistantAreaPreference(
  email: string,
  assistantArea: AssistantArea,
): Promise<void> {
  await getFirestoreDatabase()
    .collection(WORKSPACE_PREFERENCES_COLLECTION)
    .doc(email.trim().toLowerCase())
    .set(
      {
        assistantArea,
        updatedAt: new Date().toISOString(),
      },
      { merge: true },
    );
}
