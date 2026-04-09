"use client";

import React, { useState, useEffect } from 'react';
import { Download } from 'lucide-react';
import { motion, AnimatePresence } from 'motion/react';

export function PWAInstallPrompt() {
  const [deferredPrompt, setDeferredPrompt] = useState<any>(null);
  const [isVisible, setIsVisible] = useState(false);
  const [isIOS, setIsIOS] = useState(false);

  useEffect(() => {
    // Check if it's iOS
    const isIOSDevice = /iPad|iPhone|iPod/.test(navigator.userAgent) && !(window as any).MSStream;
    setIsIOS(isIOSDevice);

    const handler = (e: any) => {
      e.preventDefault();
      setDeferredPrompt(e);
      setIsVisible(true);
    };

    window.addEventListener('beforeinstallprompt', handler);

    // If it's iOS and not already in standalone mode, show a different prompt
    if (isIOSDevice && !(window.navigator as any).standalone) {
      setIsVisible(true);
    }

    return () => {
      window.removeEventListener('beforeinstallprompt', handler);
    };
  }, []);

  const handleInstall = async () => {
    if (isIOS) {
      alert('To install on iPhone: Tap the "Share" icon below and select "Add to Home Screen" 📲');
      return;
    }

    if (!deferredPrompt) return;
    deferredPrompt.prompt();
    const { outcome } = await deferredPrompt.userChoice;
    if (outcome === 'accepted') setDeferredPrompt(null);
    setIsVisible(false);
  };

  return (
    <AnimatePresence>
      {isVisible && (
        <motion.button
          initial={{ opacity: 0, scale: 0.8 }}
          animate={{ opacity: 1, scale: 1 }}
          exit={{ opacity: 0, scale: 0.8 }}
          onClick={handleInstall}
          className="flex items-center gap-2 bg-brand-neon text-white px-3 py-2 sm:px-4 sm:py-2.5 rounded-2xl font-black text-[10px] sm:text-xs uppercase tracking-widest shadow-lg shadow-brand-neon/30 hover:scale-105 active:scale-95 transition-all"
        >
          <Download className="w-3 h-3 sm:w-4 sm:h-4" />
          <span>{isIOS ? 'How to Install' : 'Install App'}</span>
        </motion.button>
      )}
    </AnimatePresence>
  );
}
