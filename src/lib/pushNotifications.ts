/**
 * Push Notification Utilities for FlashBite
 * Handles Notification API permission and showing native OS notifications
 * 
 * Now supports both:
 * - Web browser (Notification API + Service Worker)
 * - Native Capacitor (Local Notifications plugin)
 */

import { isNativePlatform } from './platform';
import { showNativeLocalNotification } from './capacitorPush';

// Check if browser supports notifications
export function isNotificationSupported(): boolean {
  if (isNativePlatform()) return true; // Native always supports
  return 'Notification' in window && 'serviceWorker' in navigator;
}

// Get current permission status
export function getNotificationPermission(): NotificationPermission | 'unsupported' {
  if (isNativePlatform()) return 'granted'; // Native handles its own permissions
  if (!('Notification' in window)) return 'unsupported';
  return Notification.permission;
}

// Request notification permission from the user
export async function requestNotificationPermission(): Promise<boolean> {
  // On native, permission is handled by Capacitor push plugin
  if (isNativePlatform()) return true;

  if (!('Notification' in window)) {
    console.warn('[FlashBite] This browser does not support notifications');
    return false;
  }

  if (Notification.permission === 'granted') {
    return true;
  }

  if (Notification.permission === 'denied') {
    console.warn('[FlashBite] Notification permission was denied by user');
    return false;
  }

  try {
    const permission = await Notification.requestPermission();
    return permission === 'granted';
  } catch (err) {
    console.error('[FlashBite] Error requesting notification permission:', err);
    return false;
  }
}

// Show a native OS notification via Service Worker (works better in background)
export async function showNativeNotification(
  title: string,
  body: string,
  options?: {
    icon?: string;
    tag?: string;
    data?: Record<string, any>;
    vibrate?: number[];
    requireInteraction?: boolean;
    image?: string;
  }
): Promise<void> {
  // ─── Native Capacitor: Use Local Notifications plugin ───
  if (isNativePlatform()) {
    await showNativeLocalNotification(title, body, options?.data);
    return;
  }

  // ─── Web Browser: Use Notification API + Service Worker ───
  if (Notification.permission !== 'granted') return;

  const defaultIcon = 'https://ui-avatars.com/api/?name=FB&background=FF5200&color=fff&size=192&font-size=0.5&bold=true';
  const defaultBadge = 'https://ui-avatars.com/api/?name=FB&background=FF5200&color=fff&size=72&font-size=0.5&bold=true';

  const notifOptions: NotificationOptions & { vibrate?: number[]; image?: string } = {
    body,
    icon: options?.icon || defaultIcon,
    badge: defaultBadge,
    vibrate: options?.vibrate || [200, 100, 200, 100, 200],
    tag: options?.tag || 'flashbite-' + Date.now(),
    data: options?.data || {},
    requireInteraction: options?.requireInteraction || false,
    silent: false,
    image: options?.image,
  };

  // Prefer Service Worker notification (better support for actions, images, etc.)
  if ('serviceWorker' in navigator) {
    try {
      const registration = await navigator.serviceWorker.ready;
      await registration.showNotification(title, notifOptions);
      return;
    } catch (err) {
      console.warn('[FlashBite] SW notification failed, using fallback:', err);
    }
  }

  // Fallback: basic Notification API
  try {
    new Notification(title, notifOptions);
  } catch (err) {
    console.warn('[FlashBite] Basic notification also failed:', err);
  }
}

// Send a message to the service worker (for when we need SW to show notification)
export async function postMessageToSW(message: Record<string, any>): Promise<void> {
  if (isNativePlatform()) return; // Not needed on native
  if (!('serviceWorker' in navigator)) return;

  try {
    const registration = await navigator.serviceWorker.ready;
    if (registration.active) {
      registration.active.postMessage(message);
    }
  } catch (err) {
    console.warn('[FlashBite] Failed to post message to SW:', err);
  }
}

// Check if the app has been dismissed by user (don't show again flag)
export function wasPermissionPromptDismissed(): boolean {
  return localStorage.getItem('flashbite_notif_prompt_dismissed') === 'true';
}

export function dismissPermissionPrompt(): void {
  localStorage.setItem('flashbite_notif_prompt_dismissed', 'true');
}

// Reset the dismissed flag (e.g., after 7 days)
export function shouldShowPermissionPromptAgain(): boolean {
  const dismissedAt = localStorage.getItem('flashbite_notif_prompt_dismissed_at');
  if (!dismissedAt) return true;

  const daysSinceDismissed = (Date.now() - parseInt(dismissedAt)) / (1000 * 60 * 60 * 24);
  return daysSinceDismissed > 7; // Show again after 7 days
}

export function setPromptDismissedAt(): void {
  localStorage.setItem('flashbite_notif_prompt_dismissed_at', Date.now().toString());
}
