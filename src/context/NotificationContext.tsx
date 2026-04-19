"use client";

import React, { createContext, useContext, useState, useEffect, useCallback, useRef } from 'react';
import { supabase } from '../lib/supabase';
import { useAuth } from './AuthContext';
import { showNativeNotification, getNotificationPermission } from '../lib/pushNotifications';
import { getFCMToken, onFCMMessage, sendFirebaseConfigToSW, isFirebaseConfigured } from '../lib/firebase';
import { isNativePlatform } from '../lib/platform';
import {
  initNativePush,
  setupNativeNotificationListeners,
  onNativeNotificationReceived,
  onNativeNotificationTapped,
  createNotificationChannels,
  removeAllNativeListeners,
} from '../lib/capacitorPush';

export interface Notification {
  id: string;
  orderId?: string;
  title: string;
  message: string;
  status: string;
  timestamp: Date;
  isRead: boolean;
  type: 'success' | 'info' | 'warning';
  category: 'order' | 'offer' | 'general';
}

interface NotificationContextType {
  notifications: Notification[];
  unreadCount: number;
  addNotification: (notification: Omit<Notification, 'id' | 'timestamp' | 'isRead'>) => void;
  markAsRead: (id: string) => void;
  markAllAsRead: () => void;
  clearNotifications: () => void;
  activeToast: Notification | null;
  closeToast: () => void;
  notificationPermission: NotificationPermission | 'unsupported';
  fcmEnabled: boolean;
}

const NotificationContext = createContext<NotificationContextType | undefined>(undefined);

const NOTIFICATION_SOUND_URL = 'https://assets.mixkit.co/active_storage/sfx/2869/2869-preview.mp3';

