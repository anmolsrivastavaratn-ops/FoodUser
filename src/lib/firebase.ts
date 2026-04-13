/**
 * Firebase Cloud Messaging (FCM) Setup for FlashBite
 * 
 * This file initializes Firebase and provides FCM token management.
 * To enable FCM, add your Firebase config to the .env file.
 * See FIREBASE_SETUP.md for instructions.
 */

import { initializeApp, FirebaseApp } from 'firebase/app';
import { getMessaging, getToken, onMessage, Messaging, isSupported } from 'firebase/messaging';

// Firebase config from environment variables
const firebaseConfig = {
  apiKey: (import.meta as any).env.VITE_FIREBASE_API_KEY,
  authDomain: (import.meta as any).env.VITE_FIREBASE_AUTH_DOMAIN,
  projectId: (import.meta as any).env.VITE_FIREBASE_PROJECT_ID,
  storageBucket: (import.meta as any).env.VITE_FIREBASE_STORAGE_BUCKET,
  messagingSenderId: (import.meta as any).env.VITE_FIREBASE_MESSAGING_SENDER_ID,
  appId: (import.meta as any).env.VITE_FIREBASE_APP_ID,
};

// VAPID key for web push (get from Firebase Console → Project Settings → Cloud Messaging → Web Push Certificates)
const VAPID_KEY = (import.meta as any).env.VITE_FIREBASE_VAPID_KEY;

// Check if Firebase is properly configured
export const isFirebaseConfigured = !!(
  firebaseConfig.apiKey &&
  firebaseConfig.projectId &&
  firebaseConfig.messagingSenderId &&
  firebaseConfig.appId &&
  firebaseConfig.apiKey !== 'YOUR_API_KEY'
);

let app: FirebaseApp | null = null;
let messaging: Messaging | null = null;

// Initialize Firebase (only if configured)
async function initFirebase(): Promise<boolean> {
  if (!isFirebaseConfigured) {
    console.info('[FlashBite FCM] Firebase not configured. Native notifications will still work. See FIREBASE_SETUP.md for FCM setup.');
    return false;
  }

  try {
    const supported = await isSupported();
    if (!supported) {
      console.warn('[FlashBite FCM] Firebase Messaging is not supported in this browser');
      return false;
    }

    app = initializeApp(firebaseConfig);
    messaging = getMessaging(app);
    console.info('[FlashBite FCM] Firebase initialized successfully ✅');
    return true;
  } catch (err) {
    console.error('[FlashBite FCM] Firebase initialization failed:', err);
    return false;
  }
}

// Get FCM token for push notifications
export async function getFCMToken(): Promise<string | null> {
  if (!messaging) {
    const initialized = await initFirebase();
    if (!initialized || !messaging) return null;
  }

  try {
    // Register the service worker for FCM
    const swRegistration = await navigator.serviceWorker.ready;

    const token = await getToken(messaging, {
      vapidKey: VAPID_KEY,
      serviceWorkerRegistration: swRegistration,
    });

    if (token) {
      console.info('[FlashBite FCM] Token obtained ✅');
      return token;
    } else {
      console.warn('[FlashBite FCM] No token available. Request permission first.');
      return null;
    }
  } catch (err) {
    console.error('[FlashBite FCM] Error getting FCM token:', err);
    return null;
  }
}

// Listen for foreground FCM messages
export function onFCMMessage(callback: (payload: any) => void): (() => void) | null {
  if (!messaging) {
    console.warn('[FlashBite FCM] Messaging not initialized, cannot listen for messages');
    return null;
  }

  const unsubscribe = onMessage(messaging, (payload) => {
    console.info('[FlashBite FCM] Foreground message received:', payload);
    callback(payload);
  });

  return unsubscribe;
}

// Send Firebase config to the service worker (for background messages)
export async function sendFirebaseConfigToSW(): Promise<void> {
  if (!isFirebaseConfigured) return;

  try {
    const registration = await navigator.serviceWorker.ready;
    if (registration.active) {
      registration.active.postMessage({
        type: 'FIREBASE_CONFIG',
        config: firebaseConfig,
      });
    }
  } catch (err) {
    console.warn('[FlashBite FCM] Failed to send config to SW:', err);
  }
}

export { initFirebase };
