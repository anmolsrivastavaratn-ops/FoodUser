"use client";

import React, { memo, forwardRef } from 'react';
import { motion } from 'motion/react';
import { Flame, ShoppingCart, Plus, Minus, MapPin, Clock, ChevronRight } from 'lucide-react';
import { MenuItem } from '../types';
import { formatCurrency, cn } from '../lib/utils';
import { useCart } from '../context/CartContext';
import { useNavigate } from 'react-router-dom';

interface DealCardProps {
  deal: MenuItem;
  restaurantName: string;
  onOpenRestaurant?: () => void;
}

export const DealCard = memo(forwardRef<HTMLDivElement, DealCardProps>(({ deal, restaurantName, onOpenRestaurant }, ref) => {
  const navigate = useNavigate();
  const { items, addToCart, updateQuantity } = useCart();
  const isLowStock = deal.stock > 0 && deal.stock <= 5;
  
  const cartItem = items.find(i => i.id === deal.id);
  const quantityInCart = cartItem ? cartItem.quantity : 0;

  return (
    <motion.div
      ref={ref}
      layout
      initial={{ opacity: 0, y: 20 }}
      animate={{ opacity: 1, y: 0 }}
      whileHover={{ y: -4, transition: { duration: 0.2 } }}
      exit={{ opacity: 0, scale: 0.95 }}
      className="bg-white rounded-2xl overflow-hidden border border-gray-100 hover:border-brand-neon/30 transition-all group shadow-sm hover:shadow-xl flex flex-col h-full"
    >
      <div 
        className={cn("relative aspect-[4/3] sm:aspect-video overflow-hidden bg-gray-50 flex items-center justify-center", onOpenRestaurant && "cursor-pointer")}
        onClick={() => onOpenRestaurant?.()}
      >
        {deal.image_url ? (
          <img
            src={deal.image_url}
            alt={deal.title}
            className="w-full h-full object-cover group-hover:scale-105 transition-transform duration-500"
            referrerPolicy="no-referrer"
            loading="lazy"
          />
        ) : (
          <div className="flex flex-col items-center gap-2 text-gray-300">
            <ShoppingCart className="w-6 h-6" />
            <span className="text-[8px] font-bold uppercase tracking-widest">No Image</span>
          </div>
        )}
        
        {/* Discount Badge */}
        {deal.original_price > deal.discount_price && (
          <div className="absolute top-2 right-2 bg-black/80 backdrop-blur-md text-white px-2 py-0.5 rounded-lg text-[9px] font-black italic tracking-tighter shadow-lg border border-white/10">
            {Math.round(((deal.original_price - deal.discount_price) / deal.original_price) * 100)}% OFF
          </div>
        )}

        {isLowStock && (
          <div className="absolute top-2 left-12 bg-brand-red text-white px-2 py-0.5 rounded-full flex items-center gap-1 text-[8px] font-bold animate-pulse shadow-sm">
            <Flame className="w-2.5 h-2.5" />
            {deal.stock} LEFT
          </div>
        )}
        {/* Veg/Non-Veg Indicator */}
        <div className="absolute top-2 left-2 bg-white/90 backdrop-blur-sm p-1 rounded-md shadow-sm border border-gray-100">
          <div className={cn(
            "w-3 h-3 border flex items-center justify-center rounded-sm",
            deal.is_veg ? "border-green-600" : "border-red-600"
          )}>
            <div className={cn(
              "w-1.5 h-1.5 rounded-full",
              deal.is_veg ? "bg-green-600" : "bg-red-600"
            )} />
          </div>
        </div>
      </div>

      <div className="p-3 sm:p-4 flex flex-col flex-1">
        <div className="flex-1 min-w-0">
          <h3 className="text-sm sm:text-base font-bold text-gray-900 leading-tight mb-1.5 group-hover:text-brand-neon transition-colors line-clamp-2 italic tracking-tight">
            {deal.title}
          </h3>
          <div className="flex flex-wrap items-center gap-2 mb-3">
            <div className="bg-brand-neon/10 text-brand-neon px-1.5 py-0.5 rounded-md text-[9px] font-black uppercase tracking-tight flex items-center gap-1">
              <Clock className="w-2.5 h-2.5" />
              25-30 MINS
            </div>
            <div className="flex items-center gap-1 text-gray-400 text-[9px] font-bold">
              <MapPin className="w-2.5 h-2.5 text-brand-neon shrink-0" />
              <span className="truncate max-w-[80px]">{deal.location}</span>
            </div>
          </div>
        </div>

        <div className="mt-auto pt-3 border-t border-gray-50">
          <div className="flex items-center justify-between gap-2">
            <div className="flex flex-col">
              <span className="text-[10px] text-gray-400 line-through decoration-gray-400/50 decoration-1 font-bold">{formatCurrency(deal.original_price)}</span>
              <span className="text-base sm:text-lg font-black text-brand-neon italic tracking-tighter">{formatCurrency(deal.discount_price)}</span>
            </div>
            
            <div className="w-20 sm:w-24">
              {quantityInCart > 0 ? (
                <div className="flex items-center justify-between bg-brand-neon text-white rounded-xl p-0.5 shadow-md">
                  <button
                    onClick={() => updateQuantity(deal.id, quantityInCart - 1)}
                    className="w-6 h-6 flex items-center justify-center rounded-lg hover:bg-white/20 transition-colors"
                  >
                    <Minus className="w-3 h-3" />
                  </button>
                  <span className="font-black text-xs">{quantityInCart}</span>
                  <button
                    onClick={() => updateQuantity(deal.id, quantityInCart + 1)}
                    className="w-6 h-6 flex items-center justify-center rounded-lg hover:bg-white/20 transition-colors"
                  >
                    <Plus className="w-3 h-3" />
                  </button>
                </div>
              ) : (
                <button
                  onClick={() => addToCart(deal, restaurantName)}
                  disabled={deal.stock === 0}
                  className={cn(
                    "w-full flex items-center justify-center gap-1 py-2 rounded-xl font-black transition-all shadow-md text-[10px] uppercase tracking-wider",
                    deal.stock > 0 
                      ? "bg-brand-neon text-white hover:opacity-90 active:scale-95"
                      : "bg-gray-100 text-gray-400 cursor-not-allowed"
                  )}
                >
                  {deal.stock > 0 ? (
                    <>
                      <Plus className="w-3 h-3" />
                      Add
                    </>
                  ) : 'Sold Out'}
                </button>
              )}
            </div>
          </div>
          
          {quantityInCart > 0 && (
            <button
              onClick={() => navigate('/cart')}
              className="w-full mt-2 py-1 bg-gray-900 text-white rounded-lg text-[9px] font-black uppercase tracking-widest hover:bg-black transition-colors flex items-center justify-center gap-1"
            >
              View Bag <ChevronRight className="w-2.5 h-2.5" />
            </button>
          )}
        </div>
      </div>
    </motion.div>
  );
}));

DealCard.displayName = 'DealCard';
