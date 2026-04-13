"use client";

import React from 'react';
import { motion, AnimatePresence } from 'motion/react';
import { X, Bell, CheckCircle2, Info, AlertCircle, ChefHat, Truck } from 'lucide-react';
import { useNotifications } from '../context/NotificationContext';
import { useNavigate } from 'react-router-dom';

export function NotificationToast() {
  const { activeToast, closeToast } = useNotifications();
  const navigate = useNavigate();

  const getIcon = (status: string) => {
    switch (status) {
      case 'ACCEPTED': return <CheckCircle2 className="w-5 h-5 text-green-500" />;
      case 'PREPARING': return <ChefHat className="w-5 h-5 text-orange-500" />;
      case 'PREPARED': return <CheckCircle2 className="w-5 h-5 text-emerald-500" />;
      case 'OUT_FOR_DELIVERY': return <Truck className="w-5 h-5 text-blue-500" />;
      case 'DELIVERED': return <CheckCircle2 className="w-5 h-5 text-green-600" />;
      case 'REJECTED': return <AlertCircle className="w-5 h-5 text-red-500" />;
      case 'NEW_OFFER': return <Bell className="w-5 h-5 text-orange-500" />;
      default: return <Info className="w-5 h-5 text-brand-neon" />;
    }
  };

  return (
    <AnimatePresence>
      {activeToast && (
        <motion.div
          initial={{ opacity: 0, y: -100, x: '-50%' }}
          animate={{ opacity: 1, y: 20, x: '-50%' }}
          exit={{ opacity: 0, y: -100, x: '-50%' }}
          className="fixed top-0 left-1/2 z-[100] w-[90%] max-w-md"
        >
          <div 
            onClick={() => {
              if (activeToast.orderId) {
                navigate(`/order/${activeToast.orderId}`);
              } else {
                navigate('/');
              }
              closeToast();
            }}
            className="bg-white rounded-3xl shadow-[0_20px_50px_rgba(0,0,0,0.15)] border border-gray-100 p-4 flex items-start gap-4 cursor-pointer hover:scale-[1.02] transition-transform active:scale-[0.98]"
          >
            <div className="bg-gray-50 p-3 rounded-2xl shrink-0">
              {getIcon(activeToast.status)}
            </div>
            
            <div className="flex-1 min-w-0">
              <h4 className="text-sm font-black text-gray-900 uppercase tracking-tight">
                {activeToast.title}
              </h4>
              <p className="text-xs text-gray-500 font-medium leading-relaxed mt-0.5 line-clamp-2">
                {activeToast.message}
              </p>
            </div>

            <button 
              onClick={(e) => {
                e.stopPropagation();
                closeToast();
              }}
              className="p-2 hover:bg-gray-100 rounded-xl transition-colors text-gray-400"
            >
              <X className="w-4 h-4" />
            </button>
          </div>
        </motion.div>
      )}
    </AnimatePresence>
  );
}
