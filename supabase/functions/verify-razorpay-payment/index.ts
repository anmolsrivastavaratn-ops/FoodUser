// Supabase Edge Function: Verify Razorpay Payment
// REBUILT: Stricter verification - only accepts CAPTURED payments.
// Never creates an order for authorized-but-uncaptured payments.

import { serve } from "https://deno.land/std@0.177.0/http/server.ts";
import { createClient } from "https://esm.sh/@supabase/supabase-js@2";

const corsHeaders = {
  "Access-Control-Allow-Origin": "*",
  "Access-Control-Allow-Headers": "authorization, x-client-info, apikey, content-type",
};

// HMAC-SHA256 signature verification
async function verifySignature(
  orderId: string,
  paymentId: string,
  signature: string,
  secret: string
): Promise<boolean> {
  const message = `${orderId}|${paymentId}`;
  const encoder = new TextEncoder();

  const key = await crypto.subtle.importKey(
    "raw",
    encoder.encode(secret),
    { name: "HMAC", hash: "SHA-256" },
    false,
    ["sign"]
  );

  const signatureBytes = await crypto.subtle.sign(
    "HMAC",
    key,
    encoder.encode(message)
  );

  const expectedSignature = Array.from(new Uint8Array(signatureBytes))
    .map((b) => b.toString(16).padStart(2, "0"))
    .join("");

  return expectedSignature === signature;
}

// Fetch payment from Razorpay API and verify it's CAPTURED
async function verifyPaymentViaAPI(
  paymentId: string,
  orderId: string,
  keyId: string,
  keySecret: string
): Promise<{ valid: boolean; status: string; captured: boolean }> {
  const auth = btoa(`${keyId}:${keySecret}`);
  const response = await fetch(`https://api.razorpay.com/v1/payments/${paymentId}`, {
    headers: { Authorization: `Basic ${auth}` },
  });

  if (!response.ok) {
    const errorData = await response.json();
    console.error("Razorpay API error:", errorData);
    return { valid: false, status: "error", captured: false };
  }

  const payment = await response.json();
  console.log("Razorpay payment details:", {
    id: payment.id,
    status: payment.status,
    captured: payment.captured,
    order_id: payment.order_id,
    amount: payment.amount,
  });

  // STRICT CHECK: Only accept captured payments
  // 'authorized' means bank approved but money not deducted yet!
  const isCaptured = payment.status === "captured";
  const belongsToOrder = payment.order_id === orderId;

  return {
    valid: isCaptured && belongsToOrder,
    status: payment.status,
    captured: payment.captured || false,
  };
}

serve(async (req: Request) => {
  if (req.method === "OPTIONS") {
    return new Response("ok", { headers: corsHeaders });
  }

  try {
    const RAZORPAY_KEY_ID = Deno.env.get("RAZORPAY_KEY_ID");
    const RAZORPAY_KEY_SECRET = Deno.env.get("RAZORPAY_KEY_SECRET");

    if (!RAZORPAY_KEY_ID || !RAZORPAY_KEY_SECRET) {
      throw new Error("Razorpay keys not configured");
    }

    const body = await req.json();
    const {
      razorpay_order_id,
      razorpay_payment_id,
      razorpay_signature,
      order_data,
    } = body;

    console.log("Verification request:", {
      razorpay_order_id,
      razorpay_payment_id,
      has_signature: !!razorpay_signature,
      has_order_data: !!order_data,
      draft_order_id: order_data?.id,
    });

    if (!razorpay_payment_id) {
      throw new Error("Missing payment_id");
    }

    if (!razorpay_order_id) {
      throw new Error("Missing order_id");
    }

    let isValid = false;

    // Method 1: Signature verification (preferred - Web SDK provides this)
    if (razorpay_signature && razorpay_order_id) {
      console.log("Verifying via HMAC signature");
      isValid = await verifySignature(
        razorpay_order_id,
        razorpay_payment_id,
        razorpay_signature,
        RAZORPAY_KEY_SECRET
      );

      if (isValid) {
        console.log("Signature verification passed ✅");
      } else {
        console.warn("Signature verification failed, falling back to API check");
      }
    }

    // Method 2: Direct API verification (fallback for native SDK or failed signature)
    if (!isValid) {
      console.log("Verifying via Razorpay API (direct check)");
      const apiResult = await verifyPaymentViaAPI(
        razorpay_payment_id,
        razorpay_order_id,
        RAZORPAY_KEY_ID,
        RAZORPAY_KEY_SECRET
      );

      if (apiResult.valid) {
        isValid = true;
        console.log("API verification passed ✅");
      } else {
        console.error(
          `API verification FAILED ❌ - Status: ${apiResult.status}, Captured: ${apiResult.captured}`
        );

        // Give a helpful error message based on the status
        if (apiResult.status === "authorized") {
          throw new Error(
            "Payment was approved but not captured. Please contact support. Your money will be auto-refunded."
          );
        } else if (apiResult.status === "failed") {
          throw new Error(
            "Payment failed at the bank. Please try a different payment method."
          );
        } else {
          throw new Error(
            `Payment is in '${apiResult.status}' state. Cannot proceed.`
          );
        }
      }
    }

    // ── Payment is verified. Now create or update the order. ──
    console.log("Payment verified successfully:", razorpay_payment_id);

    const supabaseUrl = Deno.env.get("SUPABASE_URL")!;
    const supabaseServiceKey = Deno.env.get("SUPABASE_SERVICE_ROLE_KEY")!;
    const supabase = createClient(supabaseUrl, supabaseServiceKey);

    const existingOrderId = order_data?.id || order_data?.order_id;

    // Build the order record (clean copy without internal IDs)
    const orderFields = { ...order_data };
    delete orderFields.id;
    delete orderFields.order_id;

    const orderRecord = {
      ...orderFields,
      payment_method: "ONLINE",
      payment_status: "paid",
      payment_verified: true,
      razorpay_order_id,
      razorpay_payment_id,
      status: "PLACED",
    };

    let finalOrder;

    if (existingOrderId) {
      // Update existing draft order
      console.log("Updating draft order:", existingOrderId);

      // First check if this order is already PLACED (idempotency)
      const { data: existing } = await supabase
        .from("orders")
        .select("id, status")
        .eq("id", existingOrderId)
        .single();

      if (existing?.status === "PLACED") {
        console.log("Order already placed (idempotent), returning existing");
        finalOrder = existing;
      } else {
        const { data, error: updateError } = await supabase
          .from("orders")
          .update(orderRecord)
          .eq("id", existingOrderId)
          .select()
          .single();

        if (updateError) {
          console.error("Order update failed:", updateError);
          throw new Error(
            "Payment successful but order update failed: " + updateError.message
          );
        }
        finalOrder = data;
      }
    } else {
      // Create new order (fallback)
      console.log("Creating new order");
      const { data, error: insertError } = await supabase
        .from("orders")
        .insert([orderRecord])
        .select()
        .single();

      if (insertError) {
        console.error("Order creation failed:", insertError);
        throw new Error(
          "Payment successful but order creation failed: " + insertError.message
        );
      }
      finalOrder = data;
    }

    console.log("Order finalized ✅:", finalOrder.id);

    return new Response(
      JSON.stringify({
        success: true,
        order_id: finalOrder.id,
        payment_id: razorpay_payment_id,
      }),
      {
        headers: { ...corsHeaders, "Content-Type": "application/json" },
      }
    );
  } catch (err) {
    console.error("Verification error:", err);
    return new Response(
      JSON.stringify({ error: (err as Error).message }),
      {
        status: 400,
        headers: { ...corsHeaders, "Content-Type": "application/json" },
      }
    );
  }
});
