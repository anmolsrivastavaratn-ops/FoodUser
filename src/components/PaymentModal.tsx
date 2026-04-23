import React, { useState, useEffect, useRef, useCallback } from 'react';
import { motion, AnimatePresence } from 'motion/react';
import {
  Shield,
  Lock,
  CheckCircle2,
  AlertCircle,
  Loader2,
  ArrowRight,
  CreditCard,
  Smartphone,
  X,
  RefreshCw,
  ChevronDown,
  MapPin,
  IndianRupee,
  Zap,
} from 'lucide-react';
import { formatCurrency } from '../lib/utils';
import { createRazorpayOrder, openRazorpayCheckout, verifyRazorpayPayment } from '../lib/razorpay';
import { supabase } from '../lib/supabase';

interface PaymentModalProps {
  isOpen: boolean;
  onClose: () => void;
  orderData: {
    restaurant_id: string | null;
    user_id: string;
    customer_name: string;
    customer_phone: string;
    delivery_address: string;
    items: any[];
    food_amount: number;
    delivery_fee: number;
    platform_fee: number;
    discount_amount: number;
    coupon_code: string | null;
    total_amount: number;
  };
  onSuccess: (orderId: string) => void;
  onCancel: (error?: string) => void;
}

type PaymentStep = 'READY' | 'CREATING_ORDER' | 'WAITING_PAYMENT' | 'VERIFYING' | 'SUCCESS' | 'FAILED';

