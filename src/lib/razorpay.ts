/**
 * Razorpay Payment Helpers for FlashBite
 * 
 * REBUILT: Addresses the following live issues:
 * - PWA context switch on mobile (Razorpay opens browser)
 * - "Payment could not place" errors (80% failure rate)
 * - Orders placed without payment completion
 * 
 * Uses supabase.functions.invoke() for proper auth handling.
 */

import { supabase } from './supabase';

// ─── Pre-load Razorpay Script ───
// Load immediately on module import so it's ready when user clicks pay
let razorpayLoaded = false;
let razorpayLoadPromise: Promise<boolean> | null = null;

function loadRazorpayScript(): Promise<boolean> {
  // Already loaded
  if (razorpayLoaded && (window as any).Razorpay) {
    return Promise.resolve(true);
  }

  // Already loading
  if (razorpayLoadPromise) {
    return razorpayLoadPromise;
  }

  razorpayLoadPromise = new Promise<boolean>((resolve) => {
    // Check if already available (e.g., from native plugin or previous load)
    if ((window as any).Razorpay) {
      razorpayLoaded = true;
      resolve(true);
      return;
    }

    const script = document.createElement('script');
    script.src = 'https://checkout.razorpay.com/v1/checkout.js';
    script.async = true;
    script.onload = () => {
      razorpayLoaded = true;
      console.log('[FlashBite] Razorpay SDK loaded ✅');
      resolve(true);
    };
    script.onerror = () => {
      console.error('[FlashBite] Razorpay SDK failed to load ❌');
      razorpayLoadPromise = null; // Allow retry
      resolve(false);
    };
    document.head.appendChild(script);
  });

  return razorpayLoadPromise;
}

// Pre-load on import (non-blocking)
if (typeof window !== 'undefined') {
  loadRazorpayScript();
}

// ─── Create Razorpay Order via Edge Function ───
export async function createRazorpayOrder(amount: number): Promise<{
  id: string;
  amount: number;
  currency: string;
  key_id: string;
}> {
  console.log('[FlashBite Pay] Creating Razorpay order for ₹' + amount);

  const { data, error } = await supabase.functions.invoke('create-razorpay-order', {
    body: {
      amount,
      currency: 'INR',
      receipt: `fb_${Date.now()}_${Math.random().toString(36).slice(2, 6)}`,
    },
  });

  if (error) {
    console.error('[FlashBite Pay] Create order error:', error);
    // Try to extract detailed error
    let msg = 'Payment service unavailable. Please try later.';
    try {
      if (error.context && typeof error.context.json === 'function') {
        const body = await error.context.json();
        if (body?.error) msg = body.error;
      }
    } catch (_) {}
    if (msg === 'Payment service unavailable. Please try later.' && error.message) {
      msg = error.message;
    }
    throw new Error(msg);
  }

  if (data?.error) {
    throw new Error(data.error);
  }

  console.log('[FlashBite Pay] Razorpay order created:', data.id);
  return data;
}

// ─── Verify Payment & Create/Update Order ───
export async function verifyRazorpayPayment(paymentData: {
  razorpay_order_id: string;
  razorpay_payment_id: string;
  razorpay_signature: string;
  order_data: Record<string, any>;
}): Promise<{ success: boolean; order_id: string; payment_id: string }> {
  console.log('[FlashBite Pay] Verifying payment:', paymentData.razorpay_payment_id);

  const { data, error } = await supabase.functions.invoke('verify-razorpay-payment', {
    body: paymentData,
  });

  if (error) {
    console.error('[FlashBite Pay] Verify error:', error);
    let detailedError = 'Payment verification failed. Your money is safe.';

    try {
      if (error.context && typeof error.context.json === 'function') {
        const errorBody = await error.context.json();
        if (errorBody?.error) detailedError = errorBody.error;
      }
    } catch (_) {}

    if (detailedError === 'Payment verification failed. Your money is safe.' && error.message) {
      detailedError = error.message;
    }

    throw new Error(detailedError);
  }

  if (data?.error) {
    throw new Error(data.error);
  }

  console.log('[FlashBite Pay] Payment verified ✅, Order:', data.order_id);
  return data;
}

// ─── Open Razorpay Checkout ───
// This is the critical function that handles both Native and Web payment flows.
export async function openRazorpayCheckout(options: {
  orderId: string;
  keyId: string;
  amount: number; // in paise
  currency: string;
  customerName: string;
  customerEmail?: string;
  customerPhone: string;
  description?: string;
}): Promise<{
  razorpay_order_id: string;
  razorpay_payment_id: string;
  razorpay_signature: string;
}> {
  // Check if native platform first
  const { isNativePlatform } = await import('./platform');
  const RazorpayCheckout = (window as any).RazorpayCheckout;

  if (isNativePlatform() && RazorpayCheckout) {
    // ─── NATIVE PATH: Cordova Razorpay Plugin ───
    console.log('[FlashBite Pay] Using Native Razorpay SDK');
    return openNativeCheckout(options, RazorpayCheckout);
  }

  // ─── WEB PATH: Razorpay Web SDK ───
  console.log('[FlashBite Pay] Using Web Razorpay SDK');
  return openWebCheckout(options);
}

