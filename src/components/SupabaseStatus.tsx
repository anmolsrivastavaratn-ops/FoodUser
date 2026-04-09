"use client";

import React, { useEffect, useState } from 'react';
import { supabase } from '../lib/supabase';
import { Database, CheckCircle2, XCircle, Loader2 } from 'lucide-react';

export function SupabaseStatus() {
  const [status, setStatus] = useState<'loading' | 'connected' | 'error'>('loading');
  const [error, setError] = useState<string | null>(null);

  useEffect(() => {
    async function checkConnection() {
      try {
        const { error } = await supabase.from('restaurants').select('id').limit(1);
        if (error) throw error;
        setStatus('connected');
      } catch (err: any) {
        console.error('Supabase connection error:', err);
        setError(err.message);
        setStatus('error');
      }
    }

    checkConnection();
  }, []);

  if (status === 'loading') {
    return (
      <div className="flex items-center gap-2 text-white/30 text-[10px] font-mono uppercase tracking-widest">
        <Loader2 className="w-3 h-3 animate-spin" />
        Supabase Linking...
      </div>
    );
  }

  if (status === 'error') {
    return (
      <div className="flex items-center gap-2 text-brand-red/50 text-[10px] font-mono uppercase tracking-widest group relative cursor-help">
        <XCircle className="w-3 h-3" />
        Supabase Offline
        <div className="absolute top-full right-0 mt-2 p-3 bg-brand-dark border border-brand-red/20 rounded-xl text-[10px] text-white/60 whitespace-nowrap opacity-0 group-hover:opacity-100 transition-opacity z-50 pointer-events-none shadow-2xl">
          {error || 'Check environment variables and schema'}
        </div>
      </div>
    );
  }

  return (
    <div className="flex items-center gap-2 text-brand-neon/50 text-[10px] font-mono uppercase tracking-widest">
      <CheckCircle2 className="w-3 h-3" />
      Supabase Active
    </div>
  );
}
