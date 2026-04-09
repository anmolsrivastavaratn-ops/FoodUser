"use client";

import React, { useEffect, useState } from 'react';
import { Link } from 'react-router-dom';
import { supabase, isSupabaseConfigured } from '../lib/supabase';
import { useAuth } from '../context/AuthContext';
import { Order } from '../types';
import { formatCurrency, cn } from '../lib/utils';
import { Package, Clock, CheckCircle2, Truck, ChefHat, Settings, Phone, MapPin, XCircle, Database } from 'lucide-react';
import { motion } from 'motion/react';

export function Profile() {
  const { user, signOut } = useAuth();
  const [orders, setOrders] = useState<any[]>([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);

  useEffect(() => {
    if (!user) return;

    const fetchOrders = async () => {
      if (!isSupabaseConfigured) {
        setError('Supabase is not configured.');
        setLoading(false);
        return;
      }

      try {
        const { data, error } = await supabase
          .from('orders')
          .select('*')
          .eq('user_id', user.id)
          .order('created_at', { ascending: false });

        if (error) throw error;
        if (data) {
          setOrders(data);
        }
      } catch (err: any) {
        console.warn('Profile orders fetch failed:', err);
        setError(err.message);
      } finally {
        setLoading(false);
      }
    };

    fetchOrders();
  }, [user]);

  if (!user) return null;

  const getStatusIcon = (status: string) => {
    switch (status) {
      case 'PREPARING': return <ChefHat className="w-5 h-5" />;
      case 'OUT_FOR_DELIVERY': return <Truck className="w-5 h-5" />;
      case 'DELIVERED': return <CheckCircle2 className="w-5 h-5" />;
      case 'REJECTED': return <XCircle className="w-5 h-5" />;
      default: return <Package className="w-5 h-5" />;
    }
  };

  const getStatusColor = (status: string) => {
    switch (status) {
      case 'PREPARING': return 'text-brand-orange bg-brand-orange/10';
      case 'OUT_FOR_DELIVERY': return 'text-brand-neon bg-brand-neon/10';
      case 'DELIVERED': return 'text-green-500 bg-green-500/10';
      case 'REJECTED': return 'text-red-500 bg-red-500/10';
      default: return 'text-brand-neon bg-brand-neon/10';
    }
  };

  return (
    <div className="max-w-4xl mx-auto px-4 py-12">
      {error && (
        <div className="mb-6 p-4 bg-red-50 border border-red-100 rounded-2xl flex items-center gap-3 text-red-600 text-sm font-bold">
          <Database className="w-4 h-4" />
          {error}
        </div>
      )}
      <div className="flex flex-col sm:flex-row items-center gap-6 mb-12 bg-white p-8 rounded-3xl border border-gray-100 shadow-sm">
        <div className="w-24 h-24 rounded-full bg-brand-neon/10 flex items-center justify-center text-4xl font-black text-brand-neon">
          {user.name[0]}
        </div>
        <div className="flex-1 text-center sm:text-left">
          <div className="flex items-center justify-center sm:justify-start gap-3 mb-1">
            <h1 className="text-3xl font-black text-gray-900">{user.name}</h1>
            {user.role === 'admin' && (
              <Link to="/admin" className="p-1.5 bg-brand-neon/10 text-brand-neon rounded-lg hover:bg-brand-neon hover:text-white transition-colors">
                <Settings className="w-4 h-4" />
              </Link>
            )}
          </div>
          <div className="space-y-1 mb-4">
            {user.phone && <p className="text-gray-500 text-sm flex items-center gap-2"><Phone className="w-3 h-3 text-brand-neon" /> {user.phone}</p>}
            {user.address && <p className="text-gray-500 text-sm flex items-center gap-2"><MapPin className="w-3 h-3 text-brand-neon" /> {user.address}</p>}
          </div>
          <div className="flex flex-wrap justify-center sm:justify-start gap-3">
            <span className="bg-gray-100 px-3 py-1 rounded-full text-xs font-bold uppercase tracking-wider text-gray-500">
              {user.role}
            </span>
            <span className="bg-brand-neon/10 px-3 py-1 rounded-full text-xs font-bold uppercase tracking-wider text-brand-neon">
              {orders.length} Orders
            </span>
          </div>
        </div>
        <div className="flex flex-col gap-2">
          <button
            onClick={signOut}
            className="bg-gray-50 text-gray-400 px-6 py-2 rounded-xl font-bold hover:bg-brand-red hover:text-white transition-all border border-gray-100"
          >
            Sign Out
          </button>
        </div>
      </div>

      <h2 className="text-2xl font-black mb-6 italic tracking-tighter text-gray-900">ORDER <span className="text-brand-neon">HISTORY</span></h2>

      {loading ? (
        <div className="space-y-4">
          {[1, 2].map(i => <div key={i} className="h-24 bg-white rounded-2xl animate-pulse border border-gray-100" />)}
        </div>
      ) : orders.length > 0 ? (
        <div className="space-y-4">
          {orders.map((order) => (
            <motion.div
              key={order.id}
              initial={{ opacity: 0, y: 10 }}
              animate={{ opacity: 1, y: 0 }}
              className="bg-white p-6 rounded-2xl border border-gray-100 hover:border-brand-neon/30 transition-all shadow-sm"
            >
              <div className="flex flex-col sm:flex-row justify-between gap-4">
                <div className="flex items-start gap-4">
                  <div className={cn("p-3 rounded-xl", getStatusColor(order.status))}>
                    {getStatusIcon(order.status)}
                  </div>
                  <div>
                    <div className="flex items-center gap-2 mb-1">
                      <span className="font-bold text-lg text-gray-900">Order #{order.id.toString().slice(-6).toUpperCase()}</span>
                      <span className={cn("text-[10px] font-black uppercase px-2 py-0.5 rounded-md", getStatusColor(order.status))}>
                        {order.status}
                      </span>
                    </div>
                    <div className="flex items-center gap-2 text-gray-400 text-sm">
                      <Clock className="w-3 h-3" />
                      {new Date(order.created_at).toLocaleDateString()} at {new Date(order.created_at).toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' })}
                    </div>
                  </div>
                </div>
                <div className="flex sm:flex-col items-center sm:items-end justify-between sm:justify-center">
                  <span className="text-xl font-black text-brand-neon">{formatCurrency(order.total_amount)}</span>
                  <Link to={`/order/${order.id}`} className="text-gray-400 hover:text-brand-neon text-sm font-bold transition-colors">
                    Track Order
                  </Link>
                </div>
              </div>
            </motion.div>
          ))}
        </div>
      ) : (
        <div className="text-center py-12 bg-white rounded-2xl border border-dashed border-gray-200">
          <p className="text-gray-400">No orders yet. Time for your first flash bite?</p>
        </div>
      )}
    </div>
  );
}
