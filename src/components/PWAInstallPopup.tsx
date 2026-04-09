"use client";

import React, { useState, useEffect } from 'react';
import { Download, X, Zap, Share } from 'lucide-react';
import { motion, AnimatePresence } from 'motion/react';
import { Logo } from './Logo';

export function PWAInstallPopup() {
  const [deferredPrompt, setDeferredPrompt] = useState<any>(null);
  const [isVisible, setIsVisible] = useState(false);
  const [isIOS, setIsIOS] = useState(false);

  useEffect(() => {
    // Check if it's iOS
    const isIOSDevice = /iPad|iPhone|iPod/.test(navigator.userAgent) && !(window as any).MSStream;
    setIsIOS(isIOSDevice);

    // Check if already installed
    const isStandalone = window.matchMedia('(display-mode: standalone)').matches || (window.navigator as any).standalone;
    if (isStandalone) return;

    // Check if in iframe
    const isInIframe = window.self !== window.top;

    const handler = (e: any) => {
      e.preventDefault();
      setDeferredPrompt(e);
      // Show popup after a short delay for better UX
      setTimeout(() => setIsVisible(true), 2000);
    };

    window.addEventListener('beforeinstallprompt', handler);

    // Fallback: Show popup after 6 seconds if it hasn't appeared yet
    // This helps on browsers where the event might be delayed or blocked (like in iframes)
    const timer = setTimeout(() => {
      if (!isStandalone) {
        setIsVisible(true);
      }
    }, 6000);

    return () => {
      window.removeEventListener('beforeinstallprompt', handler);
      clearTimeout(timer);
    };
  }, []);

  const handleInstall = async () => {
    // If in iframe, tell them to open in new tab
    if (window.self !== window.top) {
      alert('Installation prompts don\'t work inside previews. Please click the "Open in New Tab" icon at the top right of the preview to install the app! ↗️');
      return;
    }

    if (isIOS) {
      alert('To install on iPhone: Tap the "Share" icon in Safari and select "Add to Home Screen" 📲');
      return;
    }

    if (!deferredPrompt) {
      alert('To install: Click the three dots (menu) in your browser and select "Install App" or "Add to Home Screen" 📲');
      return;
    }

    deferredPrompt.prompt();
    const { outcome } = await deferredPrompt.userChoice;
    if (outcome === 'accepted') {
      setDeferredPrompt(null);
      setIsVisible(false);
    }
  };

  return (
    <AnimatePresence>
      {isVisible && (
        <motion.div
          initial={{ y: 100, opacity: 0 }}
          animate={{ y: 0, opacity: 1 }}
          exit={{ y: 100, opacity: 0 }}
          className="fixed bottom-6 left-4 right-4 z-[100] md:left-auto md:right-6 md:w-96"
        >
          <div className="bg-white rounded-[2.5rem] shadow-[0_20px_60px_rgba(0,0,0,0.2)] border border-gray-100 p-6 relative overflow-hidden">
            {/* Background Glow */}
            <div className="absolute -top-24 -right-24 w-48 h-48 bg-brand-neon/10 rounded-full blur-3xl" />
            
            <button 
              onClick={() => setIsVisible(false)}
              className="absolute top-4 right-4 p-2 hover:bg-gray-50 rounded-full transition-colors text-gray-400"
            >
              <X className="w-5 h-5" />
            </button>

            <div className="flex items-center gap-4 mb-6">
              <Logo iconOnly size="md" />
              <div>
                <h3 className="text-lg font-black italic tracking-tighter uppercase leading-none">
                  INSTALL <span className="text-brand-neon">FLASHBITE</span>
                </h3>
                <p className="text-xs font-bold text-gray-400 uppercase tracking-widest mt-1">Your Local App</p>
              </div>
            </div>

            <p className="text-sm text-gray-600 font-medium leading-relaxed mb-6">
              {isIOS 
                ? 'Install FlashBite on your iPhone for quick access and real-time order updates!' 
                : 'Get the full FlashBite experience! Install our app on your home screen for lightning-fast ordering.'}
            </p>

            {isIOS ? (
              <div className="space-y-4">
                <div className="bg-gray-50 p-4 rounded-2xl border border-gray-100">
                  <div className="flex items-center gap-3 mb-2">
                    <div className="w-6 h-6 bg-white rounded-lg flex items-center justify-center shadow-sm">
                      <Share className="w-3.5 h-3.5 text-blue-500" />
                    </div>
                    <p className="text-xs font-black uppercase tracking-tight text-gray-900">Step 1</p>
                  </div>
                  <p className="text-xs text-gray-500 font-medium">Tap the <span className="font-bold text-gray-900">Share</span> button in Safari</p>
                </div>
                <div className="bg-gray-50 p-4 rounded-2xl border border-gray-100">
                  <div className="flex items-center gap-3 mb-2">
                    <div className="w-6 h-6 bg-white rounded-lg flex items-center justify-center shadow-sm text-[10px] font-black">
                      +
                    </div>
                    <p className="text-xs font-black uppercase tracking-tight text-gray-900">Step 2</p>
                  </div>
                  <p className="text-xs text-gray-500 font-medium">Select <span className="font-bold text-gray-900">"Add to Home Screen"</span></p>
                </div>
              </div>
            ) : (
              <button
                onClick={handleInstall}
                className="w-full bg-brand-neon text-white py-4 rounded-2xl font-black uppercase tracking-[0.2em] text-sm shadow-xl shadow-brand-neon/30 hover:scale-[1.02] active:scale-[0.98] transition-all flex items-center justify-center gap-3"
              >
                <Download className="w-5 h-5" />
                Install Now
              </button>
            )}
          </div>
        </motion.div>
      )}
    </AnimatePresence>
  );
}