export function NotificationProvider({ children }: { children: React.ReactNode }) {
  const { user } = useAuth();
  const [notifications, setNotifications] = useState<Notification[]>([]);
  const [activeToast, setActiveToast] = useState<Notification | null>(null);
  const [notificationPermission, setNotificationPermission] = useState<NotificationPermission | 'unsupported'>(
    getNotificationPermission()
  );
  const [fcmEnabled, setFcmEnabled] = useState(false);
  const audioRef = useRef<HTMLAudioElement | null>(null);
  const fcmInitializedRef = useRef(false);
  const nativeInitializedRef = useRef(false);

  // Initialize audio
  useEffect(() => {
    audioRef.current = new Audio(NOTIFICATION_SOUND_URL);
  }, []);

  // Track permission changes (only on web)
  useEffect(() => {
    if (isNativePlatform()) return; // Native handles permissions differently
    const interval = setInterval(() => {
      const current = getNotificationPermission();
      setNotificationPermission(current);
    }, 2000);
    return () => clearInterval(interval);
  }, []);

  // ─── Capacitor Native Push Setup ───
  useEffect(() => {
    if (!isNativePlatform()) return;
    if (!user || nativeInitializedRef.current) return;

    async function setupNativePush() {
      try {
        // Create Android notification channels first
        await createNotificationChannels();

        // Initialize native push and get FCM token
        const token = await initNativePush();

        if (token) {
          // Save native FCM token to Supabase (same table as web tokens)
          const { error } = await supabase
            .from('push_subscriptions')
            .upsert(
              {
                user_id: user!.id,
                fcm_token: token,
                device_info: `native-${navigator.userAgent.substring(0, 150)}`,
                updated_at: new Date().toISOString(),
              },
              { onConflict: 'user_id,fcm_token' }
            );

          if (error) {
            console.warn('[FlashBite Native] Failed to save FCM token:', error.message);
          } else {
            console.info('[FlashBite Native] FCM token saved to Supabase ✅');
            setFcmEnabled(true);
          }
        }

        // Set up notification listeners
        setupNativeNotificationListeners();

        // Handle foreground notifications from FCM
        onNativeNotificationReceived((data) => {
          addNotification({
            orderId: data.orderId,
            title: data.title || 'FlashBite',
            message: data.body || 'New update!',
            status: data.status || 'INFO',
            type: data.type === 'warning' ? 'warning' : data.type === 'success' ? 'success' : 'info',
            category: (data.category as 'order' | 'offer' | 'general') || 'general',
          });
        });

        // Handle notification tap → navigate to order
        onNativeNotificationTapped((data) => {
          if (data.orderId) {
            // Navigate to order page
            window.location.hash = '';
            window.location.href = `/order/${data.orderId}`;
          }
        });

        nativeInitializedRef.current = true;
        setNotificationPermission('granted');
        console.info('[FlashBite Native] Push notifications fully initialized ✅');
      } catch (err) {
        console.warn('[FlashBite Native] Push setup failed:', err);
      }
    }

    setupNativePush();

    return () => {
      removeAllNativeListeners();
    };
  }, [user]);

  // ─── Web FCM Setup (existing code, only runs on web) ───
  useEffect(() => {
    if (isNativePlatform()) return; // Skip on native
    if (!user || fcmInitializedRef.current) return;
    if (notificationPermission !== 'granted') return;
    if (!isFirebaseConfigured) return;

    async function setupFCM() {
      try {
        // Send Firebase config to Service Worker for background messages
        await sendFirebaseConfigToSW();

        // Get FCM token
        const token = await getFCMToken();
        if (token) {
          // Save FCM token to Supabase
          const { error } = await supabase
            .from('push_subscriptions')
            .upsert(
              {
                user_id: user!.id,
                fcm_token: token,
                device_info: navigator.userAgent.substring(0, 200),
                updated_at: new Date().toISOString(),
              },
              { onConflict: 'user_id,fcm_token' }
            );

          if (error) {
            console.warn('[FlashBite] Failed to save FCM token:', error.message);
          } else {
            console.info('[FlashBite] FCM token saved to Supabase ✅');
            setFcmEnabled(true);
          }
        }

        // Listen for foreground FCM messages
        const unsubscribe = onFCMMessage((payload) => {
          const data = payload.data || {};
          const notification = payload.notification || {};

          addNotification({
            orderId: data.orderId,
            title: notification.title || data.title || 'FlashBite',
            message: notification.body || data.body || 'New update!',
            status: data.status || 'INFO',
            type: data.type === 'warning' ? 'warning' : data.type === 'success' ? 'success' : 'info',
            category: data.category || 'general',
          });
        });

        fcmInitializedRef.current = true;

        return unsubscribe;
      } catch (err) {
        console.warn('[FlashBite] FCM setup failed:', err);
      }
    }

    setupFCM();
  }, [user, notificationPermission]);

  const playSound = useCallback(() => {
    if (audioRef.current) {
      audioRef.current.currentTime = 0;
      audioRef.current.play().catch(err => console.warn('Sound play failed:', err));
    }
  }, []);

  const addNotification = useCallback((notif: Omit<Notification, 'id' | 'timestamp' | 'isRead'>) => {
    const newNotif: Notification = {
      ...notif,
      id: Math.random().toString(36).substring(2, 9) + Date.now().toString(36),
      timestamp: new Date(),
      isRead: false,
    };

    setNotifications(prev => [newNotif, ...prev].slice(0, 30)); // Keep last 30
    setActiveToast(newNotif);
    playSound();

    // ── Show Native OS Notification ──
    if (notificationPermission === 'granted') {
      const notifData: Record<string, any> = {
        type: notif.category || 'general',
      };
      if (notif.orderId) {
        notifData.orderId = notif.orderId;
      }

      showNativeNotification(notif.title, notif.message, {
        tag: notif.category === 'offer'
          ? 'flashbite-offer'
          : notif.orderId
            ? `flashbite-order-${notif.orderId}`
            : 'flashbite-general',
        data: notifData,
        requireInteraction: notif.category === 'order',
      });
    }

    // Auto-close toast after 5 seconds
    setTimeout(() => {
      setActiveToast(current => current?.id === newNotif.id ? null : current);
    }, 5000);
  }, [playSound, notificationPermission]);

  const markAsRead = (id: string) => {
    setNotifications(prev => prev.map(n => n.id === id ? { ...n, isRead: true } : n));
  };

  const markAllAsRead = () => {
    setNotifications(prev => prev.map(n => ({ ...n, isRead: true })));
  };

  const clearNotifications = () => {
    setNotifications([]);
  };

  const closeToast = () => setActiveToast(null);

  // ─── Supabase Realtime: Order Status Changes ───
  useEffect(() => {
    if (!user) return;

    const ordersChannel = supabase
      .channel(`user-notifications-${user.id}`)
      .on(
        'postgres_changes',
        {
          event: 'UPDATE',
          schema: 'public',
          table: 'orders',
          filter: `user_id=eq.${user.id}`,
        },
        (payload) => {
          const newOrder = payload.new;
          const oldOrder = payload.old;

          // Only notify if status actually changed
          if (newOrder.status !== oldOrder.status) {
            let title = '';
            let message = '';
            let type: 'success' | 'info' | 'warning' = 'info';

            switch (newOrder.status) {
              case 'ACCEPTED':
                title = 'Order Accepted 🍔';
                message = 'Restaurant has accepted your order and will start preparing soon.';
                type = 'success';
                break;
              case 'PREPARING':
                title = 'Preparing 🍳';
                message = 'Your delicious meal is being prepared right now!';
                type = 'info';
                break;
              case 'PREPARED':
                title = 'Food Ready! ✨';
                message = 'Your food is ready and waiting for the delivery partner.';
                type = 'success';
                break;
              case 'OUT_FOR_DELIVERY':
                title = 'Out for Delivery 🚚';
                message = 'Hang tight! Your order is on the way to your doorstep.';
                type = 'success';
                break;
              case 'DELIVERED':
                title = 'Order Delivered ✅';
                message = 'Enjoy your meal! Don\'t forget to rate us.';
                type = 'success';
                break;
              case 'REJECTED':
                title = 'Order Rejected ❌';
                message = 'Unfortunately, the restaurant cannot fulfill your order at this time.';
                type = 'warning';
                break;
              default:
                return;
            }

            addNotification({
              orderId: newOrder.id,
              title,
              message,
              status: newOrder.status,
              type,
              category: 'order',
            });
          }
        }
      )
      .subscribe((status) => {
        if (status === 'CLOSED') {
          console.log('[FlashBite] Orders realtime connection closed');
        }
      });

    return () => {
      supabase.removeChannel(ordersChannel);
    };
  }, [user, addNotification]);

  // ─── Supabase Realtime: New Offers (for ALL users) ───
  useEffect(() => {
    if (!user) return;

    const offersChannel = supabase
      .channel('new-offers-global')
      .on(
        'postgres_changes',
        {
          event: 'INSERT',
          schema: 'public',
          table: 'offers',
        },
        (payload) => {
          const newOffer = payload.new;

          // Only notify for active offers
          if (newOffer.is_active === false) return;

          const discountText = newOffer.discount_type === 'percentage'
            ? `${newOffer.value}% OFF`
            : `₹${newOffer.value} OFF`;

          addNotification({
            title: `New Offer! 🔥 ${discountText}`,
            message: newOffer.title + (newOffer.description ? ` - ${newOffer.description}` : '') + ` | Code: ${newOffer.coupon_code}`,
            status: 'NEW_OFFER',
            type: 'success',
            category: 'offer',
          });
        }
      )
      .subscribe((status) => {
        if (status === 'SUBSCRIBED') {
          console.log('[FlashBite] Offers realtime connected ✅');
        }
      });

    return () => {
      supabase.removeChannel(offersChannel);
    };
  }, [user, addNotification]);

  const unreadCount = notifications.filter(n => !n.isRead).length;

  return (
    <NotificationContext.Provider value={{
      notifications,
      unreadCount,
      addNotification,
      markAsRead,
      markAllAsRead,
      clearNotifications,
      activeToast,
      closeToast,
      notificationPermission,
      fcmEnabled,
    }}>
      {children}
    </NotificationContext.Provider>
  );
}

export function useNotifications() {
  const context = useContext(NotificationContext);
  if (context === undefined) {
    throw new Error('useNotifications must be used within a NotificationProvider');
  }
  return context;
}
