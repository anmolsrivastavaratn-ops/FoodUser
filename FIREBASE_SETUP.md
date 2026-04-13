# 🔥 Firebase + Push Notifications Setup Guide - FlashBite

> **Note:** Legacy Cloud Messaging API band ho chuka hai. Ye guide **FCM v1 API** use karta hai jo Service Account se kaam karta hai. 

---

## Step 1: Firebase Project Create Karo (2 min)

1. **[Firebase Console](https://console.firebase.google.com/)** pe jao
2. **"Create a project"** pe click karo
3. Project name: `FlashBite`
4. Google Analytics — disable kardo
5. **"Create Project"** → **"Continue"**

---

## Step 2: Web App Add Karo (1 min)

1. Dashboard pe **Web icon** (`</>`) pe click karo
2. App nickname: `FlashBite Web`
3. **"Register app"** pe click karo
4. Firebase config copy karo aur `.env` mein paste karo:

```env
VITE_FIREBASE_API_KEY=AIzaSy...
VITE_FIREBASE_AUTH_DOMAIN=flashbite-xxxxx.firebaseapp.com
VITE_FIREBASE_PROJECT_ID=flashbite-xxxxx
VITE_FIREBASE_STORAGE_BUCKET=flashbite-xxxxx.appspot.com
VITE_FIREBASE_MESSAGING_SENDER_ID=123456789
VITE_FIREBASE_APP_ID=1:123456789:web:abcdef
```

---

## Step 3: VAPID Key Generate Karo (1 min)

1. Firebase Console → **Project Settings** (⚙️ gear icon)
2. **"Cloud Messaging"** tab
3. Scroll to **"Web Push certificates"**
4. **"Generate key pair"** click karo
5. Key copy karo → `.env` mein dalo:

```env
VITE_FIREBASE_VAPID_KEY=BDx4_Uj7abc123...
```

---

## Step 4: Service Account JSON Download Karo (1 min)

> ⚠️ **YE SABSE IMPORTANT STEP HAI** — isse FCM v1 API kaam karega

1. Firebase Console → **Project Settings** (⚙️ gear icon)
2. **"Service accounts"** tab pe jao
3. **"Generate new private key"** pe click karo
4. **"Generate Key"** confirm karo
5. Ek JSON file download hogi — **isko safe rakhna!**

---

## Step 5: Supabase Edge Function Deploy Karo (3 min)

### 5a. Supabase CLI Install karo (ek baar):
```bash
npm install -g supabase
```

### 5b. Login karo:
```bash
npx supabase login
```
(Browser khulega, login karo)

### 5c. Project link karo:
```bash
cd "c:\Users\ANMOL SRIVASTAVA\OneDrive\Desktop\remix_-flashbite (4)"
npx supabase init
npx supabase link --project-ref kurkkifgkeoxxlhfefnb
```

### 5d. Service Account JSON secret mein set karo:

Step 4 mein jo JSON file download ki thi, uska **poora content** copy karo aur ye command run karo:

```bash
npx supabase secrets set FIREBASE_SERVICE_ACCOUNT='{"type":"service_account","project_id":"...",...}'
```

> **TIP:** JSON file ka content ek line mein paste karna hai quotes ke andar

### 5e. Edge Function deploy karo:
```bash
npx supabase functions deploy send-push --no-verify-jwt
```

✅ Done! Edge Function deploy ho gaya!

---

## Step 6: Supabase SQL Run Karo (1 min)

1. **[Supabase Dashboard](https://supabase.com/dashboard)** pe jao
2. SQL Editor kholo
3. `supabase_push_setup.sql` ka content paste karo
4. **"Run"** pe click karo

---

## Step 7: Supabase Service Role Key Set Karo (Optional)

Agar triggers automatically service role key nahi find kar paate, toh SQL Editor mein ye run karo:

```sql
ALTER DATABASE postgres SET app.settings.service_role_key = 'YOUR_SUPABASE_SERVICE_ROLE_KEY';
ALTER DATABASE postgres SET app.settings.supabase_url = 'https://kurkkifgkeoxxlhfefnb.supabase.co';
```

> **Service Role Key** milega: Supabase Dashboard → Settings → API → `service_role` key (⚠️ ye secret hai, public mat karna!)

---

## Done! ✅ 

Ab restart karo:
```bash
npm run dev
```

### Test Kaise Karein:

1. **Website kholo** → Login karo → "Enable Notifications" pe click karo
2. **Admin panel** se order status change karo (PENDING → ACCEPTED)
3. **Native OS notification aayegi!** 🎉
4. **Browser/PWA band karo** → Admin se status change karo → **Push aayegi!** 📱
5. **Supabase mein naya offer add karo** → Sabko notification aayegi!

---

## Complete Flow Diagram

```
Admin changes order → Supabase DB Update
                          │
          ┌───────────────┼───────────────┐
          │               │               │
    [App Open?]    [DB Trigger]    [Supabase Realtime]
          │               │               │
          ▼               ▼               ▼
   In-app Toast    Edge Function    NotificationContext
                          │               │
                          ▼               ▼
                   Google FCM v1    Native Notification
                   (OAuth2 Auth)    (browser open/minimized)
                          │
                          ▼
                   📱 Push to Phone
                   (even when closed!)
```

---

## Troubleshooting

### "Failed to load" Cloud Messaging page?
→ Ye **Legacy API** hai jo band ho chuka hai. Tujhe **Server Key ki zaroorat NAHI hai**. Humne FCM v1 API + Service Account use kiya hai.

### Edge Function deploy nahi ho raha?
→ `npx supabase login` se pehle login karo
→ `npx supabase link` se project link karo

### Push nahi aa rahi browser band hone pe?
→ Edge Function deploy hai ya nahi check karo
→ Service Account secret set hai ya nahi check karo
→ Supabase Dashboard → Edge Functions → Logs check karo
→ `push_subscriptions` table mein tokens hain ya nahi check karo

### Notification permission prompt nahi dikh raha?
→ Browser → Settings → Notifications mein check karo ki "Ask" hai ya "Block"
→ Incognito/Private window mein try karo
