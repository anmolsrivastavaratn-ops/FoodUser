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

// Helper to call Edge Functions with robust error handling and logging
async function callEdgeFunction(name: string, body: any) {
  console.log(`Calling Edge Function [${name}]`, {
      platform: window.location.origin,
      body: JSON.stringify(body).substring(0, 100) + "..."
  });

  const { data, error } = await supabase.functions.invoke(name, {
    body,
  });

  if (error) {
    console.error(`Edge Function [${name}] Network Error:`, error);
    
    // Check for specific fetch/connectivity issues common in APKs
    if (error.message?.includes('Failed to send request')) {
        throw new Error(`Connection Error: APK could not reach the server. Please check internet connection and ensure Supabase URL is correct.`);
    }

    let detailedError = `Failed to contact server [${name}]`;
    try {
      if (error.context && typeof error.context.json === 'function') {
        const errorBody = await error.context.json();
        if (errorBody && errorBody.error) detailedError = errorBody.error;
      }
    } catch(e) {}
    
    if (detailedError.includes("Failed to contact server") && error.message) {
        detailedError = error.message;
    }
    
    throw new Error(detailedError);
  }

  if (data?.error) {
    console.error(`Edge Function [${name}] Business Logic Error:`, data.error);
    throw new Error(data.error);
  }

  return data;
}

// Create Razorpay order via Edge Function
export async function createRazorpayOrder(amount: number): Promise<{
  id: string;
  amount: number;
  currency: string;
  key_id: string;
}> {
  return await callEdgeFunction('create-razorpay-order', {
    amount,
    currency: 'INR',
    receipt: `flashbite_${Date.now()}`,
  });
}

export async function verifyRazorpayPayment(paymentData: {
  razorpay_order_id: string;
  razorpay_payment_id: string;
  razorpay_signature: string;
  order_data: Record<string, any>;
}): Promise<{ success: boolean; order_id: string; payment_id: string }> {
  return await callEdgeFunction('verify-razorpay-payment', paymentData);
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
    const rzpOptions = {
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
      retry: {
        enabled: true,
        max_count: 4
      },
      modal: {
        ondismiss: () => {
          reject(new Error('Payment cancelled by user'));
        },
        confirm_close: true,
        escape: false,
        animation: true,
      },
      handler: (response: any) => {
        resolve({
          razorpay_order_id: response.razorpay_order_id,
          razorpay_payment_id: response.razorpay_payment_id,
          razorpay_signature: response.razorpay_signature,
        });
      },
    };

    import('./platform').then(({ isNativePlatform }) => {
      // The Cordova plugin exposes RazorpayCheckout globally
      const RazorpayCheckout = (window as any).RazorpayCheckout;
      
      if (isNativePlatform() && RazorpayCheckout) {
        // Use Native Cordova SDK - ensure amount is string as required by native layer
        const nativeOptions = {
          ...rzpOptions,
          amount: rzpOptions.amount.toString()
        };
        
        RazorpayCheckout.open(
          nativeOptions,
          (response: any) => {
            console.log("Raw Native Razorpay Response:", JSON.stringify(response));
            
            // Normalize: If the plugin returned a raw string, it is the payment_id
            let payload = response;
            if (typeof response === "string") {
              payload = { razorpay_payment_id: response };
            }

            resolve({
              razorpay_order_id: payload.razorpay_order_id || options.orderId, // Fallback to our order id if missing
              razorpay_payment_id: payload.razorpay_payment_id,
              razorpay_signature: payload.razorpay_signature || "", // Pass empty if missing
            });
          },
          (error: any) => {
            console.error('Razorpay Native payment failed:', error);
            reject(new Error(error.description || error.code || 'Payment failed'));
          }
        );
      } else {
        // Use Web SDK
        const rzp = new (window as any).Razorpay(rzpOptions);
        rzp.on('payment.failed', (response: any) => {
          console.error('Razorpay Web payment failed:', response.error);
          reject(new Error(response.error.description || 'Payment failed'));
        });
        rzp.open();
      }
    });
  });
}
