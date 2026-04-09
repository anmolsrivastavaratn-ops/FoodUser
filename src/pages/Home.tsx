"use client";

import React, { useEffect, useState, useMemo } from 'react';
import { Deal } from '../types';
import { DealCard } from '../components/DealCard';
import { Zap, MapPin, Search, Flame, ArrowLeft, Store, ChevronRight, Phone, Clock, Database, ShoppingBag } from 'lucide-react';
import { motion, AnimatePresence } from 'motion/react';
import { cn, formatCurrency } from '../lib/utils';
import { useNavigate } from 'react-router-dom';
import { useCart } from '../context/CartContext';
import { PWAInstallPrompt } from '../components/PWAInstallPrompt';
import { supabase, isSupabaseConfigured } from '../lib/supabase';

export function Home() {
  const navigate = useNavigate();
  const { items: cartItems, total: cartTotal } = useCart();
  const [supabaseRestaurants, setSupabaseRestaurants] = useState<any[]>([]);
  const [supabaseMenu, setSupabaseMenu] = useState<any[]>([]);
  const [supabaseOffers, setSupabaseOffers] = useState<any[]>([]);
  const [loading, setLoading] = useState(true);
  const [menuLoading, setMenuLoading] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [search, setSearch] = useState('');
  const [selectedLocation, setSelectedLocation] = useState('All');
  const [selectedRestaurant, setSelectedRestaurant] = useState<string | null>(null);
  const [selectedRestaurantId, setSelectedRestaurantId] = useState<string | null>(null);
  const [selectedCategory, setSelectedCategory] = useState('All');

  const categories = [
    { id: 'all', name: 'All', image: 'https://images.unsplash.com/photo-1504674900247-0877df9cc836?w=200&q=80' },
    { id: 'pizza', name: 'Pizza', image: 'https://images.unsplash.com/photo-1513104890138-7c749659a591?w=200&q=80' },
    { id: 'burger', name: 'Burger', image: 'https://images.unsplash.com/photo-1568901346375-23c9450c58cd?w=200&q=80' },
    { id: 'biryani', name: 'Biryani', image: 'https://images.unsplash.com/photo-1563379091339-03b21ab4a4f8?w=200&q=80' },
    { id: 'chinese', name: 'Chinese', image: 'https://images.unsplash.com/photo-1552611052-33e04de081de?w=200&q=80' },
    { id: 'north-indian', name: 'North Indian', image: 'https://images.unsplash.com/photo-1585937421612-70a008356fbe?w=200&q=80' },
    { id: 'italian', name: 'Italian', image: 'https://images.unsplash.com/photo-1498579150354-977475b7ea0b?w=200&q=80' },
    { id: 'rolls', name: 'Rolls', image: 'https://images.unsplash.com/photo-1626700051175-6818013e1d4f?w=200&q=80' },
    { id: 'noodles', name: 'Noodles', image: 'https://images.unsplash.com/photo-1585032226651-759b368d7246?w=200&q=80' },
    { id: 'sandwich', name: 'Sandwich', image: 'https://images.unsplash.com/photo-1528735602780-2552fd46c7af?w=200&q=80' },
  ];

  const [restaurantsWithCategory, setRestaurantsWithCategory] = useState<string[]>([]);
  const [categoryLoading, setCategoryLoading] = useState(false);

  // Scroll to top when restaurant is selected or deselected
  useEffect(() => {
    window.scrollTo({ top: 0, behavior: 'smooth' });
  }, [selectedRestaurant]);

  // Fetch restaurants that have the selected category in their menu
  useEffect(() => {
    if (selectedCategory === 'All') {
      setRestaurantsWithCategory([]);
      setCategoryLoading(false);
      return;
    }

    async function fetchCategoryData() {
      setCategoryLoading(true);
      try {
        // Fetch restaurants with this category - searching in both category and name for better results
        const { data: menuData, error: menuError } = await supabase
          .from('menu')
          .select('restaurant_id, restaurants(is_open)')
          .or(`category.ilike.%${selectedCategory}%,name.ilike.%${selectedCategory}%`)
          .eq('is_available', true);
        
        if (menuError) throw menuError;
        
        if (menuData) {
          // Filter out items where the restaurant might be closed or missing
          const validMenuData = menuData.filter(item => {
            const restaurant = Array.isArray(item.restaurants) ? item.restaurants[0] : item.restaurants;
            return restaurant && restaurant.is_open;
          });
          const ids = Array.from(new Set(validMenuData.map(item => item.restaurant_id)));
          setRestaurantsWithCategory(ids);
        }
      } catch (err) {
        console.warn('Category data fetch failed:', err);
      } finally {
        setCategoryLoading(false);
      }
    }
    fetchCategoryData();
  }, [selectedCategory]);

  // Fetch Supabase Restaurants
  useEffect(() => {
    async function fetchRestaurants() {
      if (!isSupabaseConfigured) {
        setError('Supabase is not configured. Please add VITE_SUPABASE_URL and VITE_SUPABASE_ANON_KEY to your secrets.');
        setLoading(false);
        return;
      }

      try {
        const { data, error } = await supabase
          .from('restaurants')
          .select('*')
          .eq('is_open', true);
        
        if (error) throw error;
        if (data) setSupabaseRestaurants(data);
      } catch (err: any) {
        console.warn('Supabase restaurants fetch failed:', err);
        setError(err.message === 'Failed to fetch' 
          ? 'Could not connect to the database. Please check your internet connection and Supabase configuration.' 
          : err.message);
      } finally {
        setLoading(false);
      }
    }
    fetchRestaurants();
  }, []);

  // Fetch Supabase Menu and Offers when restaurant is selected
  useEffect(() => {
    if (!selectedRestaurantId) {
      setSupabaseMenu([]);
      setSupabaseOffers([]);
      return;
    }

    async function fetchMenuAndOffers() {
      setMenuLoading(true);
      // Clear old data immediately so user doesn't see previous restaurant's menu
      setSupabaseMenu([]);
      setSupabaseOffers([]);
      
      try {
        const [menuRes, offersRes] = await Promise.all([
          supabase
            .from('menu')
            .select('*')
            .eq('restaurant_id', selectedRestaurantId)
            .eq('is_available', true),
          supabase
            .from('offers')
            .select('*')
            .eq('restaurant_id', selectedRestaurantId)
            .eq('is_active', true)
        ]);
        
        if (menuRes.error) throw menuRes.error;
        if (offersRes.error) throw offersRes.error;
        
        if (menuRes.data) setSupabaseMenu(menuRes.data);
        if (offersRes.data) setSupabaseOffers(offersRes.data);
      } catch (err: any) {
        console.warn('Supabase menu/offers fetch failed:', err);
        setError(err.message);
      } finally {
        setMenuLoading(false);
      }
    }
    fetchMenuAndOffers();
  }, [selectedRestaurantId]);

  const allRestaurants = useMemo(() => {
    return supabaseRestaurants
      .filter(r => {
        const matchesSearch = r.name.toLowerCase().includes(search.toLowerCase());
        const matchesLocation = selectedLocation === 'All' || r.location === selectedLocation;
        const matchesCategory = selectedCategory === 'All' || restaurantsWithCategory.includes(r.id);
        return matchesSearch && matchesLocation && matchesCategory;
      })
      .map(r => ({
        id: r.id,
        name: r.name,
        location: r.location,
        image: r.image_url || r.image || 'https://picsum.photos/seed/food/800/400',
        dealCount: 0,
        minPrice: r.min_price,
        address: r.address,
        phone: r.phone,
        hours: r.hours,
        is_veg: r.is_veg,
        source: 'supabase'
      }));
  }, [supabaseRestaurants, search, selectedLocation, selectedCategory, restaurantsWithCategory]);

  const filteredMenu = useMemo(() => {
    return supabaseMenu.filter(item => {
      if (selectedCategory === 'All') return true;
      const searchStr = selectedCategory.toLowerCase();
      return (
        item.category?.toLowerCase().includes(searchStr) || 
        item.name?.toLowerCase().includes(searchStr)
      );
    });
  }, [supabaseMenu, selectedCategory]);

  const selectedRestaurantData = useMemo(() => {
    return allRestaurants.find(r => r.name === selectedRestaurant);
  }, [allRestaurants, selectedRestaurant]);

  return (
    <div className="max-w-7xl mx-auto px-4 py-6 sm:py-8">
      {/* PWA Install Banner for Mobile */}
      <div className="lg:hidden mb-6 flex justify-center">
        <PWAInstallPrompt />
      </div>

      {error && (
        <div className="mb-8 p-4 bg-red-50 border border-red-100 rounded-2xl flex items-center gap-3 text-red-600">
          <Database className="w-5 h-5 shrink-0" />
          <div className="text-sm font-bold">
            <p className="mb-1">Database Error</p>
            <p className="text-xs opacity-80">{error}</p>
          </div>
        </div>
      )}
      {/* Hero Section */}
      {!selectedRestaurant && (
        <section className="mb-8 sm:mb-12 -mx-4 px-4 pt-12 pb-20 relative overflow-hidden bg-gradient-to-br from-brand-neon via-orange-500 to-orange-600 rounded-b-[3rem] sm:rounded-b-[6rem] shadow-2xl shadow-brand-neon/30">
          {/* Decorative Elements */}
          <div className="absolute top-0 left-0 w-full h-full overflow-hidden pointer-events-none">
            <motion.div 
              animate={{ 
                y: [0, -20, 0],
                rotate: [0, 5, 0]
              }}
              transition={{ duration: 5, repeat: Infinity, ease: "easeInOut" }}
              className="absolute -top-24 -left-24 w-96 h-96 bg-white/10 rounded-full blur-3xl" 
            />
            <motion.div 
              animate={{ 
                y: [0, 20, 0],
                rotate: [0, -5, 0]
              }}
              transition={{ duration: 6, repeat: Infinity, ease: "easeInOut" }}
              className="absolute -bottom-24 -right-24 w-96 h-96 bg-white/10 rounded-full blur-3xl" 
            />
            <div className="absolute top-1/2 left-1/2 -translate-x-1/2 -translate-y-1/2 w-full h-full border-[60px] border-white/5 rounded-full scale-150" />
          </div>

          <div className="relative z-10 text-center">
            <motion.div
              initial={{ opacity: 0, scale: 0.9 }}
              animate={{ opacity: 1, scale: 1 }}
              className="inline-flex items-center gap-2 bg-white/20 backdrop-blur-xl text-white px-5 py-2.5 rounded-full mb-8 border border-white/30 shadow-xl animate-pulse-soft"
            >
              <Zap className="w-4 h-4 fill-current text-yellow-300" />
              <span className="text-xs sm:text-sm font-black tracking-[0.2em] uppercase">Live Flash Deals</span>
            </motion.div>
            
            <motion.h1 
              initial={{ y: 20, opacity: 0 }}
              animate={{ y: 0, opacity: 1 }}
              transition={{ delay: 0.2 }}
              className="text-5xl sm:text-8xl md:text-9xl font-black mb-8 tracking-tighter leading-[0.8] text-white drop-shadow-[0_10px_10px_rgba(0,0,0,0.3)] italic"
            >
              DON'T WAIT.<br />
              <span className="text-black/10">GRAB THE BITE.</span>
            </motion.h1>
            
            <motion.p 
              initial={{ y: 20, opacity: 0 }}
              animate={{ y: 0, opacity: 1 }}
              transition={{ delay: 0.3 }}
              className="text-white/90 text-sm sm:text-2xl max-w-2xl mx-auto mb-12 px-4 font-bold leading-tight italic tracking-tight"
            >
              Exclusive food deals from your favorite restaurants that disappear in minutes.
            </motion.p>

            <motion.div 
              initial={{ y: 20, opacity: 0 }}
              animate={{ y: 0, opacity: 1 }}
              transition={{ delay: 0.4 }}
              className="relative max-w-xl mx-auto group animate-float"
            >
              <div className="absolute left-6 top-1/2 -translate-y-1/2 flex items-center gap-2 z-20">
                <Search className="text-brand-neon w-6 h-6 group-focus-within:scale-125 transition-transform duration-300" />
              </div>
              <input
                type="text"
                placeholder="Search for dishes or restaurants..."
                value={search}
                onChange={(e) => setSearch(e.target.value)}
                className="w-full bg-white border-none rounded-[2.5rem] py-6 pl-16 pr-8 focus:outline-none focus:ring-8 focus:ring-white/30 transition-all shadow-[0_20px_50px_rgba(0,0,0,0.2)] text-base sm:text-xl font-black text-gray-900 placeholder:text-gray-300 italic"
              />
            </motion.div>
          </div>
        </section>
      )}

      {!selectedRestaurant && (
        <section className="mt-12">
          {/* Categories Bar */}
          <div>
            <div className="flex items-center justify-between mb-4 sm:mb-6">
              <h2 className="text-lg sm:text-xl font-bold text-gray-900 italic tracking-tight">What's on your mind?</h2>
            </div>
            <div className="flex gap-4 sm:gap-6 overflow-x-auto pb-4 snap-x hide-scrollbar -mx-4 px-4">
              {categories.map((cat) => (
                <button
                  key={cat.id}
                  onClick={() => setSelectedCategory(cat.name)}
                  className="flex flex-col items-center gap-2 sm:gap-3 snap-start shrink-0 group"
                >
                  <div className={cn(
                    "w-16 h-16 sm:w-20 sm:h-20 rounded-full overflow-hidden border-2 transition-all duration-300",
                    selectedCategory === cat.name 
                      ? "border-brand-neon scale-110 shadow-lg shadow-brand-neon/20" 
                      : "border-transparent group-hover:border-gray-200"
                  )}>
                    <img 
                      src={cat.image} 
                      alt={cat.name}
                      className="w-full h-full object-cover"
                      referrerPolicy="no-referrer"
                      loading="lazy"
                    />
                  </div>
                  <span className={cn(
                    "text-[10px] sm:text-xs font-bold transition-colors",
                    selectedCategory === cat.name ? "text-brand-neon" : "text-gray-500 group-hover:text-gray-900"
                  )}>
                    {cat.name}
                  </span>
                </button>
              ))}
            </div>
          </div>

          {/* Recommendation Section */}
          <div className="mt-8 sm:mt-12">
            <div className="flex items-center justify-between mb-4 sm:mb-6">
              <h2 className="text-lg sm:text-xl font-bold text-gray-900 italic tracking-tight">Recommended for you</h2>
            </div>
            <div className="flex gap-4 sm:gap-6 overflow-x-auto pb-4 snap-x hide-scrollbar -mx-4 px-4">
              {allRestaurants.slice(0, 5).map((restaurant) => (
                <div
                  key={`rec-${restaurant.id}`}
                  onClick={() => {
                    setSelectedRestaurant(restaurant.name);
                    setSelectedRestaurantId(restaurant.id);
                  }}
                  className="w-64 sm:w-80 snap-start shrink-0 group cursor-pointer"
                >
                  <div className="relative aspect-video rounded-2xl overflow-hidden mb-3">
                    <img 
                      src={restaurant.image} 
                      alt={restaurant.name}
                      className="w-full h-full object-cover group-hover:scale-110 transition-transform duration-500"
                      referrerPolicy="no-referrer"
                      loading="lazy"
                    />
                    <div className="absolute inset-0 bg-gradient-to-t from-black/60 via-transparent to-transparent" />
                    <div className="absolute bottom-3 left-3">
                      <h3 className="text-sm font-black text-white uppercase tracking-tight">{restaurant.name}</h3>
                    </div>
                  </div>
                </div>
              ))}
            </div>
          </div>
        </section>
      )}

      {/* Header for Restaurant Menu */}
      {selectedRestaurant && selectedRestaurantData && (
        <div className="mb-6">
          <button 
            onClick={() => setSelectedRestaurant(null)}
            className="flex items-center gap-2 text-gray-400 hover:text-brand-neon transition-colors mb-4 font-bold text-sm"
          >
            <ArrowLeft className="w-4 h-4" />
            Back
          </button>
          
          <div className="bg-white rounded-2xl p-4 border border-gray-100 relative overflow-hidden shadow-sm">
            <div className="flex items-start gap-4">
              {/* Restaurant Logo/Image */}
              <div className="w-20 h-20 rounded-2xl overflow-hidden border-2 border-white shadow-md shrink-0">
                <img 
                  src={selectedRestaurantData.image} 
                  alt={selectedRestaurant}
                  className="w-full h-full object-cover"
                  referrerPolicy="no-referrer"
                  loading="lazy"
                />
              </div>

              <div className="flex-1 min-w-0">
                <h2 className="text-xl sm:text-2xl font-black tracking-tight text-gray-900 leading-tight mb-1 truncate">
                  {selectedRestaurant}
                  {selectedRestaurantData.is_veg !== undefined && (
                    <span className={cn(
                      "ml-3 px-2 py-0.5 rounded text-[10px] border align-middle",
                      selectedRestaurantData.is_veg ? "bg-green-50 text-green-600 border-green-200" : "bg-red-50 text-red-600 border-red-200"
                    )}>
                      {selectedRestaurantData.is_veg ? 'VEG' : 'NON-VEG'}
                    </span>
                  )}
                </h2>
                <div className="flex items-center gap-1 text-gray-500 mb-2">
                  <MapPin className="w-3 h-3 text-brand-neon shrink-0" />
                  <span className="text-xs font-medium truncate">{selectedRestaurantData.address || selectedRestaurantData.location}</span>
                </div>
                
                <div className="flex items-center gap-3">
                  <div className="bg-brand-neon/10 text-brand-neon px-2 py-1 rounded-lg text-[10px] font-black uppercase tracking-tight flex items-center gap-1">
                    <Clock className="w-3 h-3" />
                    Delivery in 25-30 MINS
                  </div>
                  <div className="flex items-center gap-1 text-gray-500">
                    <Clock className="w-3 h-3 text-brand-neon" />
                    <span className="text-[10px] font-bold text-gray-700">{selectedRestaurantData.hours}</span>
                  </div>
                  <div className="flex items-center gap-1 text-gray-500">
                    <Phone className="w-3 h-3 text-brand-neon" />
                    <span className="text-[10px] font-bold text-gray-700">{selectedRestaurantData.phone}</span>
                  </div>
                </div>
              </div>

              <div className="hidden sm:flex items-center gap-4">
                <div className="bg-gray-50 px-4 py-2 rounded-xl border border-gray-100 text-center">
                  <span className="text-[8px] font-black text-brand-neon uppercase tracking-widest block">Live Deals</span>
                  <span className="text-xl font-black text-gray-900">{supabaseMenu.length}</span>
                </div>
              </div>
            </div>
          </div>
        </div>
      )}

      {/* Content Grid */}
      {loading || categoryLoading ? (
        <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-6">
          {[1, 2, 3].map(i => (
            <div key={i} className="bg-white aspect-video rounded-2xl animate-pulse border border-gray-100" />
          ))}
        </div>
      ) : !selectedRestaurant ? (
        // Restaurant List View
        allRestaurants.length > 0 ? (
          <>
            <div className="flex items-center justify-between mb-6">
              <h2 className="text-2xl font-black italic tracking-tighter text-gray-900 uppercase">
                {selectedCategory !== 'All' ? `Restaurants serving ${selectedCategory}` : 'All Restaurants'}
              </h2>
            </div>
            <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-6">
              <AnimatePresence mode="popLayout">
                {allRestaurants.map(restaurant => (
                  <motion.div
                    key={restaurant.id}
                    layout
                    initial={{ opacity: 0, y: 20 }}
                    animate={{ opacity: 1, y: 0 }}
                    exit={{ opacity: 0, scale: 0.95 }}
                    onClick={() => {
                      setSelectedRestaurant(restaurant.name);
                      if (restaurant.source === 'supabase') {
                        setSelectedRestaurantId(restaurant.id);
                      } else {
                        setSelectedRestaurantId(null);
                      }
                    }}
                    className="group bg-white rounded-3xl overflow-hidden border border-gray-100 hover:border-brand-neon/30 transition-all cursor-pointer shadow-sm hover:shadow-md"
                  >
                    <div className="relative h-48 sm:h-56 overflow-hidden">
                      <img 
                        src={restaurant.image} 
                        alt={restaurant.name}
                        className="w-full h-full object-cover group-hover:scale-110 transition-transform duration-500"
                        referrerPolicy="no-referrer"
                        loading="lazy"
                      />
                      <div className="absolute inset-0 bg-gradient-to-t from-black/80 via-transparent to-transparent" />
                      <div className="absolute bottom-4 left-4 right-4">
                        <div className="flex items-center gap-2 text-brand-neon text-xs font-black uppercase tracking-widest mb-1">
                          <Store className="w-3 h-3" />
                          Live Menu
                          {restaurant.is_veg !== undefined && (
                            <span className={cn(
                              "ml-auto px-2 py-0.5 rounded text-[8px] border",
                              restaurant.is_veg ? "bg-green-50 text-green-600 border-green-200" : "bg-red-50 text-red-600 border-red-200"
                            )}>
                              {restaurant.is_veg ? 'VEG' : 'NON-VEG'}
                            </span>
                          )}
                        </div>
                        <h3 className="text-xl font-black text-white italic tracking-tight leading-none uppercase truncate">{restaurant.name}</h3>
                      </div>
                    </div>
                    <div className="p-4 sm:p-5 flex items-center justify-between">
                      <div className="flex-1 min-w-0">
                        <div className="flex items-center gap-2 mb-2">
                          <div className="bg-brand-neon/10 text-brand-neon px-2 py-0.5 rounded-md text-[10px] font-black uppercase tracking-tight flex items-center gap-1">
                            <Clock className="w-2.5 h-2.5" />
                            25-30 MINS
                          </div>
                        </div>
                        <div className="flex items-center gap-1.5 text-gray-600 text-xs sm:text-sm font-bold">
                          <MapPin className="w-3.5 h-3.5 text-brand-neon shrink-0" />
                          {restaurant.address || restaurant.location}
                        </div>
                      </div>
                      <div className="bg-brand-neon/10 p-2 rounded-xl group-hover:bg-brand-neon transition-colors">
                        <ChevronRight className="w-5 h-5 text-brand-neon group-hover:text-white" />
                      </div>
                    </div>
                  </motion.div>
                ))}
              </AnimatePresence>
            </div>
            <div className="mt-12 text-center">
              <p className="text-gray-300 text-sm mb-4">Don't see enough variety?</p>
            </div>
          </>
        ) : (
          <div className="text-center py-20 bg-white rounded-3xl border border-dashed border-gray-200">
            <Flame className="w-12 h-12 text-gray-200 mx-auto mb-4" />
            <h3 className="text-xl font-bold mb-2 text-gray-900">No restaurants found</h3>
            <p className="text-gray-400 mb-6">Try searching for something else or check back later!</p>
            {(search || selectedLocation !== 'All' || selectedCategory !== 'All') && (
              <button 
                onClick={() => {
                  setSearch('');
                  setSelectedLocation('All');
                  setSelectedCategory('All');
                }}
                className="bg-brand-neon text-white px-6 py-2 rounded-xl font-bold hover:opacity-90 transition-opacity"
              >
                Reset All Filters
              </button>
            )}
          </div>
        )
      ) : (
        // Restaurant Menu View
        <div>
          {menuLoading ? (
            <div className="grid grid-cols-2 lg:grid-cols-3 gap-3 sm:gap-6">
              {[1, 2, 3, 4, 5, 6].map(i => (
                <div key={i} className="bg-white aspect-[4/5] rounded-3xl animate-pulse border border-gray-100" />
              ))}
            </div>
          ) : (
            <>
              {/* Offers Section */}
          {supabaseOffers.length > 0 && (
            <div className="mb-8">
              <h3 className="text-xl font-bold mb-4 flex items-center gap-2 text-gray-900">
                <Flame className="text-brand-neon w-5 h-5" /> 
                Active Offers
              </h3>
              <div className="grid grid-cols-2 sm:grid-cols-3 lg:grid-cols-4 gap-3 p-2">
                {supabaseOffers.map((offer) => (
                  <div key={offer.id} className="border border-dashed border-orange-300 bg-orange-50 rounded-lg p-3 flex flex-col justify-between shadow-sm">
                    <div>
                      {/* Chota Title */}
                      <h4 className="text-xs font-bold text-gray-800 truncate uppercase tracking-tight">
                        {offer.title}
                      </h4>
                      {/* Discount Value */}
                      <p className="text-lg font-black text-orange-600 leading-none mt-1">
                        {offer.discount_type === 'percentage' ? `${offer.value}%` : `₹${offer.value}`} 
                        <span className="text-[10px] font-medium text-orange-400 ml-1">OFF</span>
                      </p>
                    </div>

                    {/* Coupon Code Badge (Chota aur Highlighted) */}
                    <div className="mt-2 flex items-center justify-between bg-white border border-orange-200 rounded px-2 py-1">
                      <span className="text-[10px] font-mono font-bold text-gray-600 uppercase">
                        {offer.coupon_code}
                      </span>
                      <button 
                        onClick={() => {
                          navigator.clipboard.writeText(offer.coupon_code);
                          // Optional: Add a small feedback here if needed
                        }}
                        className="text-[9px] font-bold text-orange-600 hover:text-orange-700 uppercase"
                      >
                        Copy
                      </button>
                    </div>
                  </div>
                ))}
              </div>
            </div>
          )}

          <div className="grid grid-cols-2 sm:grid-cols-2 lg:grid-cols-3 gap-3 sm:gap-6">
            <AnimatePresence mode="popLayout">
              {/* Supabase Menu Items */}
              {filteredMenu.map(item => (
                <DealCard 
                  key={item.id} 
                  restaurantName={selectedRestaurant || ''}
                  deal={{
                    id: item.id,
                    restaurant_id: item.restaurant_id,
                    title: item.name,
                    restaurant_name: selectedRestaurant || '',
                    image_url: item.image_url || item.image || 'https://picsum.photos/seed/food/800/400',
                    original_price: parseFloat(item.original_price) || parseFloat(item.price) || 0,
                    discount_price: parseFloat(item.discount_price) || parseFloat(item.price) || 0,
                    start_time: new Date().toISOString(), 
                    end_time: new Date(Date.now() + 24 * 60 * 60 * 1000).toISOString(), // 24 hours from now
                    stock: item.stock !== undefined ? item.stock : 99,
                    is_veg: item.is_veg,
                    location: selectedRestaurantData?.address || selectedRestaurantData?.location || ''
                  }} 
                />
              ))}
            </AnimatePresence>
          </div>
          {filteredMenu.length === 0 && (
            <div className="text-center py-20 bg-white rounded-3xl border border-dashed border-gray-200">
              <p className="text-gray-400 mb-4">No items found in this category for this restaurant.</p>
              <button 
                onClick={() => setSelectedCategory('All')}
                className="text-brand-neon font-bold hover:underline"
              >
                Show Full Menu
              </button>
            </div>
          )}
        </>
      )}
    </div>
  )}
  {/* Sticky View Cart Bar */}
      <AnimatePresence>
        {cartItems.length > 0 && (
          <motion.div
            initial={{ y: 100, opacity: 0 }}
            animate={{ y: 0, opacity: 1 }}
            exit={{ y: 100, opacity: 0 }}
            className="fixed bottom-6 left-1/2 -translate-x-1/2 w-[calc(100%-2rem)] max-w-lg z-50"
          >
            <button
              onClick={() => navigate('/cart')}
              className="w-full bg-brand-neon text-white p-4 rounded-2xl shadow-2xl shadow-brand-neon/40 flex items-center justify-between font-black italic uppercase tracking-tight hover:scale-[1.02] active:scale-[0.98] transition-all"
            >
              <div className="flex items-center gap-3">
                <div className="bg-white/20 p-2 rounded-xl">
                  <ShoppingBag className="w-5 h-5" />
                </div>
                <div className="text-left">
                  <span className="text-[10px] block opacity-80 leading-none mb-1">{cartItems.length} Items Added</span>
                  <span className="text-sm block leading-none">{formatCurrency(cartTotal)}</span>
                </div>
              </div>
              <div className="flex items-center gap-2">
                <span>Order Items</span>
                <ChevronRight className="w-5 h-5" />
              </div>
            </button>
          </motion.div>
        )}
      </AnimatePresence>
    </div>
  );
}
