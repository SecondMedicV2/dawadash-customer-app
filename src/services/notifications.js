// Firebase is used ONLY for FCM Push notifications & Crashlytics telemetry in Customer App.
// Never initializes Firebase Auth or Firestore.

import { customerApi } from '../apiClient.js';

export async function registerCustomerPushToken() {
  try {
    const appModule = await import('firebase/app');
    const messagingModule = await import('firebase/messaging').catch(() => null);
    if (!messagingModule || typeof window === 'undefined') return null;

    const apiKey = typeof process !== 'undefined' ? process.env?.EXPO_PUBLIC_FIREBASE_API_KEY : undefined;
    const projectId = typeof process !== 'undefined' ? process.env?.EXPO_PUBLIC_FIREBASE_PROJECT_ID : undefined;
    const appId = typeof process !== 'undefined' ? process.env?.EXPO_PUBLIC_FIREBASE_APP_ID : undefined;
    const messagingSenderId = typeof process !== 'undefined' ? process.env?.EXPO_PUBLIC_FIREBASE_MESSAGING_SENDER_ID : undefined;
    const vapidKey = typeof process !== 'undefined' ? process.env?.EXPO_PUBLIC_FIREBASE_VAPID_KEY : undefined;
    if (!apiKey || !projectId || !appId || !vapidKey) return null;

    const app = appModule.getApps().length === 0
      ? appModule.initializeApp({ apiKey, projectId, appId, messagingSenderId })
      : appModule.getApp();

    if (typeof messagingModule.isSupported === 'function' && !(await messagingModule.isSupported())) {
      return null;
    }

    const messaging = messagingModule.getMessaging(app);
    const fcmToken = await messagingModule.getToken(messaging, { vapidKey });
    if (fcmToken) {
      await customerApi.registerDeviceToken({ fcmToken, platform: 'web', appKind: 'customer' }).catch(() => {});
    }
    return fcmToken || null;
  } catch {
    return null;
  }
}

export async function recordCrashlyticsError(error, context = {}) {
  try {
    // Native builds wire @react-native-firebase/crashlytics when present
    const crashlytics = await import('@react-native-firebase/crashlytics').catch(() => null);
    if (crashlytics?.default) {
      const instance = crashlytics.default();
      for (const [k, v] of Object.entries(context || {})) {
        instance.setAttribute(k, String(v));
      }
      instance.recordError(error instanceof Error ? error : new Error(String(error)));
    }
  } catch {
    // Non-fatal telemetry fallback
  }
}
