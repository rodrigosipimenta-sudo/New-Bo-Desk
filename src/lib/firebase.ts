import { initializeApp } from 'firebase/app';
import { getAuth, GoogleAuthProvider, signInWithPopup, signInAnonymously } from 'firebase/auth';
import { getFirestore, initializeFirestore, doc, getDocFromServer, disableNetwork, enableNetwork, enableIndexedDbPersistence } from 'firebase/firestore';
import firebaseConfig from '../../firebase-applet-config.json';

const app = initializeApp(firebaseConfig);
export const db = initializeFirestore(app, {
  experimentalForceLongPolling: true,
}, firebaseConfig.firestoreDatabaseId);

// Enable Firestore local offline persistence to save quota reads
if (typeof window !== 'undefined') {
  enableIndexedDbPersistence(db).catch((err) => {
    if (err.code === 'failed-precondition') {
      console.warn("IndexedDB persistence failed-precondition (multiple tabs open)");
    } else if (err.code === 'unimplemented') {
      console.warn("IndexedDB persistence is unimplemented in this browser");
    } else {
      console.warn("Error enabling IndexedDB persistence:", err);
    }
  });
}

export const auth = getAuth(app);
export const googleProvider = new GoogleAuthProvider();

// Initialize Firebase Storage
import { getStorage } from 'firebase/storage';
export const storage = getStorage(app);

export const signInWithGoogle = () => signInWithPopup(auth, googleProvider);
export const signInAnon = () => signInAnonymously(auth);

export function isFirebaseQuotaError(error: unknown): boolean {
  if (!error) return false;
  const errMsg = error instanceof Error ? error.message : String(error);
  const errCode = (error as any)?.code || '';
  return (
    errCode === 'resource-exhausted' ||
    errCode === '8' ||
    errMsg.toLowerCase().includes('quota') ||
    errMsg.toLowerCase().includes('resource-exhausted') ||
    errMsg.toLowerCase().includes('resource_exhausted') ||
    errMsg.toLowerCase().includes('limit exceeded')
  );
}

export let isQuotaLimitReached = false;
if (typeof window !== 'undefined') {
  localStorage.removeItem('firestore_quota_reached');
  localStorage.removeItem('firestore_quota_date');
}


let onQuotaListener: ((reached: boolean) => void) | null = null;

export function registerQuotaListener(listener: (reached: boolean) => void) {
  onQuotaListener = listener;
  if (isQuotaLimitReached) {
    listener(true);
  } else {
    listener(false);
  }
}

export function triggerQuotaLimitReached() {
  if (!isQuotaLimitReached) {
    isQuotaLimitReached = true;
    const todayStr = new Date().toISOString().split('T')[0];
    if (typeof window !== 'undefined') {
      localStorage.setItem('firestore_quota_date', todayStr);
      localStorage.setItem('firestore_quota_reached', 'true');
    }
    if (onQuotaListener) {
      onQuotaListener(true);
    }
  }
}

export async function resetQuotaLimitReached() {
  isQuotaLimitReached = false;
  if (typeof window !== 'undefined') {
    localStorage.removeItem('firestore_quota_date');
    localStorage.removeItem('firestore_quota_reached');
  }
  if (onQuotaListener) {
    onQuotaListener(false);
  }
}

// Validation check
async function testConnection() {
  if (isQuotaLimitReached) return;
  try {
    await getDocFromServer(doc(db, 'test', 'connection'));
  } catch (error) {
    if (isFirebaseQuotaError(error)) {
      triggerQuotaLimitReached();
    } else if (error instanceof Error && error.message.includes('the client is offline')) {
      console.warn("Please check your Firebase configuration.");
    } else {
      console.warn("Firestore connection check info:", error);
    }
  }
}

// Delayed execution to allow enableIndexedDbPersistence to initialize first, avoiding race conditions
if (typeof window !== 'undefined') {
  setTimeout(() => {
    testConnection().catch((err) => {
      console.warn("testConnection uncaught error:", err);
    });
  }, 2000);
}


export enum OperationType {
  CREATE = 'create',
  UPDATE = 'update',
  DELETE = 'delete',
  LIST = 'list',
  GET = 'get',
  WRITE = 'write',
}

export interface FirestoreErrorInfo {
  error: string;
  operationType: OperationType;
  path: string | null;
  authInfo: {
    userId?: string | null;
    email?: string | null;
    emailVerified?: boolean | null;
    isAnonymous?: boolean | null;
    tenantId?: string | null;
    providerInfo?: {
      providerId?: string | null;
      email?: string | null;
    }[];
  }
}

export function handleFirestoreError(error: unknown, operationType: OperationType, path: string | null) {
  const errMsg = error instanceof Error ? error.message : String(error);
  
  if (isFirebaseQuotaError(error)) {
    triggerQuotaLimitReached();
    const friendlyQuotaMessage = "Erro de Limite de Uso Excedido (Quota Exceeded). O banco de dados gratuito do Firebase (Firestore Free Tier) atingiu o limite de operações permitidas para hoje (cotas de leituras/gravações diárias). Por favor, aguarde o reset diário da cota pelo Google ou realize o upgrade do Firebase para restabelecer imediatamente os serviços.";
    console.warn('Firestore Quota Warning: ', friendlyQuotaMessage, errMsg);
    
    // Crucial: do NOT throw during async subscribe callbacks (OperationType.LIST), which becomes an uncatchable exception.
    if (operationType === OperationType.LIST) {
      return friendlyQuotaMessage;
    }
    throw new Error(friendlyQuotaMessage);
  }

  const errInfo: FirestoreErrorInfo = {
    error: errMsg,
    authInfo: {
      userId: auth.currentUser?.uid,
      email: auth.currentUser?.email,
      emailVerified: auth.currentUser?.emailVerified,
      isAnonymous: auth.currentUser?.isAnonymous,
      tenantId: auth.currentUser?.tenantId,
      providerInfo: auth.currentUser?.providerData?.map(provider => ({
        providerId: provider.providerId,
        email: provider.email,
      })) || []
    },
    operationType,
    path
  };
  console.warn('Firestore Operation Warning: ', JSON.stringify(errInfo));
  
  if (operationType === OperationType.LIST) {
    return errMsg;
  }
  throw new Error(JSON.stringify(errInfo));
}
