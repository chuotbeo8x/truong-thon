import AsyncStorage from '@react-native-async-storage/async-storage';
import { getApps, initializeApp, type FirebaseApp } from 'firebase/app';
import * as FirebaseAuth from 'firebase/auth';
import { connectFirestoreEmulator, getFirestore, type Firestore } from 'firebase/firestore';
import { connectFunctionsEmulator, getFunctions, type Functions } from 'firebase/functions';
import { connectStorageEmulator, getStorage, type FirebaseStorage } from 'firebase/storage';
import { Platform } from 'react-native';

import { readEnv, type FirebaseEnv } from './env';

export interface FirebaseClient {
  app: FirebaseApp;
  auth: FirebaseAuth.Auth;
  db: Firestore;
  functions: Functions;
  storage: FirebaseStorage;
  env: FirebaseEnv;
}

let cached: FirebaseClient | null | undefined;
let emulatorsConnected = false;

function createAuth(app: FirebaseApp): FirebaseAuth.Auth {
  if (Platform.OS === 'web') {
    return FirebaseAuth.getAuth(app);
  }
  const rnPersistence = (
    FirebaseAuth as unknown as {
      getReactNativePersistence?: (storage: unknown) => FirebaseAuth.Persistence;
    }
  ).getReactNativePersistence;

  if (rnPersistence) {
    try {
      return FirebaseAuth.initializeAuth(app, { persistence: rnPersistence(AsyncStorage) });
    } catch {
      return FirebaseAuth.getAuth(app);
    }
  }
  return FirebaseAuth.getAuth(app);
}

/** Lazy Firebase client configured from EXPO_PUBLIC_FIREBASE_* env vars, or null in Demo mode. */
export function getFirebase(): FirebaseClient | null {
  if (cached !== undefined) return cached;
  const env = readEnv();
  if (!env) {
    cached = null;
    return null;
  }

  const existing = getApps()[0];
  const app =
    existing ??
    initializeApp({
      apiKey: env.apiKey,
      authDomain: env.authDomain,
      projectId: env.projectId,
      storageBucket: env.storageBucket,
      messagingSenderId: env.messagingSenderId,
      appId: env.appId,
    });

  const auth = createAuth(app);
  const db = getFirestore(app);
  const functions = getFunctions(app, 'asia-southeast1');
  const storage = getStorage(app);

  if (env.useEmulator && !emulatorsConnected) {
    emulatorsConnected = true;
    const host =
      Platform.OS === 'web' && typeof window !== 'undefined' && window.location.hostname === 'localhost'
        ? 'localhost'
        : '127.0.0.1';
    FirebaseAuth.connectAuthEmulator(auth, `http://${host}:9099`, { disableWarnings: true });
    connectFirestoreEmulator(db, host, 8080);
    connectFunctionsEmulator(functions, host, 5001);
    connectStorageEmulator(storage, host, 9199);
  }

  cached = { app, auth, db, functions, storage, env };
  return cached;
}
