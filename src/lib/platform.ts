/**
 * Platform Detection Utility for FlashBite
 * 
 * Detects whether the app is running inside Capacitor native shell
 * or in a regular web browser. Used to decide which APIs to use
 * (native vs web) throughout the app.
 */

import { Capacitor } from '@capacitor/core';

/**
 * Check if app is running as a native app (Android/iOS via Capacitor)
 * Returns true when running inside the Capacitor native shell.
 * Returns false when running in a regular browser (PWA mode).
 */
export function isNativePlatform(): boolean {
  return Capacitor.isNativePlatform();
}

/**
 * Get the current platform
 * @returns 'android' | 'ios' | 'web'
 */
export function getPlatform(): 'android' | 'ios' | 'web' {
  return Capacitor.getPlatform() as 'android' | 'ios' | 'web';
}

/**
 * Check if a specific Capacitor plugin is available
 * Useful for graceful degradation
 */
export function isPluginAvailable(pluginName: string): boolean {
  return Capacitor.isPluginAvailable(pluginName);
}
