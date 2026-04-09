"use client";

import React, { useState, useEffect } from 'react';
import { supabase } from '../lib/supabase';
import { useAuth } from '../context/AuthContext';
import { Zap, Plus, Image as ImageIcon, Store, Tag, Clock, Package, CheckCircle2, Truck, ChefHat, AlertCircle, MapPin, XCircle } from 'lucide-react';
import { motion, AnimatePresence } from 'motion/react';
import { formatCurrency, cn } from '../lib/utils';

export function Admin() {
  const { user } = useAuth();
  const [loading, setLoading] = useState(false);
  const [success, setSuccess] = useState(false);
  const [orders, setOrders] = useState<any[]>([]);
  const [ordersLoading, setOrdersLoading] = useState(true);

  const [formData, setFormData] = useState({
    title: '',
    restaurant_name: '',
    image_url: '',
    original_price: '',
    discount_price: '',
    duration_minutes: '30',
    stock: '10',
    location: 'Mumbai',
    is_veg: true
  });

  useEffect(() => {
    if (user?.role === 'admin') {
      fetchOrders();
      
      // Realtime orders update
      const subscription = supabase
        .channel('admin_orders')
        .on('postgres_changes', { event: '*', schema: 'public', table: 'orders' }, () => {
          fetchOrders();
        })
        .subscribe();

      return () => {
        subscription.unsubscribe();
      };
    }
  }, [user]);

  const fetchOrders = async () => {
    const { data, error } = await supabase
      .from('orders')
      .select('*')
      .order('created_at', { ascending: false });
    
    if (data) setOrders(data);
    setOrdersLoading(false);
  };

  const updateOrderStatus = async (orderId: string, status: string) => {
    const { error } = await supabase
      .from('orders')
      .update({ status })
      .eq('id', orderId);
    
    if (!error) {
      fetchOrders();
    }
  };

  const updatePaymentStatus = async (orderId: string, payment_status: string) => {
    const { error } = await supabase
      .from('orders')
      .update({ 
        payment_status,
        payment_verified: payment_status === 'paid'
      })
      .eq('id', orderId);
    
    if (!error) {
      fetchOrders();
    }
  };

  if (!user || user.role !== 'admin') {
    return (
      <div className="max-w-7xl mx-auto px-4 py-20 text-center">
        <h2 className="text-3xl font-bold mb-4 text-gray-900">Access Denied</h2>
        <p className="text-gray-500">You need admin privileges to access this page.</p>
      </div>
    );
  }

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setLoading(true);
    setSuccess(false);

    try {
      // In a real app, we'd insert into a deals table
      console.log("Adding deal:", formData);
      setSuccess(true);
      setFormData({
        title: '',
        restaurant_name: '',
        image_url: '',
        original_price: '',
        discount_price: '',
        duration_minutes: '30',
        stock: '10',
        location: 'Mumbai',
        is_veg: true
      });
    } catch (error) {
      console.error('Error adding deal:', error);
    } finally {
      setLoading(false);
    }
  };

  const statusOptions = [
    { key: 'PENDING', label: 'Placed', icon: Package },
    { key: 'ACCEPTED', label: 'Accepted', icon: CheckCircle2 },
    { key: 'REJECTED', label: 'Rejected', icon: XCircle },
    { key: 'ASSIGNED', label: 'Assigned', icon: Truck },
    { key: 'PREPARING', label: 'Preparing', icon: ChefHat },
    { key: 'PREPARED', label: 'Prepared', icon: CheckCircle2 },
    { key: 'PICKED_UP', label: 'Picked Up', icon: ChefHat },
    { key: 'OUT_FOR_DELIVERY', label: 'On the Way', icon: Truck },
    { key: 'DELIVERED', label: 'Delivered', icon: CheckCircle2 },
  ];

  return (
    <div className="max-w-6xl mx-auto px-4 py-12">
      <div className="flex flex-col sm:flex-row items-start sm:items-center gap-4 mb-8 sm:mb-12">
        <div className="bg-brand-neon p-2.5 sm:p-3 rounded-2xl shadow-sm">
          <Zap className="w-6 h-6 sm:w-8 sm:h-8 text-white fill-current" />
        </div>
        <h1 className="text-3xl sm:text-4xl font-black italic tracking-tighter text-gray-900 uppercase">ADMIN <span className="text-brand-neon">PANEL</span></h1>
      </div>

      <div className="grid lg:grid-cols-3 gap-10">
        {/* Order Management */}
        <div className="lg:col-span-2 space-y-6">
          <h2 className="text-2xl font-black italic tracking-tighter flex items-center gap-2 text-gray-900">
            <Package className="w-6 h-6 text-brand-neon" />
            ORDER <span className="text-brand-neon">MANAGEMENT</span>
          </h2>

          <div className="space-y-4">
            {ordersLoading ? (
              <div className="flex justify-center py-10"><div className="w-8 h-8 border-4 border-brand-neon border-t-transparent rounded-full animate-spin" /></div>
            ) : orders.length === 0 ? (
              <div className="bg-white p-8 rounded-3xl border border-gray-100 text-center text-gray-400 shadow-sm">
                No orders found.
              </div>
            ) : (
              orders.map((order) => (
                <div key={order.id} className="bg-white p-6 rounded-3xl border border-gray-100 space-y-4 shadow-sm">
                  <div className="flex flex-col sm:flex-row justify-between items-start gap-4">
                    <div>
                      <p className="text-[10px] font-bold text-gray-400 mb-1 font-mono">ID: {order.id}</p>
                      <h3 className="font-bold text-base sm:text-lg text-gray-900">{order.customer_name}</h3>
                      <p className="text-sm text-gray-500">{order.customer_phone}</p>
                      <div className="mt-2 flex items-start gap-2 bg-brand-neon/5 p-2 rounded-lg border border-brand-neon/10">
                        <MapPin className="w-4 h-4 text-brand-neon shrink-0 mt-0.5" />
                        <p className="text-xs text-gray-700 font-medium leading-tight">{order.delivery_address}</p>
                      </div>
                    </div>
                    <div className="sm:text-right w-full sm:w-auto flex sm:flex-col justify-between sm:justify-start items-center sm:items-end">
                      <p className="text-lg font-black text-brand-neon">{formatCurrency(order.total_amount)}</p>
                      <p className="text-[10px] text-gray-400">{new Date(order.created_at).toLocaleString()}</p>
                    </div>
                  </div>

                  <div className="bg-gray-50 p-4 rounded-2xl border border-gray-100">
                    <p className="text-xs font-bold text-gray-400 uppercase mb-2">Items</p>
                    <div className="space-y-1">
                      {order.items?.map((item: any, i: number) => (
                        <div key={i} className="flex justify-between text-sm">
                          <span className="text-gray-700">{item.quantity}x {item.title}</span>
                          <span className="text-gray-500">{formatCurrency(item.price * item.quantity)}</span>
                        </div>
                      ))}
                    </div>
                  </div>

                  <div className="flex flex-wrap gap-2 pt-2">
                    {statusOptions.map((status) => (
                      <button
                        key={status.key}
                        onClick={() => updateOrderStatus(order.id, status.key)}
                        className={`px-3 py-2 rounded-xl text-xs font-bold transition-all flex items-center gap-2 ${
                          order.status === status.key
                            ? 'bg-brand-neon text-white shadow-sm'
                            : 'bg-gray-50 text-gray-400 hover:bg-gray-100 border border-gray-100'
                        }`}
                      >
                        <status.icon className="w-3 h-3" />
                        {status.label}
                      </button>
                    ))}
                  </div>

                  {/* Payment Status Toggle */}
                  <div className="pt-2 border-t border-gray-50">
                    <button
                      onClick={() => updatePaymentStatus(order.id, order.payment_status === 'paid' ? 'pending' : 'paid')}
                      className={cn(
                        "px-4 py-2 rounded-xl text-xs font-bold transition-all flex items-center gap-2",
                        order.payment_status === 'paid'
                          ? "bg-green-50 text-green-600 border border-green-100"
                          : "bg-orange-50 text-orange-600 border border-orange-100 hover:bg-orange-100"
                      )}
                    >
                      {order.payment_status === 'paid' ? 'Payment: Paid ✅' : 'Mark as Paid ⏳'}
                    </button>
                  </div>
                </div>
              ))
            )}
          </div>
        </div>

        {/* Create Deal Form */}
        <div className="space-y-6">
          <h2 className="text-2xl font-black italic tracking-tighter flex items-center gap-2 text-gray-900">
            <Plus className="w-6 h-6 text-brand-neon" />
            NEW <span className="text-brand-neon">DEAL</span>
          </h2>

          <div className="bg-white p-6 rounded-3xl border border-gray-100 shadow-sm">
            <form onSubmit={handleSubmit} className="space-y-4">
              <div className="space-y-2">
                <label className="text-xs font-bold text-gray-400 uppercase">Dish Title</label>
                <input
                  required
                  type="text"
                  value={formData.title}
                  onChange={(e) => setFormData({ ...formData, title: e.target.value })}
                  className="w-full bg-gray-50 border border-gray-200 rounded-xl p-3 focus:border-brand-neon outline-none transition-colors text-sm text-gray-700"
                />
              </div>

              <div className="space-y-2">
                <label className="text-xs font-bold text-gray-400 uppercase">Restaurant</label>
                <input
                  required
                  type="text"
                  value={formData.restaurant_name}
                  onChange={(e) => setFormData({ ...formData, restaurant_name: e.target.value })}
                  className="w-full bg-gray-50 border border-gray-200 rounded-xl p-3 focus:border-brand-neon outline-none transition-colors text-sm text-gray-700"
                />
              </div>

              <div className="grid grid-cols-2 gap-4">
                <div className="space-y-2">
                  <label className="text-xs font-bold text-gray-400 uppercase">Original ₹</label>
                  <input
                    required
                    type="number"
                    value={formData.original_price}
                    onChange={(e) => setFormData({ ...formData, original_price: e.target.value })}
                    className="w-full bg-gray-50 border border-gray-200 rounded-xl p-3 focus:border-brand-neon outline-none transition-colors text-sm text-gray-700"
                  />
                </div>
                <div className="space-y-2">
                  <label className="text-xs font-bold text-brand-neon uppercase">Flash ₹</label>
                  <input
                    required
                    type="number"
                    value={formData.discount_price}
                    onChange={(e) => setFormData({ ...formData, discount_price: e.target.value })}
                    className="w-full bg-gray-50 border border-brand-neon/20 rounded-xl p-3 focus:border-brand-neon outline-none transition-colors text-sm text-gray-700"
                  />
                </div>
              </div>

              <div className="flex items-center gap-2 py-2">
                <input
                  type="checkbox"
                  id="is_veg"
                  checked={formData.is_veg}
                  onChange={(e) => setFormData({ ...formData, is_veg: e.target.checked })}
                  className="w-4 h-4 text-brand-neon border-gray-300 rounded focus:ring-brand-neon"
                />
                <label htmlFor="is_veg" className="text-xs font-bold text-gray-700 uppercase cursor-pointer flex items-center gap-2">
                  Veg Item
                  <div className={cn(
                    "w-3 h-3 border flex items-center justify-center rounded-sm",
                    formData.is_veg ? "border-green-600" : "border-red-600"
                  )}>
                    <div className={cn(
                      "w-1.5 h-1.5 rounded-full",
                      formData.is_veg ? "bg-green-600" : "bg-red-600"
                    )} />
                  </div>
                </label>
              </div>

              <button
                type="submit"
                disabled={loading}
                className="w-full bg-brand-neon text-white py-3 rounded-xl font-black shadow-sm hover:opacity-90 active:scale-[0.98] transition-all disabled:opacity-50 mt-4"
              >
                {loading ? 'LAUNCHING...' : 'LAUNCH DEAL 🔥'}
              </button>

              {success && (
                <p className="text-center text-brand-neon text-xs font-bold mt-2">Deal launched successfully!</p>
              )}
            </form>
          </div>
        </div>
      </div>
    </div>
  );
}
