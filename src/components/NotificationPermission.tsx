"use client";

import React, { useState, useEffect } from 'react';
import { motion, AnimatePresence } from 'motion/react';
import { Bell, BellRing, X, Zap, Package, Flame, CheckCircle2 } from 'lucide-react';
import {
  isNotificationSupported,
  getNotificationPermission,
  requestNotificationPermission,
  wasPermissionPromptDismissed,
  dismissPermissionPrompt,
  shouldShowPermissionPromptAgain,
  setPromptDismissedAt,
} from '../lib/pushNotifications';
import { useAuth } from '../context/AuthContext';

export function NotificationPermission() {
  const { user } = useAuth();
  const [showPrompt, setShowPrompt] = useState(false);
  const [permissionGranted, setPermissionGranted] = useState(false);
  const [isRequesting, setIsRequesting] = useState(false);

  useEffect(() => {
    // Only show for logged-in users
    if (!user) return;

    // Don't show if browser doesn't support notifications
    if (!isNotificationSupported()) return;

    // Don't show if already granted
    const currentPermission = getNotificationPermission();
    if (currentPermission === 'granted') return;

    // Don't show if denied (can't ask again)
    if (currentPermission === 'denied') return;

    // Don't show if user dismissed and hasn't been 7 days
    if (wasPermissionPromptDismissed() && !shouldShowPermissionPromptAgain()) return;

    // Show prompt after 3 seconds
    const timer = setTimeout(() => {
      setShowPrompt(true);
    }, 3000);

    return () => clearTimeout(timer);
  }, [user]);

  const handleEnable = async () => {
    setIsRequesting(true);
    try {
      const granted = await requestNotificationPermission();
      if (granted) {
        setPermissionGranted(true);
        // Show success for 2 seconds then hide
        setTimeout(() => {
          setShowPrompt(false);
        }, 2000);
      } else {
        // User denied, dismiss prompt
        handleDismiss();
      }
    } catch (err) {
      console.error('Permission request failed:', err);
      handleDismiss();
    } finally {
      setIsRequesting(false);
    }
  };

  const handleDismiss = () => {
    dismissPermissionPrompt();
    setPromptDismissedAt();
    setShowPrompt(false);
  };

  return (
    <AnimatePresence>
      {showPrompt && (
        <>
          {/* Backdrop */}
          <motion.div
            initial={{ opacity: 0 }}
            animate={{ opacity: 1 }}
            exit={{ opacity: 0 }}
            className="fixed inset-0 bg-black/40 backdrop-blur-sm z-[200]"
            onClick={handleDismiss}
          />

          {/* Modal */}
          <motion.div
            initial={{ opacity: 0, scale: 0.85, y: 50 }}
            animate={{ opacity: 1, scale: 1, y: 0 }}
            exit={{ opacity: 0, scale: 0.85, y: 50 }}
            transition={{ type: 'spring', damping: 22, stiffness: 300 }}
            className="fixed bottom-6 left-1/2 -translate-x-1/2 w-[calc(100%-2rem)] max-w-md z-[201]"
          >
            <div className="bg-white rounded-3xl shadow-[0_25px_60px_rgba(0,0,0,0.25)] border border-gray-100 overflow-hidden">
              {!permissionGranted ? (
                <>
                  {/* Header with gradient */}
                  <div className="bg-gradient-to-br from-brand-neon via-orange-500 to-orange-600 p-6 relative overflow-hidden">
                    {/* Decorative blobs */}
                    <div className="absolute -top-10 -right-10 w-32 h-32 bg-white/10 rounded-full blur-2xl" />
                    <div className="absolute -bottom-10 -left-10 w-24 h-24 bg-white/10 rounded-full blur-2xl" />
                    
                    {/* Close button */}
                    <button
                      onClick={handleDismiss}
                      className="absolute top-3 right-3 p-2 hover:bg-white/20 rounded-xl transition-colors text-white/70 hover:text-white"
                    >
                      <X className="w-4 h-4" />
                    </button>

                    {/* Animated bell */}
                    <div className="flex justify-center mb-4">
                      <motion.div
                        animate={{ 
                          rotate: [0, -15, 15, -10, 10, -5, 5, 0],
                        }}
                        transition={{ 
                          duration: 1.5, 
                          repeat: Infinity, 
                          repeatDelay: 2,
                          ease: "easeInOut" 
                        }}
                        className="bg-white/20 backdrop-blur-xl p-5 rounded-3xl border border-white/30 shadow-xl"
                      >
                        <BellRing className="w-10 h-10 text-white" />
                      </motion.div>
                    </div>

                    <h3 className="text-xl font-black text-white text-center italic tracking-tight uppercase">
                      Never Miss a <span className="text-yellow-200">Bite!</span>
                    </h3>
                    <p className="text-white/80 text-center text-sm font-medium mt-2">
                      Get instant notifications for your orders & exclusive deals
                    </p>
                  </div>

                  {/* Benefits list */}
                  <div className="p-5 space-y-3">
                    <div className="flex items-center gap-3 p-3 bg-green-50 rounded-2xl border border-green-100">
                      <div className="bg-green-100 p-2 rounded-xl shrink-0">
                        <Package className="w-4 h-4 text-green-600" />
                      </div>
                      <div>
                        <p className="text-xs font-bold text-gray-800">Order Updates</p>
                        <p className="text-[10px] text-gray-500">Accepted, preparing, on the way, delivered</p>
                      </div>
                    </div>

                    <div className="flex items-center gap-3 p-3 bg-orange-50 rounded-2xl border border-orange-100">
                      <div className="bg-orange-100 p-2 rounded-xl shrink-0">
                        <Flame className="w-4 h-4 text-orange-600" />
                      </div>
                      <div>
                        <p className="text-xs font-bold text-gray-800">Exclusive Offers</p>
                        <p className="text-[10px] text-gray-500">Flash deals & discount coupons</p>
                      </div>
                    </div>

                    <div className="flex items-center gap-3 p-3 bg-blue-50 rounded-2xl border border-blue-100">
                      <div className="bg-blue-100 p-2 rounded-xl shrink-0">
                        <Zap className="w-4 h-4 text-blue-600" />
                      </div>
                      <div>
                        <p className="text-xs font-bold text-gray-800">Real-time Alerts</p>
                        <p className="text-[10px] text-gray-500">Even when this tab is closed</p>
                      </div>
                    </div>
                  </div>

                  {/* Buttons */}
                  <div className="px-5 pb-5 space-y-2">
                    <button
                      onClick={handleEnable}
                      disabled={isRequesting}
                      className="w-full bg-gradient-to-r from-brand-neon to-orange-500 text-white py-4 rounded-2xl font-black uppercase tracking-wider text-sm shadow-lg shadow-brand-neon/30 hover:shadow-xl hover:shadow-brand-neon/40 hover:scale-[1.02] active:scale-[0.98] transition-all disabled:opacity-50 flex items-center justify-center gap-2"
                    >
                      {isRequesting ? (
                        <>
                          <div className="w-5 h-5 border-2 border-white/30 border-t-white rounded-full animate-spin" />
                          Enabling...
                        </>
                      ) : (
                        <>
                          <Bell className="w-5 h-5" />
                          Enable Notifications
                        </>
                      )}
                    </button>
                    <button
                      onClick={handleDismiss}
                      className="w-full text-gray-400 py-3 rounded-2xl font-bold text-xs uppercase tracking-widest hover:text-gray-600 hover:bg-gray-50 transition-all"
                    >
                      Not Now
                    </button>
                  </div>
                </>
              ) : (
                /* Success State */
                <div className="p-8 text-center">
                  <motion.div
                    initial={{ scale: 0 }}
                    animate={{ scale: 1 }}
                    transition={{ type: 'spring', damping: 10, stiffness: 200 }}
                    className="bg-green-100 p-5 rounded-3xl inline-flex mb-4"
                  >
                    <CheckCircle2 className="w-10 h-10 text-green-600" />
                  </motion.div>
                  <h3 className="text-lg font-black text-gray-900 uppercase tracking-tight">
                    You're All Set! 🎉
                  </h3>
                  <p className="text-sm text-gray-500 mt-1">
                    You'll now receive notifications for orders & offers
                  </p>
                </div>
              )}
            </div>
          </motion.div>
        </>
      )}
    </AnimatePresence>
  );
}