export function PaymentModal({ isOpen, onClose, orderData, onSuccess, onCancel }: PaymentModalProps) {
  const [step, setStep] = useState<PaymentStep>('READY');
  const [error, setError] = useState<string | null>(null);
  const [draftOrderId, setDraftOrderId] = useState<string | null>(null);
  const [showDetails, setShowDetails] = useState(false);
  const isProcessingRef = useRef(false);

  useEffect(() => {
    if (isOpen) {
      setStep('READY');
      setError(null);
      setDraftOrderId(null);
      isProcessingRef.current = false;
    }
  }, [isOpen]);

  const handlePayNow = useCallback(async () => {
    if (isProcessingRef.current) return;
    isProcessingRef.current = true;

    try {
      setStep('CREATING_ORDER');
      setError(null);

      let currentDraftId = draftOrderId;

      if (!currentDraftId) {
        const { data: draft, error: draftErr } = await supabase
          .from('orders')
          .insert([{
            ...orderData,
            status: 'AWAITING_PAYMENT',
            payment_method: 'ONLINE',
            payment_status: 'pending',
            payment_verified: false,
          }])
          .select('id')
          .single();

        if (draftErr) {
          console.error('[FlashBite Pay] Draft order failed:', draftErr);
          throw new Error('Could not initialize order. Please check your connection.');
        }

        currentDraftId = draft.id;
        setDraftOrderId(currentDraftId);
        console.log('[FlashBite Pay] Draft order created:', currentDraftId);
      } else {
        console.log('[FlashBite Pay] Reusing draft order:', currentDraftId);
      }

      const rzpOrder = await createRazorpayOrder(orderData.total_amount);

      setStep('WAITING_PAYMENT');
      const paymentResult = await openRazorpayCheckout({
        orderId: rzpOrder.id,
        keyId: rzpOrder.key_id,
        amount: rzpOrder.amount,
        currency: rzpOrder.currency,
        customerName: orderData.customer_name,
        customerPhone: orderData.customer_phone,
        description: `FlashBite Order`,
      });

      setStep('VERIFYING');
      const verification = await verifyRazorpayPayment({
        razorpay_order_id: paymentResult.razorpay_order_id,
        razorpay_payment_id: paymentResult.razorpay_payment_id,
        razorpay_signature: paymentResult.razorpay_signature,
        order_data: {
          id: currentDraftId,
          ...orderData,
        },
      });

      if (verification.success) {
        setStep('SUCCESS');
        setTimeout(() => {
          onSuccess(verification.order_id);
        }, 1800);
      } else {
        throw new Error('Payment could not be verified. Please contact support.');
      }

    } catch (err: any) {
      console.error('[FlashBite Pay] Error:', err);
      setStep('FAILED');

      if (err.message === 'Payment cancelled by user') {
        setError('You cancelled the payment. Tap below to try again.');
      } else {
        setError(err.message || 'Something went wrong. Please try again.');
      }
    } finally {
      isProcessingRef.current = false;
    }
  }, [orderData, draftOrderId, onSuccess]);

  if (!isOpen) return null;

  const isLoading = step === 'CREATING_ORDER' || step === 'VERIFYING';
  const canClose = step === 'READY' || step === 'FAILED' || step === 'WAITING_PAYMENT';

  const stepLabels = [
    { key: 'CREATING_ORDER', label: 'Init' },
    { key: 'WAITING_PAYMENT', label: 'Pay' },
    { key: 'VERIFYING', label: 'Verify' },
    { key: 'SUCCESS', label: 'Done' },
  ];
  const stepKeys = stepLabels.map(s => s.key);
  const currentStepIndex = stepKeys.indexOf(step);

  // Header gradient based on step
  const headerGradient = step === 'SUCCESS'
    ? 'from-emerald-500 via-green-500 to-emerald-600'
    : step === 'FAILED'
      ? 'from-red-500 via-red-600 to-rose-600'
      : 'from-[#FF5200] via-orange-500 to-amber-500';

  return (
    <div className="fixed inset-0 z-[3000] flex flex-col justify-end sm:justify-center sm:items-center">
      {/* Backdrop */}
      <motion.div
        initial={{ opacity: 0 }}
        animate={{ opacity: 1 }}
        exit={{ opacity: 0 }}
        className="absolute inset-0 bg-black/70 backdrop-blur-sm"
        onClick={() => canClose && onClose()}
      />

      {/* Modal */}
      <motion.div
        initial={{ y: 100, opacity: 0 }}
        animate={{ y: 0, opacity: 1 }}
        exit={{ y: 100, opacity: 0 }}
        transition={{ type: 'spring', damping: 28, stiffness: 350 }}
        className="relative w-full sm:max-w-md bg-white rounded-t-[2rem] sm:rounded-[2rem] shadow-2xl overflow-hidden max-h-[92vh] flex flex-col"
      >
        {/* Drag Handle (mobile) */}
        <div className="flex justify-center pt-3 pb-1 sm:hidden">
          <div className="w-10 h-1.5 rounded-full bg-gray-200" />
        </div>

        {/* ═══ Header with Logo ═══ */}
        <div className={`bg-gradient-to-r ${headerGradient} px-6 pt-6 pb-5 transition-all duration-500`}>
          {/* Close Button */}
          {canClose && (
            <button
              onClick={onClose}
              className="absolute top-4 right-4 z-10 p-2 rounded-xl bg-white/15 hover:bg-white/25 transition-colors"
            >
              <X className="w-5 h-5 text-white" />
            </button>
          )}

          {/* Logo + Brand */}
          <div className="flex items-center gap-4 mb-5">
            <div className="relative w-14 h-14 rounded-2xl bg-white/95 shadow-lg flex items-center justify-center shrink-0 overflow-hidden border-2 border-white/40">
              {/* Glossy */}
              <div className="absolute inset-0 bg-gradient-to-tr from-white/40 to-transparent opacity-60" />
              <Zap className="absolute inset-0 w-full h-full text-[#FF5200]/10 -rotate-12 scale-150 translate-x-1 translate-y-1" />
              <div className="relative z-10 flex flex-col items-center justify-center leading-none">
                <span className="text-base font-black italic tracking-tighter text-[#FF5200] drop-shadow-sm">FB</span>
                <div className="w-6 h-0.5 bg-[#FF5200] rounded-full mt-0.5" />
              </div>
            </div>
            <div className="flex-1 min-w-0">
              <h2 className="text-xl font-black text-white tracking-tight italic">
                FLASH<span className="text-white/80">BITE</span>
              </h2>
              <p className="text-[10px] font-bold text-white/60 uppercase tracking-[0.2em] mt-0.5">
                Secure Payment
              </p>
            </div>
          </div>

          {/* Status Banner */}
          <motion.div
            key={step}
            initial={{ opacity: 0, y: 10 }}
            animate={{ opacity: 1, y: 0 }}
            className="bg-white/15 backdrop-blur-sm rounded-2xl px-4 py-3 flex items-center gap-3 border border-white/10"
          >
            <div className="w-10 h-10 rounded-xl bg-white/20 flex items-center justify-center shrink-0">
              {step === 'READY' && <CreditCard className="w-5 h-5 text-white" />}
              {step === 'CREATING_ORDER' && <Loader2 className="w-5 h-5 text-white animate-spin" />}
              {step === 'WAITING_PAYMENT' && <Smartphone className="w-5 h-5 text-white" />}
              {step === 'VERIFYING' && <Shield className="w-5 h-5 text-white animate-pulse" />}
              {step === 'SUCCESS' && <CheckCircle2 className="w-5 h-5 text-white" />}
              {step === 'FAILED' && <AlertCircle className="w-5 h-5 text-white" />}
            </div>
            <div className="flex-1 min-w-0">
              <p className="text-sm font-black text-white leading-tight">
                {step === 'READY' && 'Ready to Pay'}
                {step === 'CREATING_ORDER' && 'Setting Up...'}
                {step === 'WAITING_PAYMENT' && 'Complete Payment'}
                {step === 'VERIFYING' && 'Verifying...'}
                {step === 'SUCCESS' && 'Payment Successful! 🎉'}
                {step === 'FAILED' && 'Payment Failed'}
              </p>
              <p className="text-[11px] text-white/70 font-medium mt-0.5 line-clamp-2">
                {step === 'READY' && 'Review order & tap Pay Now'}
                {step === 'CREATING_ORDER' && 'Initializing secure payment...'}
                {step === 'WAITING_PAYMENT' && 'Complete in Razorpay window'}
                {step === 'VERIFYING' && 'Confirming with your bank...'}
                {step === 'SUCCESS' && 'Your order has been placed'}
                {step === 'FAILED' && (error || 'Something went wrong')}
              </p>
            </div>
          </motion.div>
        </div>

        {/* ═══ Body ═══ */}
        <div className="flex-1 overflow-y-auto px-5 py-5 space-y-4">

          {/* Amount Card */}
          <div className="bg-gradient-to-br from-gray-50 to-orange-50/30 rounded-2xl p-5 border border-gray-100/80 shadow-sm">
            <div className="flex items-center justify-between">
              <div>
                <p className="text-[10px] font-black text-gray-400 uppercase tracking-[0.15em] mb-1">Total Payable</p>
                <p className="text-3xl font-black text-gray-900 flex items-center gap-0.5">
                  <IndianRupee className="w-6 h-6 text-gray-400" />
                  {orderData.total_amount.toFixed(0)}
                </p>
              </div>
              <div className="flex flex-col items-end gap-1.5">
                <div className="flex items-center gap-1.5 bg-green-50 px-2.5 py-1 rounded-full border border-green-100">
                  <Lock className="w-3 h-3 text-green-600" />
                  <span className="text-[9px] font-black text-green-700 uppercase tracking-wider">Secure</span>
                </div>
                <div className="flex items-center gap-1.5 bg-green-50 px-2.5 py-1 rounded-full border border-green-100">
                  <Shield className="w-3 h-3 text-green-600" />
                  <span className="text-[9px] font-black text-green-700 uppercase tracking-wider">Encrypted</span>
                </div>
              </div>
            </div>
          </div>

          {/* Order Summary Toggle */}
          <button
            onClick={() => setShowDetails(!showDetails)}
            className="w-full flex items-center justify-between px-4 py-3.5 bg-white rounded-2xl border border-gray-100 hover:bg-gray-50/80 transition-colors shadow-sm"
          >
            <span className="text-xs font-bold text-gray-500 uppercase tracking-wider">
              {orderData.items.length} item{orderData.items.length > 1 ? 's' : ''} in order
            </span>
            <ChevronDown className={`w-4 h-4 text-gray-400 transition-transform duration-300 ${showDetails ? 'rotate-180' : ''}`} />
          </button>

          <AnimatePresence>
            {showDetails && (
              <motion.div
                initial={{ height: 0, opacity: 0 }}
                animate={{ height: 'auto', opacity: 1 }}
                exit={{ height: 0, opacity: 0 }}
                transition={{ duration: 0.25 }}
                className="overflow-hidden"
              >
                <div className="bg-white rounded-2xl border border-gray-100 p-4 space-y-3 shadow-sm">
                  {orderData.items.map((item: any, i: number) => (
                    <div key={i} className="flex justify-between items-center py-1">
                      <div className="flex-1 min-w-0">
                        <p className="text-sm font-bold text-gray-800 truncate">{item.title}</p>
                        <p className="text-xs text-gray-400 mt-0.5">× {item.quantity}</p>
                      </div>
                      <span className="text-sm font-bold text-gray-600 ml-3 shrink-0">
                        {formatCurrency(item.price * item.quantity)}
                      </span>
                    </div>
                  ))}
                  <div className="border-t border-gray-100 pt-3 space-y-2">
                    <div className="flex justify-between text-xs text-gray-400">
                      <span>Delivery</span>
                      <span>{formatCurrency(orderData.delivery_fee)}</span>
                    </div>
                    <div className="flex justify-between text-xs text-gray-400">
                      <span>Platform Fee</span>
                      <span>{formatCurrency(orderData.platform_fee)}</span>
                    </div>
                    {orderData.discount_amount > 0 && (
                      <div className="flex justify-between text-xs text-green-500 font-bold">
                        <span>Discount</span>
                        <span>-{formatCurrency(orderData.discount_amount)}</span>
                      </div>
                    )}
                  </div>
                </div>

                {/* Delivery Address */}
                <div className="mt-3 bg-white rounded-2xl border border-gray-100 p-4 shadow-sm">
                  <div className="flex items-start gap-3">
                    <div className="w-8 h-8 rounded-xl bg-[#FF5200]/10 flex items-center justify-center shrink-0 mt-0.5">
                      <MapPin className="w-4 h-4 text-[#FF5200]" />
                    </div>
                    <div>
                      <p className="text-[10px] font-black text-gray-400 uppercase tracking-[0.15em] mb-1">Delivering To</p>
                      <p className="text-xs font-bold text-gray-700 leading-relaxed">{orderData.delivery_address}</p>
                    </div>
                  </div>
                </div>
              </motion.div>
            )}
          </AnimatePresence>

          {/* Progress Steps */}
          {step !== 'READY' && step !== 'FAILED' && (
            <div className="bg-white rounded-2xl border border-gray-100 p-4 shadow-sm">
              <div className="flex items-center gap-2">
                {stepLabels.map((s, i) => {
                  const isActive = s.key === step;
                  const isDone = currentStepIndex > i;
                  return (
                    <React.Fragment key={s.key}>
                      <div className={`w-8 h-8 rounded-full flex items-center justify-center shrink-0 transition-all duration-500 ${
                        isDone ? 'bg-green-500 shadow-md shadow-green-500/30' : isActive ? 'bg-[#FF5200] shadow-md shadow-[#FF5200]/30 animate-pulse' : 'bg-gray-200'
                      }`}>
                        {isDone ? (
                          <CheckCircle2 className="w-4 h-4 text-white" />
                        ) : (
                          <span className="text-[10px] font-black text-white">{i + 1}</span>
                        )}
                      </div>
                      {i < stepLabels.length - 1 && (
                        <div className={`flex-1 h-1 rounded-full transition-all duration-500 ${
                          isDone ? 'bg-green-500' : 'bg-gray-200'
                        }`} />
                      )}
                    </React.Fragment>
                  );
                })}
              </div>
              <div className="flex justify-between mt-2.5 px-1">
                {stepLabels.map(s => (
                  <span key={s.key} className="text-[9px] font-bold text-gray-400 uppercase tracking-wider">{s.label}</span>
                ))}
              </div>
            </div>
          )}
        </div>

        {/* ═══ Footer Actions ═══ */}
        <div className="px-5 pb-5 pt-3 border-t border-gray-100 bg-white space-y-3">
          {step === 'READY' && (
            <button
              onClick={handlePayNow}
              className="w-full bg-gradient-to-r from-[#FF5200] to-orange-500 text-white py-4 rounded-2xl font-black text-base uppercase tracking-widest shadow-lg shadow-[#FF5200]/30 hover:shadow-xl hover:shadow-[#FF5200]/40 active:scale-[0.98] transition-all flex items-center justify-center gap-2.5"
            >
              <Lock className="w-5 h-5" />
              Pay {formatCurrency(orderData.total_amount)}
              <ArrowRight className="w-5 h-5" />
            </button>
          )}

          {step === 'FAILED' && (
            <>
              <button
                onClick={handlePayNow}
                className="w-full bg-gradient-to-r from-[#FF5200] to-orange-500 text-white py-4 rounded-2xl font-black text-sm uppercase tracking-widest shadow-lg shadow-[#FF5200]/30 active:scale-[0.98] transition-all flex items-center justify-center gap-2.5"
              >
                <RefreshCw className="w-5 h-5" />
                Retry Payment
              </button>
              <button
                onClick={onClose}
                className="w-full bg-gray-100 text-gray-600 py-3.5 rounded-2xl font-bold text-sm hover:bg-gray-200 transition-all"
              >
                Back to Cart
              </button>
            </>
          )}

          {step === 'SUCCESS' && (
            <div className="bg-green-50 border border-green-200 p-4 rounded-2xl flex items-center gap-3">
              <Loader2 className="w-5 h-5 text-green-600 animate-spin shrink-0" />
              <span className="text-sm font-bold text-green-700">Taking you to order tracking...</span>
            </div>
          )}

          {isLoading && (
            <div className="bg-amber-50 border border-amber-200 p-4 rounded-2xl flex items-center gap-3">
              <Loader2 className="w-5 h-5 text-amber-600 animate-spin shrink-0" />
              <span className="text-xs font-bold text-amber-700">Do not close this screen or switch apps</span>
            </div>
          )}

          {step === 'WAITING_PAYMENT' && (
            <div className="bg-blue-50 border border-blue-200 p-4 rounded-2xl flex items-center gap-3">
              <Smartphone className="w-5 h-5 text-blue-600 shrink-0" />
              <span className="text-xs font-bold text-blue-700">Complete payment in the Razorpay window. If redirected to bank, come back here after completing.</span>
            </div>
          )}

          {/* Security Footer */}
          <div className="flex items-center justify-center gap-2 pt-1">
            <Shield className="w-3 h-3 text-green-500" />
            <span className="text-[9px] font-black text-gray-400 uppercase tracking-[0.15em]">
              Secured by Razorpay • 256-bit SSL
            </span>
          </div>
        </div>
      </motion.div>
    </div>
  );
}
