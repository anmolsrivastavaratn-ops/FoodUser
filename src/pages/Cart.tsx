"use client";

import React, { useState, useEffect } from 'react';
import { useNavigate } from 'react-router-dom';
import { useCart } from '../context/CartContext';
import { useAuth } from '../context/AuthContext';
import { formatCurrency, cn } from '../lib/utils';
import { Trash2, ArrowRight, ShoppingBag, AlertCircle, MapPin, Tag, CreditCard, Loader2, X, CheckCircle2, Phone, Shield } from 'lucide-react';
import { motion, AnimatePresence } from 'motion/react';
import { supabase } from '../lib/supabase';
import { createRazorpayOrder, openRazorpayCheckout, verifyRazorpayPayment } from '../lib/razorpay';

export function Cart() {
  const { items, removeFromCart, updateQuantity, total, clearCart } = useCart();
  const { user } = useAuth();
  const navigate = useNavigate();
  const [isCheckingOut, setIsCheckingOut] = useState(false);
  const [error, setError] = useState<string | null>(null);
  
  // Address Verification State
  const [showAddressModal, setShowAddressModal] = useState(false);
  const [isEditingAddress, setIsEditingAddress] = useState(false);
  const [addressForm, setAddressForm] = useState({
    pincode: '',
    street: '',
    city: '',
    state: '',
    landmark: '',
    phone: user?.phone || ''
  });
  
  // Pre-fill from user context if available
  const [phone, setPhone] = useState(user?.phone || '');
  const [address, setAddress] = useState(user?.address || '');
  
  // Update local state if user context changes (e.g. after login)
  useEffect(() => {
    if (user) {
      if (!phone) setPhone(user.phone || '');
      if (!address) setAddress(user.address || '');
      setAddressForm(prev => ({ ...prev, phone: user.phone || '' }));
    }
  }, [user]);
  
  // Coupon State
  const [couponCode, setCouponCode] = useState('');
  const [appliedCoupon, setAppliedCoupon] = useState<any>(null);
  const [couponError, setCouponError] = useState<string | null>(null);
  const [couponLoading, setCouponLoading] = useState(false);
  
  // Payment State - Online only (Razorpay)
  const [paymentMethod] = useState('ONLINE');

  const deliveryFee = total < 120 ? 32 : total < 170 ? 34 : 35;
  const platformFee = total < 100 ? 12 : total < 170 ? 13 : total <= 300 ? 15 : 16;
  const packagingFee = 10;
  
  let discountAmount = 0;
  if (appliedCoupon) {
    if (appliedCoupon.discount_type === 'percentage') {
      discountAmount = total * (appliedCoupon.value / 100);
    } else {
      discountAmount = appliedCoupon.value;
    }
  }
  
  const finalTotal = total + deliveryFee + platformFee + packagingFee - discountAmount;

  const handleApplyCoupon = async () => {
    const restaurantId = items[0]?.restaurant_id;
    if (!couponCode || !restaurantId) return;
    
    setCouponLoading(true);
    setCouponError(null);
    
    try {
      const cleanCode = couponCode.trim().toUpperCase();
      
      // Try restaurant specific coupon first
      let { data: offer, error } = await supabase
        .from('offers')
        .select('*')
        .eq('restaurant_id', restaurantId)
        .eq('coupon_code', cleanCode)
        .eq('is_active', true)
        .single();
        
      if (error || !offer) {
        // Try global coupon
        const { data: globalOffer, error: globalError } = await supabase
          .from('offers')
          .select('*')
          .is('restaurant_id', null)
          .eq('coupon_code', cleanCode)
          .eq('is_active', true)
          .single();
          
        if (globalError || !globalOffer) {
          throw new Error('Invalid or Expired Coupon!');
        }
        offer = globalOffer;
      }
      
      setAppliedCoupon(offer);
      setCouponCode('');
    } catch (err: any) {
      setCouponError(err.message || 'Something went wrong!');
      setAppliedCoupon(null);
    } finally {
      setCouponLoading(false);
    }
  };

  const removeCoupon = () => {
    setAppliedCoupon(null);
    setCouponError(null);
  };

  const handleCheckoutClick = () => {
    setShowAddressModal(true);
    setIsEditingAddress(false);
  };

  const handleCheckout = async () => {
    // If user has an address and is NOT editing, use the existing one
    // Otherwise, construct from form
    const finalAddress = (user?.address && !isEditingAddress) 
      ? user.address 
      : `${addressForm.street}, ${addressForm.landmark ? addressForm.landmark + ', ' : ''}${addressForm.city}, ${addressForm.state} - ${addressForm.pincode}`;
    
    const finalPhone = (user?.phone && !isEditingAddress)
      ? user.phone
      : addressForm.phone;

    if (!finalPhone || finalPhone.length < 10) {
      setError('Please enter a valid 10-digit phone number.');
      return;
    }

    if (!finalAddress || finalAddress.length < 10) {
      setError('Please enter a complete delivery address.');
      return;
    }

    setIsCheckingOut(true);
    setError(null);

    try {
      const restaurantId = items[0]?.restaurant_id || null;
      
      // Update user profile
      if (user) {
        await supabase
          .from('users')
          .upsert({ 
            id: user.id,
            name: user.name,
            address: finalAddress,
            phone: finalPhone,
            role: user.role || 'user'
          });
      }

      // Step 1: Create Razorpay order via Edge Function
      const razorpayOrder = await createRazorpayOrder(finalTotal);

      // Step 2: Open Razorpay checkout popup
      const paymentResult = await openRazorpayCheckout({
        orderId: razorpayOrder.id,
        keyId: razorpayOrder.key_id,
        amount: razorpayOrder.amount,
        currency: razorpayOrder.currency,
        customerName: user.name || 'Customer',
        customerPhone: finalPhone,
        description: `FlashBite Order - ${items.length} item(s)`,
      });

      // Step 3: Verify payment & create order via Edge Function
      const orderData = {
        restaurant_id: restaurantId,
        user_id: user.id,
        customer_name: user.name,
        customer_phone: finalPhone,
        delivery_address: finalAddress,
        items: items.map(i => ({ id: i.id, title: i.title, quantity: i.quantity, price: i.discount_price })),
        food_amount: total,
        delivery_fee: deliveryFee,
        platform_fee: platformFee,
        discount_amount: discountAmount,
        coupon_code: appliedCoupon ? appliedCoupon.coupon_code : null,
        total_amount: finalTotal,
      };

      const verification = await verifyRazorpayPayment({
        razorpay_order_id: paymentResult.razorpay_order_id,
        razorpay_payment_id: paymentResult.razorpay_payment_id,
        razorpay_signature: paymentResult.razorpay_signature,
        order_data: orderData,
      });

      if (verification.success) {
        setShowAddressModal(false);
        clearCart();
        navigate(`/order/${verification.order_id}`);
      }
    } catch (err: any) {
      if (err.message === 'Payment cancelled by user') {
        setError('Payment cancelled. You can try again.');
      } else {
        setError(err.message || 'Payment failed. Please try again.');
      }
    } finally {
      setIsCheckingOut(false);
    }
  };

  if (items.length === 0) {
    return (
      <div className="max-w-7xl mx-auto px-4 py-20 text-center">
        <div className="bg-gray-100 w-20 h-20 rounded-full flex items-center justify-center mx-auto mb-6">
          <ShoppingBag className="w-10 h-10 text-gray-300" />
        </div>
        <h2 className="text-3xl font-bold mb-4 text-gray-900">Your cart is empty</h2>
        <p className="text-gray-500 mb-8">Hurry up! Flash deals don't wait for anyone.</p>
        <button
          onClick={() => navigate('/')}
          className="bg-brand-neon text-white px-8 py-3 rounded-xl font-bold shadow-sm hover:opacity-90 transition-opacity"
        >
          Browse Deals
        </button>
      </div>
    );
  }

  return (
    <div className="max-w-3xl mx-auto px-4 py-12">
      <h1 className="text-3xl sm:text-4xl font-black mb-6 sm:mb-8 italic tracking-tighter text-gray-900 uppercase">YOUR <span className="text-brand-neon">BAG</span></h1>

      <div className="space-y-4 mb-8 sm:mb-10">
        <AnimatePresence mode="popLayout">
          {items.map((item) => (
            <motion.div
              key={item.id}
              layout
              initial={{ opacity: 0, x: -20 }}
              animate={{ opacity: 1, x: 0 }}
              exit={{ opacity: 0, x: 20 }}
              className="bg-white p-3 sm:p-4 rounded-2xl flex gap-3 sm:gap-4 items-center border border-gray-100 shadow-sm"
            >
              <img
                src={item.image_url}
                alt={item.title}
                className="w-16 h-16 sm:w-20 sm:h-20 rounded-xl object-cover shrink-0"
                referrerPolicy="no-referrer"
              />
              <div className="flex-1 min-w-0">
                <h3 className="font-bold text-sm sm:text-lg text-gray-900 truncate">{item.title}</h3>
                <p className="text-gray-500 text-xs sm:text-sm truncate">{item.restaurant_name}</p>
                <div className="flex items-center gap-2 mt-1">
                  <span className="text-brand-neon font-bold text-sm sm:text-base">{formatCurrency(item.discount_price)}</span>
                </div>
              </div>
              
              <div className="flex items-center gap-2 sm:gap-3 bg-gray-50 rounded-xl p-1 border border-gray-100">
                <button
                  onClick={() => updateQuantity(item.id, item.quantity - 1)}
                  className="w-7 h-7 sm:w-8 sm:h-8 flex items-center justify-center rounded-lg hover:bg-gray-200 text-gray-500 transition-colors text-sm sm:text-base"
                >
                  -
                </button>
                <span className="w-3 sm:w-4 text-center font-bold text-xs sm:text-sm text-gray-700">{item.quantity}</span>
                <button
                  onClick={() => updateQuantity(item.id, item.quantity + 1)}
                  className="w-7 h-7 sm:w-8 sm:h-8 flex items-center justify-center rounded-lg hover:bg-gray-200 text-gray-500 transition-colors text-sm sm:text-base"
                >
                  +
                </button>
              </div>

              <button
                onClick={() => removeFromCart(item.id)}
                className="p-1.5 sm:p-2 text-gray-300 hover:text-brand-red transition-colors ml-1 sm:ml-2"
              >
                <Trash2 className="w-4 h-4 sm:w-5 sm:h-5" />
              </button>
            </motion.div>
          ))}
        </AnimatePresence>
      </div>

      {error && (
        <div className="bg-brand-red/10 border border-brand-red/20 p-4 rounded-xl flex items-center gap-3 text-brand-red mb-6">
          <AlertCircle className="w-5 h-5" />
          <p className="text-sm font-medium">{error}</p>
        </div>
      )}

      <div className="grid md:grid-cols-2 gap-6 mb-6">
        {/* Delivery Details */}
        <div className="bg-white p-6 rounded-3xl border border-gray-100 space-y-4 shadow-sm">
          <h3 className="font-bold text-lg mb-4 text-gray-900">Delivery Details</h3>
          <div className="space-y-2">
            <label className="text-sm font-bold text-gray-400">Phone Number for Updates</label>
            <input
              type="tel"
              placeholder="Enter 10-digit mobile number"
              value={phone}
              onChange={(e) => setPhone(e.target.value.replace(/\D/g, '').slice(0, 10))}
              className="w-full bg-gray-50 border border-gray-200 rounded-xl p-3 focus:border-brand-neon outline-none transition-colors text-gray-700"
            />
          </div>

          <div className="space-y-2">
            <label className="text-sm font-bold text-gray-400">Delivery Address</label>
            <div className="relative">
              <MapPin className="absolute left-3 top-3.5 w-5 h-5 text-gray-300" />
              <textarea
                placeholder="Enter full delivery address"
                value={address}
                onChange={(e) => setAddress(e.target.value)}
                rows={2}
                className="w-full bg-gray-50 border border-gray-200 rounded-xl p-3 pl-10 focus:border-brand-neon outline-none transition-colors resize-none text-gray-700"
              />
            </div>
          </div>
        </div>

        {/* Offers & Payment */}
        <div className="space-y-6">
          {/* Coupon Section */}
          <div className="bg-white p-6 rounded-3xl border border-gray-100 shadow-sm">
            <h3 className="font-bold text-lg mb-4 flex items-center gap-2 text-gray-900">
              <Tag className="w-5 h-5 text-brand-neon" />
              Apply Coupon
            </h3>
            
            {appliedCoupon ? (
              <div className="bg-brand-neon/5 border border-brand-neon/20 p-3 rounded-xl flex items-center justify-between">
                <div>
                  <p className="text-brand-neon font-bold">{appliedCoupon.coupon_code}</p>
                  <p className="text-xs text-brand-neon/70">
                    Applied {appliedCoupon.discount_type === 'percentage' ? `${appliedCoupon.value}%` : `₹${appliedCoupon.value}`} OFF
                  </p>
                </div>
                <button onClick={removeCoupon} className="text-gray-400 hover:text-gray-600 text-sm font-bold">
                  Remove
                </button>
              </div>
            ) : (
              <div className="space-y-2">
                <div className="flex gap-2">
                  <input
                    type="text"
                    placeholder="Enter coupon code"
                    value={couponCode}
                    onChange={(e) => setCouponCode(e.target.value.toUpperCase())}
                    className="flex-1 bg-gray-50 border border-gray-200 rounded-xl p-3 focus:border-brand-neon outline-none transition-colors uppercase text-gray-700"
                  />
                  <button
                    onClick={handleApplyCoupon}
                    disabled={!couponCode || couponLoading}
                    className="bg-gray-100 hover:bg-gray-200 text-gray-600 px-4 rounded-xl font-bold transition-colors disabled:opacity-50 flex items-center justify-center min-w-[80px]"
                  >
                    {couponLoading ? <Loader2 className="w-5 h-5 animate-spin" /> : 'Apply'}
                  </button>
                </div>
                {couponError && <p className="text-brand-red text-xs">{couponError}</p>}
              </div>
            )}
          </div>

          {/* Payment Method Section */}
          <div className="bg-white p-6 rounded-3xl border border-gray-100 shadow-sm">
            <h3 className="font-bold text-lg mb-4 text-gray-900">Payment Method</h3>
            <div className="space-y-3">
              <div className="flex items-center gap-3 p-4 rounded-xl border-2 border-brand-neon bg-brand-neon/5">
                <CreditCard className="w-5 h-5 text-brand-neon" />
                <div className="flex-1">
                  <span className="text-gray-900 font-bold">Pay Online</span>
                  <p className="text-xs text-gray-400 mt-0.5">UPI, Cards, Wallets, Net Banking</p>
                </div>
                <Shield className="w-4 h-4 text-green-500" />
              </div>
              <div className="flex items-center gap-2 justify-center">
                <Shield className="w-3 h-3 text-green-500" />
                <p className="text-[10px] text-gray-400 font-bold uppercase tracking-widest">Secured by Razorpay</p>
              </div>
            </div>
          </div>
        </div>
      </div>

      <div className="bg-white p-6 rounded-3xl border border-gray-100 shadow-sm">
        <div className="space-y-3 mb-6 pb-6 border-b border-gray-100">
          <div className="flex justify-between text-gray-500">
            <span>Item Total</span>
            <span>{formatCurrency(total)}</span>
          </div>
          <div className="flex justify-between text-gray-500">
            <span>Delivery Fee</span>
            <span>{formatCurrency(deliveryFee)}</span>
          </div>
          <div className="flex justify-between text-gray-500">
            <span>Platform Fee</span>
            <span>{formatCurrency(platformFee)}</span>
          </div>
          <div className="flex justify-between text-gray-500">
            <span>Restaurant Packaging</span>
            <span>{formatCurrency(packagingFee)}</span>
          </div>
          {appliedCoupon && (
            <div className="flex justify-between text-brand-neon font-medium">
              <span>Discount ({appliedCoupon.coupon_code})</span>
              <span>-{formatCurrency(discountAmount)}</span>
            </div>
          )}
        </div>

        <div className="flex justify-between items-center mb-6">
          <span className="text-gray-400 font-medium">Total Amount</span>
          <span className="text-3xl font-black text-brand-neon">{formatCurrency(finalTotal)}</span>
        </div>

        <button
          onClick={handleCheckoutClick}
          disabled={isCheckingOut}
          className={cn(
            "w-full py-4 rounded-2xl font-black text-lg flex items-center justify-center gap-2 transition-all shadow-sm",
            isCheckingOut
              ? "bg-gray-100 text-gray-400 cursor-not-allowed"
              : "bg-brand-neon text-white hover:opacity-90 active:scale-[0.98]"
          )}
        >
          {isCheckingOut ? 'Placing Order...' : 'Place Order'}
          {!isCheckingOut && <ArrowRight className="w-6 h-6" />}
        </button>
        
        <p className="text-center text-gray-300 text-xs mt-4">
          By placing order, you agree to our terms. Deals are subject to availability.
        </p>
      </div>

      {/* Address Verification Modal */}
      <AnimatePresence>
        {showAddressModal && (
          <div className="fixed inset-0 z-[2000] flex items-center justify-center p-4 bg-black/60 backdrop-blur-sm">
            <motion.div
              initial={{ scale: 0.9, opacity: 0, y: 20 }}
              animate={{ scale: 1, opacity: 1, y: 0 }}
              exit={{ scale: 0.9, opacity: 0, y: 20 }}
              className="bg-white rounded-3xl w-full max-w-lg shadow-2xl overflow-hidden"
            >
              <div className="p-6 border-b border-gray-100 flex items-center justify-between bg-brand-neon/5">
                <h2 className="text-xl font-black italic tracking-tighter uppercase">VERIFY <span className="text-brand-neon">ADDRESS</span></h2>
                <button onClick={() => setShowAddressModal(false)} className="p-2 hover:bg-white rounded-full transition-colors">
                  <X className="w-5 h-5 text-gray-400" />
                </button>
              </div>

              <div className="p-6 max-h-[70vh] overflow-y-auto custom-scrollbar">
                {error && (
                  <div className="bg-brand-red/10 border border-brand-red/20 p-3 rounded-xl flex items-center gap-2 text-brand-red mb-4">
                    <AlertCircle className="w-4 h-4 shrink-0" />
                    <p className="text-xs font-bold">{error}</p>
                  </div>
                )}

                {user?.address && !isEditingAddress ? (
                  <div className="space-y-6">
                    <div className="bg-gray-50 p-4 rounded-2xl border border-gray-100">
                      <p className="text-[10px] font-black text-gray-400 uppercase tracking-widest mb-2">Current Delivery Address</p>
                      <div className="flex items-start gap-3">
                        <MapPin className="w-5 h-5 text-brand-neon shrink-0 mt-1" />
                        <p className="text-gray-700 font-bold leading-relaxed">{user.address}</p>
                      </div>
                    </div>
                    
                    <div className="bg-gray-50 p-4 rounded-2xl border border-gray-100">
                      <p className="text-[10px] font-black text-gray-400 uppercase tracking-widest mb-2">Contact Number</p>
                      <div className="flex items-center gap-3">
                        <Phone className="w-5 h-5 text-brand-neon shrink-0" />
                        <p className="text-gray-700 font-bold">{user.phone || phone}</p>
                      </div>
                    </div>

                    <div className="flex flex-col gap-3">
                      <button
                        onClick={handleCheckout}
                        className="w-full bg-brand-neon text-white py-4 rounded-2xl font-black uppercase tracking-widest hover:opacity-90 transition-all shadow-lg shadow-brand-neon/30 flex items-center justify-center gap-2"
                      >
                        Confirm & Place Order <CheckCircle2 className="w-5 h-5" />
                      </button>
                      <button
                        onClick={() => setIsEditingAddress(true)}
                        className="w-full bg-gray-100 text-gray-600 py-3 rounded-2xl font-bold hover:bg-gray-200 transition-all"
                      >
                        Edit Address
                      </button>
                    </div>
                  </div>
                ) : (
                  <div className="space-y-4">
                    <p className="text-sm font-bold text-gray-500 mb-4">Please provide your delivery details to continue.</p>
                    
                    <div className="grid grid-cols-2 gap-4">
                      <div className="space-y-1.5">
                        <label className="text-[10px] font-black text-gray-400 uppercase tracking-widest ml-1">Pincode</label>
                        <input
                          type="text"
                          placeholder="6-digit Pincode"
                          value={addressForm.pincode}
                          onChange={(e) => setAddressForm({ ...addressForm, pincode: e.target.value.replace(/\D/g, '').slice(0, 6) })}
                          className="w-full bg-gray-50 border border-gray-200 rounded-xl p-3 focus:border-brand-neon outline-none transition-colors font-bold text-gray-700"
                        />
                      </div>
                      <div className="space-y-1.5">
                        <label className="text-[10px] font-black text-gray-400 uppercase tracking-widest ml-1">Mobile Number</label>
                        <input
                          type="tel"
                          placeholder="10-digit Mobile"
                          value={addressForm.phone}
                          onChange={(e) => setAddressForm({ ...addressForm, phone: e.target.value.replace(/\D/g, '').slice(0, 10) })}
                          className="w-full bg-gray-50 border border-gray-200 rounded-xl p-3 focus:border-brand-neon outline-none transition-colors font-bold text-gray-700"
                        />
                      </div>
                    </div>

                    <div className="space-y-1.5">
                      <label className="text-[10px] font-black text-gray-400 uppercase tracking-widest ml-1">Street Name / House No.</label>
                      <input
                        type="text"
                        placeholder="e.g. Flat 402, Sunshine Apts"
                        value={addressForm.street}
                        onChange={(e) => setAddressForm({ ...addressForm, street: e.target.value })}
                        className="w-full bg-gray-50 border border-gray-200 rounded-xl p-3 focus:border-brand-neon outline-none transition-colors font-bold text-gray-700"
                      />
                    </div>

                    <div className="grid grid-cols-2 gap-4">
                      <div className="space-y-1.5">
                        <label className="text-[10px] font-black text-gray-400 uppercase tracking-widest ml-1">City</label>
                        <input
                          type="text"
                          placeholder="City Name"
                          value={addressForm.city}
                          onChange={(e) => setAddressForm({ ...addressForm, city: e.target.value })}
                          className="w-full bg-gray-50 border border-gray-200 rounded-xl p-3 focus:border-brand-neon outline-none transition-colors font-bold text-gray-700"
                        />
                      </div>
                      <div className="space-y-1.5">
                        <label className="text-[10px] font-black text-gray-400 uppercase tracking-widest ml-1">State</label>
                        <input
                          type="text"
                          placeholder="State Name"
                          value={addressForm.state}
                          onChange={(e) => setAddressForm({ ...addressForm, state: e.target.value })}
                          className="w-full bg-gray-50 border border-gray-200 rounded-xl p-3 focus:border-brand-neon outline-none transition-colors font-bold text-gray-700"
                        />
                      </div>
                    </div>

                    <div className="space-y-1.5">
                      <label className="text-[10px] font-black text-gray-400 uppercase tracking-widest ml-1">Landmark (Optional)</label>
                      <input
                        type="text"
                        placeholder="e.g. Near City Mall"
                        value={addressForm.landmark}
                        onChange={(e) => setAddressForm({ ...addressForm, landmark: e.target.value })}
                        className="w-full bg-gray-50 border border-gray-200 rounded-xl p-3 focus:border-brand-neon outline-none transition-colors font-bold text-gray-700"
                      />
                    </div>

                    <button
                      onClick={handleCheckout}
                      disabled={isCheckingOut || !addressForm.pincode || !addressForm.street || !addressForm.city || !addressForm.state || addressForm.phone.length < 10}
                      className="w-full bg-brand-neon text-white py-4 rounded-2xl font-black uppercase tracking-widest hover:opacity-90 transition-all shadow-lg shadow-brand-neon/30 disabled:opacity-50 disabled:cursor-not-allowed mt-4 flex items-center justify-center gap-2"
                    >
                      {isCheckingOut ? (
                        <>
                          <Loader2 className="w-5 h-5 animate-spin" />
                          Processing...
                        </>
                      ) : (
                        'Save & Place Order'
                      )}
                    </button>
                  </div>
                )}
              </div>
            </motion.div>
          </div>
        )}
      </AnimatePresence>
    </div>
  );
}
