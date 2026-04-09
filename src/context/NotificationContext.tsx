"use client";

import React, { createContext, useContext, useState, useEffect, useCallback } from 'react';
import { supabase } from '../lib/supabase';
import { useAuth } from './AuthContext';
import { Bell, CheckCircle2, Package, Truck, ChefHat, AlertCircle, Info } from 'lucide-react';

export interface Notification {
  id: string;
  orderId: string;
  title: string;
  message: string;
  status: string;
  timestamp: Date;
  isRead: boolean;
  type: 'success' | 'info' | 'warning';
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
}

const NotificationContext = createContext<NotificationContextType | undefined>(undefined);

const NOTIFICATION_SOUND_URL = 'https://assets.mixkit.co/active_storage/sfx/2869/2869-preview.mp3';

export function NotificationProvider({ children }: { children: React.ReactNode }) {
  const { user } = useAuth();
  const [notifications, setNotifications] = useState<Notification[]>([]);
  const [activeToast, setActiveToast] = useState<Notification | null>(null);
  const audioRef = React.useRef<HTMLAudioElement | null>(null);

  useEffect(() => {
    audioRef.current = new Audio(NOTIFICATION_SOUND_URL);
  }, []);

  const playSound = useCallback(() => {
    if (audioRef.current) {
      audioRef.current.play().catch(err => console.warn('Sound play failed:', err));
    }
  }, []);

  const addNotification = useCallback((notif: Omit<Notification, 'id' | 'timestamp' | 'isRead'>) => {
    const newNotif: Notification = {
      ...notif,
      id: Math.random().toString(36).substring(7),
      timestamp: new Date(),
      isRead: false,
    };

    setNotifications(prev => [newNotif, ...prev].slice(0, 20)); // Keep last 20
    setActiveToast(newNotif);
    playSound();

    // Auto-close toast after 5 seconds
    setTimeout(() => {
      setActiveToast(current => current?.id === newNotif.id ? null : current);
    }, 5000);
  }, [playSound]);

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

  useEffect(() => {
    if (!user) return;

    const channel = supabase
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
                return; // Don't notify for other status changes
            }

            addNotification({
              orderId: newOrder.id,
              title,
              message,
              status: newOrder.status,
              type
            });
          }
        }
      )
      .subscribe((status) => {
        if (status === 'CLOSED') {
          // Optional: Handle reconnection logic if needed, though Supabase handles most of it
          console.log('Realtime connection closed, retrying...');
        }
      });

    return () => {
      supabase.removeChannel(channel);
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
      closeToast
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
