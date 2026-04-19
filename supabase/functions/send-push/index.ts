// ═══════════════════════════════════════════════════════════════
// FlashBite - Push Notification Sender (Supabase Edge Function)
// Uses FCM v1 API with Service Account (NOT Legacy API)
// ═══════════════════════════════════════════════════════════════

import { serve } from "https://deno.land/std@0.177.0/http/server.ts";
import { createClient } from "https://esm.sh/@supabase/supabase-js@2";

// ─── Google OAuth2 JWT Token Generation ───
function base64url(data: Uint8Array): string {
  return btoa(String.fromCharCode(...data))
    .replace(/\+/g, "-")
    .replace(/\//g, "_")
    .replace(/=+$/, "");
}

function textEncode(str: string): Uint8Array {
  return new TextEncoder().encode(str);
}

async function createSignedJWT(
  serviceAccount: { client_email: string; private_key: string; project_id: string }
): Promise<string> {
  const header = { alg: "RS256", typ: "JWT" };
  const now = Math.floor(Date.now() / 1000);
  const payload = {
    iss: serviceAccount.client_email,
    scope: "https://www.googleapis.com/auth/firebase.messaging",
    aud: "https://oauth2.googleapis.com/token",
    iat: now,
    exp: now + 3600,
  };

  const encodedHeader = base64url(textEncode(JSON.stringify(header)));
  const encodedPayload = base64url(textEncode(JSON.stringify(payload)));
  const unsignedToken = `${encodedHeader}.${encodedPayload}`;

  // Import RSA private key
  const pemContent = serviceAccount.private_key
    .replace(/-----BEGIN PRIVATE KEY-----/g, "")
    .replace(/-----END PRIVATE KEY-----/g, "")
    .replace(/\s/g, "");

  const binaryDer = Uint8Array.from(atob(pemContent), (c) => c.charCodeAt(0));

  const cryptoKey = await crypto.subtle.importKey(
    "pkcs8",
    binaryDer,
    { name: "RSASSA-PKCS1-v1_5", hash: "SHA-256" },
    false,
    ["sign"]
  );

  // Sign the token
  const signature = await crypto.subtle.sign(
    "RSASSA-PKCS1-v1_5",
    cryptoKey,
    textEncode(unsignedToken)
  );

  const encodedSignature = base64url(new Uint8Array(signature));
  return `${unsignedToken}.${encodedSignature}`;
}

async function getAccessToken(serviceAccount: any): Promise<string> {
  const jwt = await createSignedJWT(serviceAccount);

  const response = await fetch("https://oauth2.googleapis.com/token", {
    method: "POST",
    headers: { "Content-Type": "application/x-www-form-urlencoded" },
    body: `grant_type=urn%3Aietf%3Aparams%3Aoauth%3Agrant-type%3Ajwt-bearer&assertion=${jwt}`,
  });

  const data = await response.json();

  if (!data.access_token) {
    console.error("Failed to get access token:", data);
    throw new Error("Failed to get access token from Google");
  }

  return data.access_token;
}

// ─── Send FCM v1 Push Notification ───
async function sendFCMNotification(
  accessToken: string,
  projectId: string,
  fcmToken: string,
  title: string,
  body: string,
  data: Record<string, string> = {}
): Promise<boolean> {
  const url = `https://fcm.googleapis.com/v1/projects/${projectId}/messages:send`;

  // FCM v1 payload with BOTH android and webpush blocks.
  // - 'android' block: ensures native Capacitor Android app gets high-priority,
  //   visible notifications with sound, vibration, and proper channel.
  // - 'webpush' block: ensures PWA/browser gets proper web push.
  // - 'notification' block: top-level notification shown by OS automatically.
  // - 'data' block: custom data passed to the app for handling.
  const message = {
    message: {
      token: fcmToken,
      notification: {
        title: title,
        body: body,
      },
      data: {
        ...data,
        title: String(title),
        body: String(body),
      },
      // ─── Android Native (Capacitor) Configuration ───
      android: {
        priority: "high" as const,
        notification: {
          title: title,
          body: body,
          color: "#FF5200",
          sound: "default",
          channel_id: "flashbite-orders",
          default_vibrate_timings: true,
          default_light_settings: true,
          notification_priority: "PRIORITY_HIGH" as const,
          visibility: "PUBLIC" as const,
          tag: data.tag || "flashbite-push",
        },
      },
      // ─── Web Push (PWA / Browser) Configuration ───
      webpush: {
        headers: {
          Urgency: "high"
        },
        notification: {
          title: title,
          body: body,
          icon: "https://ui-avatars.com/api/?name=FB&background=FF5200&color=fff&size=192&font-size=0.5&bold=true",
          badge: "https://ui-avatars.com/api/?name=FB&background=FF5200&color=fff&size=72&font-size=0.5&bold=true",
          vibrate: [200, 100, 200, 100, 200],
          requireInteraction: data.type === "order_update",
          tag: data.tag || "flashbite-push",
          renotify: true,
        },
        fcm_options: {
          link: data.orderId ? `/order/${data.orderId}` : "/",
        },
      }
    },
  };

  try {
    const response = await fetch(url, {
      method: "POST",
      headers: {
        Authorization: `Bearer ${accessToken}`,
        "Content-Type": "application/json",
      },
      body: JSON.stringify(message),
    });

    if (!response.ok) {
      const errorData = await response.text();
      console.error(`FCM send failed for token ${fcmToken.substring(0, 20)}...:`, errorData);
      return false;
    }

    console.log(`FCM sent successfully to ${fcmToken.substring(0, 20)}...`);
    return true;
  } catch (err) {
    console.error("FCM send error:", err);
    return false;
  }
}

// ─── Main Edge Function Handler ───
serve(async (req: Request) => {
  // CORS headers
  const corsHeaders = {
    "Access-Control-Allow-Origin": "*",
    "Access-Control-Allow-Headers": "authorization, x-client-info, apikey, content-type",
  };

  if (req.method === "OPTIONS") {
    return new Response("ok", { headers: corsHeaders });
  }

  try {
    // Get Firebase Service Account from secrets
    const serviceAccountJson = Deno.env.get("FIREBASE_SERVICE_ACCOUNT");
    if (!serviceAccountJson) {
      throw new Error("FIREBASE_SERVICE_ACCOUNT secret is not configured");
    }

    const serviceAccount = JSON.parse(serviceAccountJson);
    const projectId = serviceAccount.project_id;

    // Parse request body
    const body = await req.json();
    const { type, record, old_record } = body;

    // Determine notification content
    let notificationTitle = "";
    let notificationBody = "";
    let targetUserIds: string[] = [];
    let notifData: Record<string, string> = {};

    if (type === "order_update") {
      // Order status change
      const order = record;
      const oldStatus = old_record?.status;

      if (order.status === oldStatus) {
        return new Response(JSON.stringify({ message: "No status change" }), {
          headers: { ...corsHeaders, "Content-Type": "application/json" },
        });
      }

      targetUserIds = [order.user_id];
      notifData = {
        orderId: order.id,
        status: order.status,
        type: "order_update",
        category: "order",
        tag: `flashbite-order-${order.id}`,
      };

      switch (order.status) {
        case "ACCEPTED":
          notificationTitle = "Order Accepted 🍔";
          notificationBody = "Restaurant has accepted your order!";
          break;
        case "PREPARING":
          notificationTitle = "Preparing Your Food 🍳";
          notificationBody = "Your delicious meal is being prepared!";
          break;
        case "PREPARED":
          notificationTitle = "Food Ready! ✨";
          notificationBody = "Your food is ready for the delivery partner.";
          break;
        case "OUT_FOR_DELIVERY":
          notificationTitle = "Out for Delivery 🚚";
          notificationBody = "Your order is on the way!";
          break;
        case "DELIVERED":
          notificationTitle = "Order Delivered ✅";
          notificationBody = "Enjoy your meal!";
          break;
        case "REJECTED":
          notificationTitle = "Order Rejected ❌";
          notificationBody = "Sorry, the restaurant cannot fulfill your order.";
          break;
        default:
          return new Response(JSON.stringify({ message: "Untracked status" }), {
            headers: { ...corsHeaders, "Content-Type": "application/json" },
          });
      }
    } else if (type === "new_offer") {
      // New offer — send to ALL users
      const offer = record;

      if (offer.is_active === false) {
        return new Response(JSON.stringify({ message: "Inactive offer" }), {
          headers: { ...corsHeaders, "Content-Type": "application/json" },
        });
      }

      const discountText =
        offer.discount_type === "percentage"
          ? `${offer.value}% OFF`
          : `₹${offer.value} OFF`;

      notificationTitle = `New Offer! 🔥 ${discountText}`;
      notificationBody = `${offer.title} | Code: ${offer.coupon_code}`;
      notifData = {
        type: "new_offer",
        category: "offer",
        offerId: offer.id,
        couponCode: offer.coupon_code,
        tag: "flashbite-offer",
      };

      // Empty array means "send to all"
      targetUserIds = [];
    } else {
      return new Response(JSON.stringify({ error: "Unknown type" }), {
        status: 400,
        headers: { ...corsHeaders, "Content-Type": "application/json" },
      });
    }

    // Initialize Supabase client to query FCM tokens
    const supabaseUrl = Deno.env.get("SUPABASE_URL")!;
    const supabaseServiceKey = Deno.env.get("SUPABASE_SERVICE_ROLE_KEY")!;
    const supabase = createClient(supabaseUrl, supabaseServiceKey);

    // Get FCM tokens
    let query = supabase.from("push_subscriptions").select("fcm_token, user_id");

    if (targetUserIds.length > 0) {
      query = query.in("user_id", targetUserIds);
    }

    const { data: subscriptions, error: subError } = await query;

    if (subError) {
      console.error("Error fetching subscriptions:", subError);
      throw subError;
    }

    if (!subscriptions || subscriptions.length === 0) {
      return new Response(JSON.stringify({ message: "No subscriptions found" }), {
        headers: { ...corsHeaders, "Content-Type": "application/json" },
      });
    }

    // Get Google OAuth2 access token
    const accessToken = await getAccessToken(serviceAccount);

    // Send push to each token
    const results = await Promise.allSettled(
      subscriptions.map((sub: any) =>
        sendFCMNotification(
          accessToken,
          projectId,
          sub.fcm_token,
          notificationTitle,
          notificationBody,
          notifData
        )
      )
    );

    const successCount = results.filter(
      (r) => r.status === "fulfilled" && r.value === true
    ).length;

    console.log(
      `Push sent: ${successCount}/${subscriptions.length} successful`
    );

    return new Response(
      JSON.stringify({
        success: true,
        sent: successCount,
        total: subscriptions.length,
      }),
      {
        headers: { ...corsHeaders, "Content-Type": "application/json" },
      }
    );
  } catch (err) {
    console.error("Edge Function error:", err);
    return new Response(JSON.stringify({ error: (err as Error).message }), {
      status: 500,
      headers: { ...corsHeaders, "Content-Type": "application/json" },
    });
  }
});