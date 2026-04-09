"use client";

import React, { useEffect, useState, useRef } from 'react';
import { useParams, Link } from 'react-router-dom';
import { supabase } from '../lib/supabase';
import { formatCurrency, cn } from '../lib/utils';
import { 
  ChefHat, 
  Package, 
  Truck, 
  CheckCircle2, 
  ArrowLeft, 
  MapPin, 
  Clock,
  Phone,
  BellRing,
  XCircle
} from 'lucide-react';
import { motion, AnimatePresence } from 'motion/react';

export function OrderTracking() {
  const { orderId } = useParams();
  const [order, setOrder] = useState<any | null>(null);
  const [loading, setLoading] = useState(true);
  const [notification, setNotification] = useState<string | null>(null);
  const [arrivalAlert, setArrivalAlert] = useState(false);

  useEffect(() => {
    if (!orderId) return;

    const fetchOrder = async () => {
      try {
        const { data, error } = await supabase
          .from('orders')
          .select('*')
          .eq('id', orderId)
          .single();
        
        if (data) {
          const { data: orderWithAgent, error: joinError } = await supabase
            .from('orders')
            .select('*, delivery_agents(name, phone)')
            .eq('id', orderId)
            .single();
          
          if (!joinError && orderWithAgent) {
            setOrder(orderWithAgent);
          } else {
            setOrder(data);
          }
        }
      } catch (err) {
        console.error('Order tracking fetch failed:', err);
      } finally {
        setLoading(false);
      }
    };

    fetchOrder();

    const channel = supabase
      .channel(`order-status-${orderId}`)
      .on(
        'postgres_changes',
        {
          event: 'UPDATE',
          schema: 'public',
          table: 'orders',
          filter: `id=eq.${orderId}`,
        },
        (payload) => {
          const newOrderData = payload.new;
          setOrder((prev: any) => {
            if (!prev) return newOrderData;
            return { ...prev, ...newOrderData };
          });
          
          const updatedStatus = newOrderData.status;
          const statusMessages: Record<string, string> = {
            'PENDING': 'Order Placed! Waiting for Restaurant...',
            'ACCEPTED': 'Restaurant Accepted! Finding Delivery Partner...',
            'PREPARING': 'Restaurant is preparing your delicious meal!',
            'ASSIGNED': 'Partner Assigned! On the way to restaurant.',
            'PICKED_UP': 'Partner reached restaurant. Food is being prepared.',
            'PREPARED': 'Food is ready! Partner is picking it up.',
            'OUT_FOR_DELIVERY': 'Order Picked! Partner is on the way to you.',
            'DELIVERED': 'Order Delivered! Enjoy your meal.',
            'REJECTED': 'Order Rejected by Restaurant.',
          };
          
          if (statusMessages[updatedStatus]) {
            setNotification(statusMessages[updatedStatus]);
            setTimeout(() => setNotification(null), 5000);
          }
        }
      )
      .subscribe();

    return () => {
      supabase.removeChannel(channel);
    };
  }, [orderId]);

  if (loading) return <div className="flex justify-center py-20"><div className="w-10 h-10 border-4 border-brand-neon border-t-transparent rounded-full animate-spin" /></div>;
  if (!order) return <div className="text-center py-20">Order not found</div>;

  const steps = [
    { key: 'PENDING', label: 'Placed', icon: Package, description: 'Waiting for restaurant' },
    { key: 'ACCEPTED', label: 'Accepted', icon: CheckCircle2, description: 'Finding delivery partner' },
    { key: 'ASSIGNED', label: 'Assigned', icon: Truck, description: 'Partner on the way to restaurant' },
    { key: 'PREPARING', label: 'Preparing', icon: ChefHat, description: 'Restaurant is preparing your food' },
    { key: 'PREPARED', label: 'Prepared', icon: CheckCircle2, description: 'Food is ready for pickup' },
    { key: 'PICKED_UP', label: 'Picked Up', icon: ChefHat, description: 'Partner reached restaurant' },
    { key: 'OUT_FOR_DELIVERY', label: 'On the Way', icon: Truck, description: 'Partner is heading to you' },
    { key: 'DELIVERED', label: 'Delivered', icon: CheckCircle2, description: 'Enjoy your meal!' },
    { key: 'REJECTED', label: 'Rejected', icon: XCircle, description: 'Order could not be processed' },
  ];

  const getStatusMessage = (status: string) => {
    switch (status) {
      case 'PENDING': return 'Order Placed! Waiting for Restaurant...';
      case 'ACCEPTED': return 'Restaurant Accepted! Finding Delivery Partner...';
      case 'PREPARING': return 'Restaurant is preparing your delicious meal!';
      case 'ASSIGNED': return 'Partner Assigned! On the way to restaurant.';
      case 'PICKED_UP': return 'Partner reached restaurant. Food is being prepared.';
      case 'PREPARED': return 'Food is ready! Partner is picking it up.';
      case 'OUT_FOR_DELIVERY': return 'Order Picked! Partner is on the way to you.';
      case 'DELIVERED': return 'Order Delivered! Enjoy your meal.';
      case 'REJECTED': return 'Order Rejected by Restaurant.';
      default: return 'Processing...';
    }
  };

  const currentStepIndex = steps.findIndex(s => s.key === order.status);

  return (
    <div className="max-w-4xl mx-auto px-4 py-12">
      <AnimatePresence>
        {notification && (
          <motion.div
            initial={{ opacity: 0, y: -50 }}
            animate={{ opacity: 1, y: 0 }}
            exit={{ opacity: 0, y: -50 }}
            className="fixed top-24 left-1/2 -translate-x-1/2 z-[1000] bg-brand-neon text-white px-6 py-3 rounded-2xl font-bold shadow-2xl flex items-center gap-3"
          >
            <CheckCircle2 className="w-5 h-5" />
            {notification}
          </motion.div>
        )}

        {arrivalAlert && (
          <motion.div
            initial={{ scale: 0.8, opacity: 0 }}
            animate={{ scale: 1, opacity: 1 }}
            className="fixed inset-0 z-[2000] flex items-center justify-center p-4 bg-black/60 backdrop-blur-sm"
          >
            <div className="bg-white rounded-3xl p-8 max-w-sm w-full text-center shadow-2xl">
              <div className="w-20 h-20 bg-brand-neon/10 rounded-full flex items-center justify-center mx-auto mb-6">
                <BellRing className="w-10 h-10 text-brand-neon animate-bounce" />
              </div>
              <h2 className="text-2xl font-black italic tracking-tighter mb-2 uppercase">PARTNER <span className="text-brand-neon">ARRIVED!</span></h2>
              <p className="text-gray-500 font-bold mb-8">Your delivery partner is outside your house. Please collect your order!</p>
              <button 
                onClick={() => setArrivalAlert(false)}
                className="w-full bg-brand-neon text-white py-4 rounded-2xl font-black uppercase tracking-widest hover:opacity-90 transition-all shadow-lg shadow-brand-neon/30"
              >
                Got It!
              </button>
            </div>
          </motion.div>
        )}
      </AnimatePresence>

      <Link to="/profile" className="flex items-center gap-2 text-gray-400 hover:text-brand-neon mb-8 transition-colors font-bold">
        <ArrowLeft className="w-4 h-4" />
        Back to Profile
      </Link>

      <div className="grid grid-cols-1 lg:grid-cols-3 gap-8">
        <div className="lg:col-span-2 space-y-8">
          <div className="bg-white p-5 sm:p-8 rounded-3xl border border-gray-100 shadow-sm">
            <div className="flex flex-col sm:flex-row justify-between items-start gap-4 mb-8">
              <div>
                <h1 className="text-2xl sm:text-3xl font-black italic tracking-tighter mb-2 text-gray-900 uppercase">TRACKING <span className="text-brand-neon">ORDER</span></h1>
                <p className="text-gray-400 font-mono text-xs sm:text-sm mb-4">ID: {order.id}</p>
                
                <div className={cn(
                  "p-3 sm:p-4 rounded-2xl font-bold text-center mb-4 border text-sm sm:text-base",
                  order.status === 'REJECTED' 
                    ? "bg-red-50 text-red-600 border-red-100" 
                    : "bg-brand-neon/10 text-brand-neon border-brand-neon/20"
                )}>
                  {getStatusMessage(order.status)}
                </div>

                <div className={cn(
                  "p-2.5 sm:p-3 rounded-xl font-bold text-xs sm:text-sm flex items-center gap-2 mb-2 sm:mb-6 border w-fit",
                  order.payment_status === 'paid' 
                    ? "bg-green-50 text-green-600 border-green-100" 
                    : "bg-orange-50 text-orange-600 border-orange-100"
                )}>
                  Payment: {order.payment_status === 'paid' ? 'Paid ✅' : 'Pending ⏳'}
                </div>
              </div>
              <div className="sm:text-right w-full sm:w-auto flex sm:flex-col justify-between sm:justify-start items-center sm:items-end">
                <p className="text-gray-400 text-xs sm:text-sm mb-1 font-bold">Total Amount</p>
                <p className="text-xl sm:text-2xl font-black text-brand-neon">{formatCurrency(order.total_amount)}</p>
              </div>
            </div>

            {order.delivery_agent_id && (
              <div className="mb-8 p-4 sm:p-6 bg-gray-50 rounded-3xl border border-gray-100">
                <p className="text-[10px] sm:text-xs font-bold text-gray-400 uppercase mb-3">Delivery Partner Details</p>
                <div className="flex flex-col sm:flex-row justify-between items-start sm:items-center gap-4">
                  <div className="flex items-center gap-3 sm:gap-4">
                    <div className="w-10 h-10 sm:w-12 sm:h-12 bg-brand-neon/10 rounded-full flex items-center justify-center shrink-0">
                      <Truck className="w-5 h-5 sm:w-6 sm:h-6 text-brand-neon" />
                    </div>
                    <div>
                      <p className="font-bold text-sm sm:text-base text-gray-900">{order.delivery_agents?.name || 'Partner Assigned'}</p>
                      <p className="text-[10px] sm:text-xs text-gray-400 font-medium">On the way to you</p>
                    </div>
                  </div>
                  <a 
                    href={`tel:${order.delivery_agents?.phone}`} 
                    className="w-full sm:w-auto bg-brand-neon text-white px-5 sm:px-6 py-2 rounded-xl font-bold shadow-sm hover:opacity-90 transition-all flex items-center justify-center gap-2 text-sm sm:text-base"
                  >
                    <Phone className="w-4 h-4" />
                    Call Partner
                  </a>
                </div>
              </div>
            )}

            <div className="relative space-y-8 before:absolute before:left-[19px] before:top-2 before:bottom-2 before:w-0.5 before:bg-gray-100">
              {steps.map((step, index) => {
                const isCompleted = index < currentStepIndex;
                const isCurrent = index === currentStepIndex;
                const Icon = step.icon;

                return (
                  <div key={step.key} className="relative flex gap-6 items-start">
                    <div className={cn(
                      "z-10 w-10 h-10 rounded-full flex items-center justify-center transition-all duration-500 shadow-sm",
                      isCompleted ? "bg-brand-neon text-white" : 
                      isCurrent ? "bg-brand-neon/10 text-brand-neon ring-4 ring-brand-neon/5" : 
                      "bg-white border-2 border-gray-100 text-gray-300"
                    )}>
                      {isCompleted ? <CheckCircle2 className="w-6 h-6" /> : <Icon className="w-5 h-5" />}
                    </div>
                    <div className={cn(
                      "flex-1 transition-opacity duration-500",
                      index > currentStepIndex ? "opacity-30" : "opacity-100"
                    )}>
                      <h3 className={cn("font-bold text-lg", isCurrent ? "text-brand-neon" : "text-gray-900")}>{step.label}</h3>
                      <p className="text-gray-500 text-sm">{step.description}</p>
                    </div>
                  </div>
                );
              })}
            </div>
          </div>
        </div>

        <div className="space-y-8">
          <div className="bg-white p-8 rounded-3xl border border-gray-100 shadow-sm sticky top-24">
            <h2 className="text-xl font-bold mb-6 flex items-center gap-2 text-gray-900">
              <Package className="w-5 h-5 text-brand-neon" />
              Order Items
            </h2>
            <div className="space-y-4">
              {order.items && order.items.map((item: any, index: number) => (
                <div key={index} className="flex justify-between items-center py-3 border-b border-gray-50 last:border-0">
                  <div className="flex items-center gap-3">
                    <div className="w-10 h-10 bg-gray-50 rounded-lg flex items-center justify-center text-xs font-bold text-gray-500">
                      {item.quantity}x
                    </div>
                    <span className="font-medium text-gray-700">{item.title}</span>
                  </div>
                  <span className="font-bold text-brand-neon">{formatCurrency(item.price * item.quantity)}</span>
                </div>
              ))}
            </div>

            <div className="mt-8 pt-8 border-t border-gray-100 space-y-6">
              <div className="flex items-start gap-3">
                <MapPin className="w-5 h-5 text-brand-neon mt-1" />
                <div>
                  <p className="text-xs font-bold text-gray-400 uppercase mb-1">Delivery Address</p>
                  <p className="text-sm text-gray-700 font-medium">{order.delivery_address}</p>
                </div>
              </div>
              <div className="flex items-start gap-3">
                <Clock className="w-5 h-5 text-brand-neon mt-1" />
                <div>
                  <p className="text-xs font-bold text-gray-400 uppercase mb-1">Estimated Delivery</p>
                  <p className="text-sm text-gray-700 font-medium">25 - 35 Minutes</p>
                </div>
              </div>
            </div>
          </div>
        </div>
      </div>
    </div>
  );
}
