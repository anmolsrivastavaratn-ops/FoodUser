"use client";

import React, { memo } from 'react';
import { Link } from 'react-router-dom';
import { ShoppingBag, User, Zap, LogOut, Home as HomeIcon, Database, Download } from 'lucide-react';
import { useAuth } from '../context/AuthContext';
import { useCart } from '../context/CartContext';
import { NotificationBell } from './NotificationBell';
import { SupabaseStatus } from './SupabaseStatus';
import { Logo } from './Logo';

export const Navbar = memo(() => {
  const { user, signOut } = useAuth();
  const { items } = useCart();

  return (
    <nav className="sticky top-0 z-50 bg-white/70 backdrop-blur-2xl border-b border-gray-100/50">
      <div className="max-w-7xl mx-auto px-4 h-20 flex items-center justify-between">
        <Link to="/">
          <Logo />
        </Link>

        <div className="flex items-center gap-1 sm:gap-6">
          <div className="hidden lg:flex items-center gap-4">
            <a 
              href="/flashbite.apk" 
              download="FlashBite.apk"
              className="flex items-center gap-2 bg-brand-neon/10 text-brand-neon hover:bg-brand-neon hover:text-white px-4 py-2 rounded-2xl font-bold transition-all text-sm shadow-sm"
              target="_blank"
              rel="noopener noreferrer"
              title="Download Android App"
            >
              <Download className="w-4 h-4" />
              <span>Get App</span>
            </a>
            <SupabaseStatus />
          </div>
          
          <div className="lg:hidden flex items-center gap-2">
            <a 
              href="/flashbite.apk" 
              download="FlashBite.apk"
              className="p-2 bg-brand-neon/10 text-brand-neon hover:bg-brand-neon hover:text-white rounded-xl transition-all shadow-sm"
              target="_blank"
              rel="noopener noreferrer"
              title="Download Android App"
            >
              <Download className="w-5 h-5" />
            </a>
          </div>
          
          <Link to="/" className="p-2 sm:p-3 hover:bg-gray-50 rounded-2xl transition-all flex items-center gap-2 group">
            <HomeIcon className="w-5 h-5 sm:w-6 sm:h-6 text-gray-400 group-hover:text-brand-neon transition-colors" />
            <span className="text-sm font-black uppercase tracking-widest hidden md:inline text-gray-500 group-hover:text-gray-900">Home</span>
          </Link>

          <NotificationBell />

          <Link to="/cart" className="relative p-2 sm:p-3 hover:bg-gray-50 rounded-2xl transition-all group">
            <ShoppingBag className="w-5 h-5 sm:w-6 sm:h-6 text-gray-600 group-hover:text-brand-neon transition-colors" />
            {items.length > 0 && (
              <span className="absolute top-0.5 right-0.5 sm:top-1 sm:right-1 bg-brand-red text-white text-[8px] sm:text-[10px] font-black w-4 h-4 sm:w-5 sm:h-5 flex items-center justify-center rounded-full border-2 border-white shadow-lg animate-bounce">
                {items.length}
              </span>
            )}
          </Link>

          {user ? (
            <div className="flex items-center gap-1 sm:gap-4">
              <Link to="/profile" className="flex items-center gap-2 sm:gap-3 p-1 sm:p-1.5 sm:pr-4 bg-gray-50 hover:bg-brand-neon/5 rounded-2xl transition-all border border-transparent hover:border-brand-neon/20">
                <div className="w-8 h-8 sm:w-9 sm:h-9 rounded-xl bg-brand-neon text-white flex items-center justify-center font-black text-xs sm:text-sm shadow-lg shadow-brand-neon/20">
                  {user.name?.[0] || 'U'}
                </div>
                <span className="text-sm font-black hidden sm:inline text-gray-900">{user.name}</span>
              </Link>
              <button onClick={signOut} className="p-2 sm:p-3 hover:bg-red-50 hover:text-red-500 rounded-2xl transition-all text-gray-400 shrink-0">
                <LogOut className="w-4 h-4 sm:w-5 sm:h-5" />
              </button>
            </div>
          ) : (
            <Link
              to="/login"
              className="bg-brand-neon text-white px-4 sm:px-6 py-2 sm:py-3 rounded-2xl font-black text-xs sm:text-sm hover:scale-105 active:scale-95 transition-all shadow-lg shadow-brand-neon/20 uppercase tracking-widest"
            >
              Sign In
            </Link>
          )}
        </div>
      </div>
    </nav>
  );
});

Navbar.displayName = 'Navbar';
