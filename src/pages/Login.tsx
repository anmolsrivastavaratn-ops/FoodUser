"use client";

import React, { useState, useEffect } from 'react';
import { useNavigate } from 'react-router-dom';
import { useAuth } from '../context/AuthContext';
import { Zap, Phone, Lock, ArrowRight, Loader2, MapPin, CheckCircle2, Star, ShieldCheck, Zap as ZapIcon } from 'lucide-react';
import { motion } from 'motion/react';
import { cn } from '../lib/utils';
import { Logo } from '../components/Logo';

export function Login() {
  const { signInWithPhone, user } = useAuth();
  const navigate = useNavigate();
  
  const [isSignUp, setIsSignUp] = useState(false);
  const [phone, setPhone] = useState('');
  const [password, setPassword] = useState('');
  const [name, setName] = useState('');
  const [address, setAddress] = useState('');
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState('');

  useEffect(() => {
    if (user) {
      navigate('/');
    }
  }, [user, navigate]);

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setError('');
    setLoading(true);

    try {
      await signInWithPhone(phone, password, isSignUp, name, address);
    } catch (err: any) {
      setError(err.message || 'Authentication failed');
    } finally {
      setLoading(false);
    }
  };

  const features = [
    { icon: ShieldCheck, title: "No Extra Fees", desc: "Pay only for what you eat. No hidden charges." },
    { icon: Star, title: "No Commission", desc: "We don't charge extra from you or restaurants." },
    { icon: ZapIcon, title: "Exclusive Offers", desc: "Grab flash deals before they disappear!" },
    { icon: CheckCircle2, title: "Fast Delivery", desc: "Lightning fast delivery to your doorstep." }
  ];

  return (
    <div className="min-h-screen flex flex-col lg:flex-row bg-white">
      {/* Left Side: Branding & Features */}
      <div className="hidden lg:flex lg:w-1/2 bg-brand-neon relative overflow-hidden flex-col justify-center p-20 text-white">
        {/* Decorative Background */}
        <div className="absolute top-0 left-0 w-full h-full">
          <div className="absolute top-[-10%] left-[-10%] w-[60%] h-[60%] bg-white/10 rounded-full blur-3xl animate-pulse" />
          <div className="absolute bottom-[-10%] right-[-10%] w-[60%] h-[60%] bg-black/10 rounded-full blur-3xl" />
        </div>

        <div className="relative z-10">
          <motion.div 
            initial={{ opacity: 0, x: -20 }}
            animate={{ opacity: 1, x: 0 }}
            className="mb-12"
          >
            <Logo size="lg" variant="white" className="bg-white text-brand-neon" />
          </motion.div>

          <motion.h1 
            initial={{ opacity: 0, y: 20 }}
            animate={{ opacity: 1, y: 0 }}
            transition={{ delay: 0.2 }}
            className="text-6xl font-black italic tracking-tighter mb-8 leading-[0.9]"
          >
            YOUR LOCAL APP <br />
            <span className="text-black/20 uppercase">FLASHBITE.</span>
          </motion.h1>

          <div className="grid grid-cols-2 gap-8 mt-12">
            {features.map((f, i) => (
              <motion.div 
                key={i}
                initial={{ opacity: 0, y: 20 }}
                animate={{ opacity: 1, y: 0 }}
                transition={{ delay: 0.3 + (i * 0.1) }}
                className="bg-white/10 backdrop-blur-md p-6 rounded-3xl border border-white/10 hover:bg-white/20 transition-all group"
              >
                <div className="bg-white w-10 h-10 rounded-xl flex items-center justify-center mb-4 shadow-lg group-hover:scale-110 transition-transform">
                  <f.icon className="w-5 h-5 text-brand-neon" />
                </div>
                <h3 className="font-black italic tracking-tighter uppercase mb-1">{f.title}</h3>
                <p className="text-xs text-white/70 font-medium leading-relaxed">{f.desc}</p>
              </motion.div>
            ))}
          </div>
        </div>

        {/* Bottom Image */}
        <div className="absolute bottom-0 right-0 w-full h-1/3 opacity-20 pointer-events-none">
          <img 
            src="https://images.unsplash.com/photo-1526367790999-0150786486a9?w=800&q=80" 
            alt="Delivery" 
            className="w-full h-full object-cover grayscale"
            referrerPolicy="no-referrer"
          />
        </div>
      </div>

      {/* Right Side: Login Form */}
      <div className="flex-1 flex items-center justify-center p-6 sm:p-12 bg-gray-50/50">
        <motion.div
          initial={{ opacity: 0, x: 20 }}
          animate={{ opacity: 1, x: 0 }}
          className="w-full max-w-md"
        >
          {/* Mobile Logo */}
          <div className="lg:hidden flex flex-col items-center mb-12">
            <Logo size="lg" />
          </div>

          <div className="bg-white p-8 sm:p-10 rounded-[2.5rem] shadow-[0_20px_60px_rgba(0,0,0,0.05)] border border-gray-100">
            <h2 className="text-3xl font-black mb-2 italic tracking-tighter uppercase">
              {isSignUp ? 'Create Account' : 'Welcome Back'}
            </h2>
            <p className="text-gray-400 font-medium mb-8 text-sm">
              {isSignUp ? 'Join your local community for exclusive deals!' : 'Sign in to grab exclusive flash deals before they disappear!'}
            </p>

            <form onSubmit={handleSubmit} className="space-y-4">
              {isSignUp && (
                <>
                  <div className="relative group">
                    <div className="absolute left-4 top-1/2 -translate-y-1/2 w-5 h-5 text-gray-400 flex items-center justify-center font-black text-[10px] group-focus-within:text-brand-neon transition-colors">ABC</div>
                    <input
                      type="text"
                      required
                      placeholder="Full Name"
                      value={name}
                      onChange={(e) => setName(e.target.value)}
                      className="w-full bg-gray-50 border border-gray-100 rounded-2xl py-4 pl-12 pr-4 focus:outline-none focus:border-brand-neon/50 focus:bg-white transition-all text-gray-900 font-medium"
                    />
                  </div>
                  <div className="relative group">
                    <MapPin className="absolute left-4 top-1/2 -translate-y-1/2 w-5 h-5 text-gray-400 group-focus-within:text-brand-neon transition-colors" />
                    <input
                      type="text"
                      required
                      placeholder="Delivery Address"
                      value={address}
                      onChange={(e) => setAddress(e.target.value)}
                      className="w-full bg-gray-50 border border-gray-100 rounded-2xl py-4 pl-12 pr-4 focus:outline-none focus:border-brand-neon/50 focus:bg-white transition-all text-gray-900 font-medium"
                    />
                  </div>
                </>
              )}

              <div className="relative group">
                <Phone className="absolute left-4 top-1/2 -translate-y-1/2 w-5 h-5 text-gray-400 group-focus-within:text-brand-neon transition-colors" />
                <input
                  type="tel"
                  required
                  placeholder="Mobile number"
                  value={phone}
                  onChange={(e) => setPhone(e.target.value)}
                  className="w-full bg-gray-50 border border-gray-100 rounded-2xl py-4 pl-12 pr-4 focus:outline-none focus:border-brand-neon/50 focus:bg-white transition-all text-gray-900 font-medium"
                />
              </div>

              <div className="relative group">
                <Lock className="absolute left-4 top-1/2 -translate-y-1/2 w-5 h-5 text-gray-400 group-focus-within:text-brand-neon transition-colors" />
                <input
                  type="password"
                  required
                  placeholder="Password"
                  value={password}
                  onChange={(e) => setPassword(e.target.value)}
                  className="w-full bg-gray-50 border border-gray-100 rounded-2xl py-4 pl-12 pr-4 focus:outline-none focus:border-brand-neon/50 focus:bg-white transition-all text-gray-900 font-medium"
                />
              </div>

              {error && (
                <motion.div 
                  initial={{ opacity: 0, scale: 0.95 }}
                  animate={{ opacity: 1, scale: 1 }}
                  className="text-red-500 text-xs font-bold text-center bg-red-50 py-3 rounded-xl border border-red-100"
                >
                  {error}
                </motion.div>
              )}

              <button
                type="submit"
                disabled={loading}
                className="w-full bg-brand-neon text-white py-4 rounded-2xl font-black uppercase tracking-[0.2em] text-sm shadow-xl shadow-brand-neon/30 hover:scale-[1.02] active:scale-[0.98] transition-all flex items-center justify-center gap-3 disabled:opacity-50 mt-4"
              >
                {loading ? (
                  <Loader2 className="w-5 h-5 animate-spin" />
                ) : (
                  <>
                    {isSignUp ? 'Create Account' : 'Sign In'}
                    <ArrowRight className="w-5 h-5" />
                  </>
                )}
              </button>
            </form>

            <div className="mt-8 text-center">
              <button
                type="button"
                onClick={() => setIsSignUp(!isSignUp)}
                className="text-xs text-gray-400 hover:text-brand-neon font-black uppercase tracking-widest transition-all"
              >
                {isSignUp ? 'Already have an account? Sign In' : "Don't have an account? Sign Up"}
              </button>
            </div>
          </div>

          <p className="mt-12 text-[10px] text-gray-400 leading-relaxed text-center font-black uppercase tracking-[0.2em] max-w-[280px] mx-auto">
            By continuing, you agree to FlashBite's <span className="text-gray-600">Terms</span> and <span className="text-gray-600">Privacy Policy</span>.
          </p>
        </motion.div>
      </div>
    </div>
  );
}
