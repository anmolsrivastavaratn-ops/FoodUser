"use client";

import React, { useState, useRef, useEffect } from 'react';
import { motion, AnimatePresence } from 'motion/react';
import { Bell, CheckCircle2, ChefHat, Truck, AlertCircle, Info, Trash2, Check } from 'lucide-react';
import { useNotifications } from '../context/NotificationContext';
import { useNavigate } from 'react-router-dom';
import { formatDistanceToNow } from 'date-fns';

export function NotificationBell() {
  const [isOpen, setIsOpen] = useState(false);
  const { notifications, unreadCount, markAsRead, markAllAsRead, clearNotifications } = useNotifications();
  const dropdownRef = useRef<HTMLDivElement>(null);
  const navigate = useNavigate();

  useEffect(() => {
    const handleClickOutside = (event: MouseEvent) => {
      if (dropdownRef.current && !dropdownRef.current.contains(event.target as Node)) {
        setIsOpen(false);
      }
    };
    document.addEventListener('mousedown', handleClickOutside);
    return () => document.removeEventListener('mousedown', handleClickOutside);
  }, []);

  const getIcon = (status: string) => {
    switch (status) {
      case 'ACCEPTED': return <CheckCircle2 className="w-4 h-4 text-green-500" />;
      case 'PREPARING': return <ChefHat className="w-4 h-4 text-orange-500" />;
      case 'PREPARED': return <CheckCircle2 className="w-4 h-4 text-emerald-500" />;
      case 'OUT_FOR_DELIVERY': return <Truck className="w-4 h-4 text-blue-500" />;
      case 'DELIVERED': return <CheckCircle2 className="w-4 h-4 text-green-600" />;
      case 'REJECTED': return <AlertCircle className="w-4 h-4 text-red-500" />;
      case 'NEW_OFFER': return <Bell className="w-4 h-4 text-orange-500" />;
      default: return <Info className="w-4 h-4 text-brand-neon" />;
    }
  };

  return (
    <div className="relative" ref={dropdownRef}>
      <button
        onClick={() => setIsOpen(!isOpen)}
        className="relative p-2 sm:p-3 hover:bg-gray-50 rounded-2xl transition-all group"
      >
        <Bell className={`w-5 h-5 sm:w-6 sm:h-6 transition-colors ${isOpen ? 'text-brand-neon' : 'text-gray-600 group-hover:text-brand-neon'}`} />
        {unreadCount > 0 && (
          <span className="absolute top-1.5 right-1.5 sm:top-2 sm:right-2 bg-brand-red text-white text-[8px] sm:text-[10px] font-black w-4 h-4 sm:w-5 sm:h-5 flex items-center justify-center rounded-full border-2 border-white shadow-lg animate-pulse">
            {unreadCount}
          </span>
        )}
      </button>

      <AnimatePresence>
        {isOpen && (
          <motion.div
            initial={{ opacity: 0, y: 10, scale: 0.95 }}
            animate={{ opacity: 1, y: 0, scale: 1 }}
            exit={{ opacity: 0, y: 10, scale: 0.95 }}
            className="absolute right-0 mt-2 w-80 sm:w-96 bg-white rounded-3xl shadow-[0_20px_50px_rgba(0,0,0,0.15)] border border-gray-100 z-[60] overflow-hidden"
          >
            <div className="p-4 border-b border-gray-50 flex items-center justify-between bg-gray-50/50">
              <h3 className="text-sm font-black uppercase tracking-widest text-gray-900">Notifications</h3>
              <div className="flex gap-2">
                {unreadCount > 0 && (
                  <button 
                    onClick={markAllAsRead}
                    className="p-1.5 hover:bg-white rounded-lg text-brand-neon transition-colors"
                    title="Mark all as read"
                  >
                    <Check className="w-4 h-4" />
                  </button>
                )}
                {notifications.length > 0 && (
                  <button 
                    onClick={clearNotifications}
                    className="p-1.5 hover:bg-white rounded-lg text-red-400 transition-colors"
                    title="Clear all"
                  >
                    <Trash2 className="w-4 h-4" />
                  </button>
                )}
              </div>
            </div>

            <div className="max-h-[400px] overflow-y-auto">
              {notifications.length === 0 ? (
                <div className="p-12 text-center">
                  <div className="bg-gray-50 w-12 h-12 rounded-2xl flex items-center justify-center mx-auto mb-4">
                    <Bell className="w-6 h-6 text-gray-300" />
                  </div>
                  <p className="text-sm font-bold text-gray-400 uppercase tracking-widest">No notifications yet</p>
                </div>
              ) : (
                <div className="divide-y divide-gray-50">
                  {notifications.map((notif) => (
                    <div
                      key={notif.id}
                      onClick={() => {
                        markAsRead(notif.id);
                        if (notif.orderId) {
                          navigate(`/order/${notif.orderId}`);
                        } else {
                          navigate('/');
                        }
                        setIsOpen(false);
                      }}
                      className={`p-4 flex gap-4 cursor-pointer transition-colors hover:bg-gray-50 ${!notif.isRead ? 'bg-brand-neon/5' : ''}`}
                    >
                      <div className={`p-2 rounded-xl shrink-0 h-fit ${!notif.isRead ? 'bg-white shadow-sm' : 'bg-gray-50'}`}>
                        {getIcon(notif.status)}
                      </div>
                      <div className="flex-1 min-w-0">
                        <div className="flex items-start justify-between gap-2">
                          <p className={`text-xs font-black uppercase tracking-tight ${!notif.isRead ? 'text-gray-900' : 'text-gray-500'}`}>
                            {notif.title}
                          </p>
                          <span className="text-[10px] font-bold text-gray-400 whitespace-nowrap">
                            {formatDistanceToNow(notif.timestamp, { addSuffix: true })}
                          </span>
                        </div>
                        <p className={`text-xs mt-1 leading-relaxed ${!notif.isRead ? 'text-gray-700 font-medium' : 'text-gray-400'}`}>
                          {notif.message}
                        </p>
                      </div>
                    </div>
                  ))}
                </div>
              )}
            </div>

            {notifications.length > 0 && (
              <div className="p-3 bg-gray-50/50 border-t border-gray-50 text-center">
                <button 
                  onClick={() => setIsOpen(false)}
                  className="text-[10px] font-black uppercase tracking-[0.2em] text-gray-400 hover:text-brand-neon transition-colors"
                >
                  Close Panel
                </button>
              </div>
            )}
          </motion.div>
        )}
      </AnimatePresence>
    </div>
  );
}
