/**
 * Razorpay Payment Helpers for FlashBite
 * Uses supabase.functions.invoke() for proper auth handling
 */

import { supabase } from './supabase';

// Load Razorpay checkout.js dynamically
function loadRazorpayScript(): Promise<boolean> {
  return new Promise((resolve) => {
    if ((window as any).Razorpay) {
      resolve(true);
      return;
    }

    const script = document.createElement('script');
    script.src = 'https://checkout.razorpay.com/v1/checkout.js';
    script.onload = () => resolve(true);
    script.onerror = () => resolve(false);
    document.body.appendChild(script);
  });
}

// Create Razorpay order via Edge Function
export async function createRazorpayOrder(amount: number): Promise<{
  id: string;
  amount: number;
  currency: string;
  key_id: string;
}> {
  const { data, error } = await supabase.functions.invoke('create-razorpay-order', {
    body: {
      amount,
      currency: 'INR',
      receipt: `flashbite_${Date.now()}`,
    },
  });

  if (error) {
    console.error('Create order error:', error);
    throw new Error(error.message || 'Failed to create payment order');
  }

  if (data?.error) {
    throw new Error(data.error);
  }

  return data;
}

// Verify payment via Edge Function
export async function verifyRazorpayPayment(paymentData: {
  razorpay_order_id: string;
  razorpay_payment_id: string;
  razorpay_signature: string;
  order_data: Record<string, any>;
}): Promise<{ success: boolean; order_id: string; payment_id: string }> {
  const { data, error } = await supabase.functions.invoke('verify-razorpay-payment', {
    body: paymentData,
  });

  if (error) {
    console.error('Verify payment error:', error);
    throw new Error(error.message || 'Payment verification failed');
  }

  if (data?.error) {
    throw new Error(data.error);
  }

  return data;
}

// Open Razorpay checkout popup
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
  const loaded = await loadRazorpayScript();
  if (!loaded) {
    throw new Error('Razorpay SDK failed to load. Check your internet connection.');
  }

  return new Promise((resolve, reject) => {
    const rzp = new (window as any).Razorpay({
      key: options.keyId,
      amount: options.amount,
      currency: options.currency,
      name: 'FlashBite',
      description: options.description || 'Food Order Payment',
      order_id: options.orderId,
      image: 'https://ui-avatars.com/api/?name=FB&background=FF5200&color=fff&size=128&font-size=0.5&bold=true',
      prefill: {
        name: options.customerName,
        email: options.customerEmail || '',
        contact: options.customerPhone,
      },
      theme: {
        color: '#FF5200',
        backdrop_color: 'rgba(0,0,0,0.6)',
      },
      modal: {
        ondismiss: () => {
          reject(new Error('Payment cancelled by user'));
        },
        confirm_close: true,
        escape: false,
      },
      handler: (response: any) => {
        resolve({
          razorpay_order_id: response.razorpay_order_id,
          razorpay_payment_id: response.razorpay_payment_id,
          razorpay_signature: response.razorpay_signature,
        });
      },
    });

    rzp.on('payment.failed', (response: any) => {
      console.error('Razorpay payment failed:', response.error);
      reject(new Error(response.error.description || 'Payment failed'));
    });

    rzp.open();
  });
}
