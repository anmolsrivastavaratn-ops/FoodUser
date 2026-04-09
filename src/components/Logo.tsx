"use client";

import React from 'react';
import { cn } from '../lib/utils';
import { Zap } from 'lucide-react';
import { motion } from 'motion/react';

interface LogoProps {
  className?: string;
  iconOnly?: boolean;
  size?: 'sm' | 'md' | 'lg' | 'xl';
  variant?: 'default' | 'white';
}

export function Logo({ className, iconOnly = false, size = 'md', variant = 'default' }: LogoProps) {
  const sizeClasses = {
    sm: 'w-9 h-9 text-sm',
    md: 'w-12 h-12 text-base',
    lg: 'w-16 h-16 text-2xl',
    xl: 'w-24 h-24 text-4xl'
  };

  const icon = (
    <div className={cn(
      "relative bg-gradient-to-br from-brand-neon via-orange-500 to-orange-600 rounded-[1.25rem] flex items-center justify-center font-black text-white shadow-xl shadow-brand-neon/40 select-none shrink-0 overflow-hidden group-hover:rotate-6 transition-transform duration-500 border-2 border-white/30",
      sizeClasses[size],
      className
    )}>
      {/* Glossy Overlay */}
      <div className="absolute inset-0 bg-gradient-to-tr from-white/30 to-transparent opacity-60" />
      
      {/* Lightning Bolt Background */}
      <Zap className="absolute inset-0 w-full h-full text-white/20 -rotate-12 scale-150 translate-x-1 translate-y-1" />
      
      {/* Shimmer Effect */}
      <motion.div
        animate={{
          x: ['-100%', '100%'],
        }}
        transition={{
          duration: 3,
          repeat: Infinity,
          ease: "linear",
        }}
        className="absolute inset-0 bg-gradient-to-r from-transparent via-white/40 to-transparent skew-x-12"
      />
      
      <div className="relative z-10 flex flex-col items-center justify-center leading-none">
        <span className="italic tracking-tighter drop-shadow-[0_2px_4px_rgba(0,0,0,0.4)] text-white">FB</span>
        <div className="w-2/3 h-1 bg-white rounded-full mt-0.5 shadow-sm" />
      </div>
    </div>
  );

  if (iconOnly) return icon;

  return (
    <div className="flex items-center gap-3 group">
      <div className="relative">
        <div className="absolute inset-0 bg-brand-neon blur-xl opacity-20 group-hover:opacity-50 transition-opacity animate-pulse" />
        {icon}
      </div>
      <div className="flex flex-col leading-none">
        <div className="flex items-center gap-1">
          <span className={cn(
            "font-black tracking-tighter italic leading-none",
            variant === 'white' ? 'text-white' : 'text-gray-900',
            size === 'sm' ? 'text-xl' : size === 'lg' ? 'text-4xl' : 'text-2xl sm:text-3xl'
          )}>
            FLASH<span className={variant === 'white' ? 'text-white' : 'text-brand-neon'}>BITE</span>
          </span>
        </div>
        <span className={cn(
          "font-black uppercase tracking-[0.3em] transition-colors",
          variant === 'white' ? 'text-white group-hover:text-white/80' : 'text-gray-400 group-hover:text-brand-neon',
          size === 'sm' ? 'text-[8px]' : 'text-[10px]'
        )}>
          Your Local App
        </span>
      </div>
    </div>
  );
}
