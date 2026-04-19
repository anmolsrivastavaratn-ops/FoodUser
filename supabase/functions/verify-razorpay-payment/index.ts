// Supabase Edge Function: Verify Razorpay Payment
// Verifies payment signature and creates order in database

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

  // Convert to hex
  const expectedSignature = Array.from(new Uint8Array(signatureBytes))
    .map((b) => b.toString(16).padStart(2, "0"))
    .join("");

  return expectedSignature === signature;
}

serve(async (req: Request) => {
  if (req.method === "OPTIONS") {
    return new Response("ok", { headers: corsHeaders });
  }

  try {
    const RAZORPAY_KEY_SECRET = Deno.env.get("RAZORPAY_KEY_SECRET");
    if (!RAZORPAY_KEY_SECRET) {
      throw new Error("RAZORPAY_KEY_SECRET not configured");
    }

    const body = await req.json();
    const {
      razorpay_order_id,
      razorpay_payment_id,
      razorpay_signature,
      order_data,
    } = body;

    if (!razorpay_payment_id) {
      throw new Error("Missing payment_id");
    }

    let isValid = false;

    // Direct API verification if signature is absent (common in native test mode)
    if (!razorpay_signature && razorpay_payment_id && razorpay_order_id) {
      console.log("No signature given, falling back to direct Razorpay API fetch");
      const auth = btoa(`${Deno.env.get("RAZORPAY_KEY_ID")}:${RAZORPAY_KEY_SECRET}`);
      const rzpResponse = await fetch(`https://api.razorpay.com/v1/payments/${razorpay_payment_id}`, {
        headers: { Authorization: `Basic ${auth}` }
      });
      
      const paymentDetails = await rzpResponse.json();
      
      if (!rzpResponse.ok) {
        throw new Error("Could not fetch payment details from Razorpay: " + JSON.stringify(paymentDetails));
      }
      
      // Verify the payment is captured/authorized and belongs to our order
      if ((paymentDetails.status === 'captured' || paymentDetails.status === 'authorized') && 
          paymentDetails.order_id === razorpay_order_id) {
        isValid = true;
      } else {
        console.error("Payment status:", paymentDetails.status, "Expected Order:", razorpay_order_id, "Actual Order:", paymentDetails.order_id);
      }
    } else if (razorpay_signature && razorpay_order_id) {
      // Verify via HMAC signature
      isValid = await verifySignature(
        razorpay_order_id,
        razorpay_payment_id,
        razorpay_signature,
        RAZORPAY_KEY_SECRET
      );
    }

    if (!isValid) {
      console.error("Payment verification FAILED!");
      throw new Error("Payment verification failed. Invalid payload or uncaptured payment.");
    }

    console.log("Payment verified successfully:", razorpay_payment_id);

    // Create order in Supabase
    const supabaseUrl = Deno.env.get("SUPABASE_URL")!;
    const supabaseServiceKey = Deno.env.get("SUPABASE_SERVICE_ROLE_KEY")!;
    const supabase = createClient(supabaseUrl, supabaseServiceKey);

    const orderRecord = {
      ...order_data,
      payment_method: "ONLINE",
      payment_status: "paid",
      payment_verified: true,
      razorpay_order_id,
      razorpay_payment_id,
      status: "PLACED",
    };

    const { data: order, error: orderError } = await supabase
      .from("orders")
      .insert([orderRecord])
      .select()
      .single();

    if (orderError) {
      console.error("Order creation failed:", orderError);
      throw new Error("Payment successful but order creation failed: " + orderError.message);
    }

    console.log("Order created:", order.id);

    return new Response(
      JSON.stringify({
        success: true,
        order_id: order.id,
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