// ─── Native Checkout (Cordova Plugin) ───
function openNativeCheckout(
  options: any,
  RazorpayCheckout: any
): Promise<{ razorpay_order_id: string; razorpay_payment_id: string; razorpay_signature: string }> {
  return new Promise((resolve, reject) => {
    const nativeOptions = {
      key: options.keyId,
      amount: options.amount.toString(), // Native requires string
      currency: options.currency,
      name: 'FlashBite',
      description: options.description || 'Food Order',
      order_id: options.orderId,
      image: 'https://ui-avatars.com/api/?name=FB&background=FF5200&color=fff&size=256&font-size=0.45&bold=true&format=png',
      prefill: {
        name: options.customerName,
        email: options.customerEmail || '',
        contact: options.customerPhone,
      },
      theme: { color: '#FF5200' },
      retry: { enabled: true, max_count: 3 },
      // Allow external apps (UPI apps, bank apps) to handle payment
      external: {
        wallets: ['paytm'],
      },
    };

    RazorpayCheckout.open(
      nativeOptions,
      (response: any) => {
        console.log('[FlashBite Pay] Native success:', JSON.stringify(response));
        let payload = typeof response === 'string' ? { razorpay_payment_id: response } : response;
        resolve({
          razorpay_order_id: payload.razorpay_order_id || options.orderId,
          razorpay_payment_id: payload.razorpay_payment_id,
          razorpay_signature: payload.razorpay_signature || '',
        });
      },
      (error: any) => {
        console.error('[FlashBite Pay] Native error:', error);
        const desc = error?.description || error?.code?.toString() || 'Payment failed';
        if (desc.toLowerCase().includes('cancel') || error?.code === 2) {
          reject(new Error('Payment cancelled by user'));
        } else {
          reject(new Error(desc));
        }
      }
    );
  });
}

// ─── Web Checkout (Razorpay JS SDK) ───
async function openWebCheckout(
  options: any
): Promise<{ razorpay_order_id: string; razorpay_payment_id: string; razorpay_signature: string }> {
  const loaded = await loadRazorpayScript();
  if (!loaded) {
    throw new Error('Payment service could not load. Please check your internet connection and try again.');
  }

  return new Promise((resolve, reject) => {
    let settled = false;

    const rzpOptions = {
      key: options.keyId,
      amount: options.amount,
      currency: options.currency,
      name: 'FlashBite',
      description: options.description || 'Food Order',
      order_id: options.orderId,
      image: 'https://ui-avatars.com/api/?name=FB&background=FF5200&color=fff&size=256&font-size=0.45&bold=true&format=png',
      prefill: {
        name: options.customerName,
        email: options.customerEmail || '',
        contact: options.customerPhone,
      },
      theme: {
        color: '#FF5200',
        backdrop_color: 'rgba(0,0,0,0.7)',
      },
      retry: {
        enabled: true,
        max_count: 3,
      },
      // Let Razorpay handle UPI intent / bank redirect properly
      // Do NOT set callback_url - it causes redirects/PWA issues
      modal: {
        ondismiss: () => {
          if (!settled) {
            settled = true;
            reject(new Error('Payment cancelled by user'));
          }
        },
        confirm_close: true,
        escape: false,
        animation: true,
        backdropclose: false,
        // Keep modal alive during bank redirect
        handleback: true,
      },
      // CRITICAL: callback_url should NOT be set - it causes redirects/PWA issues
      // Instead we use the handler function below
      handler: (response: any) => {
        if (!settled) {
          settled = true;
          console.log('[FlashBite Pay] Web payment success');
          resolve({
            razorpay_order_id: response.razorpay_order_id,
            razorpay_payment_id: response.razorpay_payment_id,
            razorpay_signature: response.razorpay_signature,
          });
        }
      },
    };

    try {
      const rzp = new (window as any).Razorpay(rzpOptions);

      rzp.on('payment.failed', (response: any) => {
        if (!settled) {
          settled = true;
          const errDesc = response?.error?.description || 'Payment failed. Please try a different payment method.';
          console.error('[FlashBite Pay] Web payment failed:', response?.error);
          reject(new Error(errDesc));
        }
      });

      rzp.open();
    } catch (err: any) {
      if (!settled) {
        settled = true;
        reject(new Error('Could not open payment window. Please try again.'));
      }
    }
  });
}
