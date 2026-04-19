/**
 * Capacitor Native Push Notifications for FlashBite
 * 
 * This module handles push notifications when the app is running
 * as a native Android/iOS app via Capacitor. Unlike the web PWA approach,
 * native push notifications work even when the app is completely killed
 * because they use the OS-level FCM/APNs service.
 * 
 * Flow:
 * 1. Request permission from user
 * 2. Register with FCM (Android) / APNs (iOS)
 * 3. Get native FCM token
 * 4. Save token to Supabase
 * 5. Receive notifications even when app is killed ✅
 */

import { PushNotifications } from '@capacitor/push-notifications';
import { LocalNotifications } from '@capacitor/local-notifications';
import { isNativePlatform } from './platform';

// Type for notification callback
type NotificationCallback = (data: {
  title: string;
  body: string;
  orderId?: string;
  type?: string;
  status?: string;
  category?: string;
}) => void;

// Store callbacks
let onNotificationReceivedCallback: NotificationCallback | null = null;
let onNotificationTappedCallback: ((data: Record<string, any>) => void) | null = null;

/**
 * Initialize native push notifications
 * Call this once after user login and permission is granted
 * @returns FCM token or null
 */
export async function initNativePush(): Promise<string | null> {
  if (!isNativePlatform()) {
    console.log('[FlashBite Native] Not a native platform, skipping native push init');
    return null;
  }

  try {
    // Check current permission status
    let permStatus = await PushNotifications.checkPermissions();

    if (permStatus.receive === 'prompt') {
      // Request permission
      permStatus = await PushNotifications.requestPermissions();
    }

    if (permStatus.receive !== 'granted') {
      console.warn('[FlashBite Native] Push notification permission denied');
      return null;
    }

    // Register with FCM/APNs
    await PushNotifications.register();

    // Wait for registration token
    return new Promise<string | null>((resolve) => {
      // Success: got token
      PushNotifications.addListener('registration', (token) => {
        console.info('[FlashBite Native] FCM Token obtained ✅:', token.value);
        resolve(token.value);
      });

      // Error: registration failed
      PushNotifications.addListener('registrationError', (error) => {
        console.error('[FlashBite Native] Registration error:', error);
        resolve(null);
      });

      // Timeout after 10 seconds
      setTimeout(() => {
        console.warn('[FlashBite Native] Token registration timed out');
        resolve(null);
      }, 10000);
    });
  } catch (err) {
    console.error('[FlashBite Native] Push init failed:', err);
    return null;
  }
}

/**
 * Set up notification listeners
 * These handle both foreground and background notification events
 */
export function setupNativeNotificationListeners(): void {
  if (!isNativePlatform()) return;

  // ─── Notification received while app is in FOREGROUND ───
  PushNotifications.addListener('pushNotificationReceived', (notification) => {
    console.info('[FlashBite Native] Foreground notification:', notification);

    const data = notification.data || {};

    if (onNotificationReceivedCallback) {
      onNotificationReceivedCallback({
        title: notification.title || data.title || 'FlashBite',
        body: notification.body || data.body || 'New update!',
        orderId: data.orderId,
        type: data.type,
        status: data.status,
        category: data.category,
      });
    }
  });

  // ─── Notification TAPPED (app opens from notification) ───
  // This works whether app was in background OR was completely killed
  PushNotifications.addListener('pushNotificationActionPerformed', (action) => {
    console.info('[FlashBite Native] Notification tapped:', action);

    const data = action.notification.data || {};

    if (onNotificationTappedCallback) {
      onNotificationTappedCallback(data);
    }
  });
}

/**
 * Register callback for when notification is received in foreground
 */
export function onNativeNotificationReceived(callback: NotificationCallback): void {
  onNotificationReceivedCallback = callback;
}

/**
 * Register callback for when user taps on a notification
 */
export function onNativeNotificationTapped(callback: (data: Record<string, any>) => void): void {
  onNotificationTappedCallback = callback;
}

/**
 * Show a local notification (for immediate display, e.g., from Supabase realtime)
 * This is used when we get data from Supabase realtime and want to show
 * a native notification even when the app is in foreground
 */
export async function showNativeLocalNotification(
  title: string,
  body: string,
  data?: Record<string, any>
): Promise<void> {
  if (!isNativePlatform()) return;

  try {
    // Request permission for local notifications
    const permStatus = await LocalNotifications.checkPermissions();
    if (permStatus.display !== 'granted') {
      await LocalNotifications.requestPermissions();
    }

    await LocalNotifications.schedule({
      notifications: [
        {
          id: Math.floor(Math.random() * 100000),
          title,
          body,
          extra: data || {},
          iconColor: '#FF5200',
          channelId: 'flashbite-orders',
        },
      ],
    });
  } catch (err) {
    console.warn('[FlashBite Native] Local notification failed:', err);
  }
}

/**
 * Create notification channels for Android
 * Android 8+ requires notification channels
 */
export async function createNotificationChannels(): Promise<void> {
  if (!isNativePlatform()) return;

  try {
    await LocalNotifications.createChannel({
      id: 'flashbite-orders',
      name: 'Order Updates',
      description: 'Notifications about your order status',
      importance: 5, // MAX importance
      visibility: 1, // PUBLIC
      vibration: true,
      lights: true,
      lightColor: '#FF5200',
    });

    await LocalNotifications.createChannel({
      id: 'flashbite-offers',
      name: 'Offers & Deals',
      description: 'New offers and promotional deals',
      importance: 3, // DEFAULT
      visibility: 1,
      vibration: true,
      lights: true,
      lightColor: '#FF5200',
    });

    await LocalNotifications.createChannel({
      id: 'flashbite-general',
      name: 'General',
      description: 'General app notifications',
      importance: 3,
      visibility: 1,
    });

    console.info('[FlashBite Native] Notification channels created ✅');
  } catch (err) {
    console.warn('[FlashBite Native] Channel creation failed:', err);
  }
}

/**
 * Remove all notification listeners (cleanup)
 */
export async function removeAllNativeListeners(): Promise<void> {
  if (!isNativePlatform()) return;
  await PushNotifications.removeAllListeners();
  onNotificationReceivedCallback = null;
  onNotificationTappedCallback = null;
}
