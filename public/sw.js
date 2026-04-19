// ═══════════════════════════════════════════════════════════════
// FlashBite Service Worker v2
// Handles: Caching, Native Notifications, FCM Push, Click Actions
// ═══════════════════════════════════════════════════════════════

const CACHE_NAME = 'flashbite-v2';

// ─── Install: Cache essential assets ───
self.addEventListener('install', (event) => {
  self.skipWaiting(); // Activate immediately
  event.waitUntil(
    caches.open(CACHE_NAME).then((cache) => {
      return cache.addAll(['/']);
    })
  );
});

// ─── Activate: Clean old caches & claim clients ───
self.addEventListener('activate', (event) => {
  event.waitUntil(
    caches.keys().then((cacheNames) => {
      return Promise.all(
        cacheNames
          .filter((name) => name !== CACHE_NAME)
          .map((name) => caches.delete(name))
      );
    }).then(() => self.clients.claim())
  );
});

// ─── Fetch: Serve from cache, fallback to network ───
self.addEventListener('fetch', (event) => {
  event.respondWith(
    caches.match(event.request).then((response) => {
      return response || fetch(event.request);
    })
  );
});

// ─── Message from Main App ───
// The main app sends messages to trigger notifications from SW
self.addEventListener('message', (event) => {
  if (!event.data) return;

  switch (event.data.type) {
    case 'SHOW_NOTIFICATION':
      handleShowNotification(event.data);
      break;

    case 'FIREBASE_CONFIG':
      // Store Firebase config for FCM background messages
      self.__firebaseConfig = event.data.config;
      initializeFirebaseFCM();
      break;

    case 'SKIP_WAITING':
      self.skipWaiting();
      break;
  }
});

// ─── Show Notification (triggered from main app) ───
function handleShowNotification(data) {
  const { title, body, icon, tag, notifData, image } = data;

  const options = {
    body: body || '',
    icon: icon || 'https://ui-avatars.com/api/?name=FB&background=FF5200&color=fff&size=192&font-size=0.5&bold=true',
    badge: 'https://ui-avatars.com/api/?name=FB&background=FF5200&color=fff&size=72&font-size=0.5&bold=true',
    vibrate: [200, 100, 200, 100, 200],
    tag: tag || 'flashbite-' + Date.now(),
    data: notifData || {},
    image: image || undefined,
    requireInteraction: false,
    renotify: true,
    actions: [
      { action: 'open', title: '🔍 View' },
      { action: 'dismiss', title: '✖ Dismiss' },
    ],
  };

  self.registration.showNotification(title || 'FlashBite', options);
}

// ─── Notification Click Handler ───
self.addEventListener('notificationclick', (event) => {
  event.notification.close();

  const data = event.notification.data || {};
  const action = event.action;

  // If user clicked dismiss, just close
  if (action === 'dismiss') return;

  // Determine which URL to open
  let targetUrl = '/';
  if (data.orderId) {
    targetUrl = '/order/' + data.orderId;
  } else if (data.type === 'new_offer') {
    targetUrl = '/';
  }

  // Try to focus existing window or open new one
  event.waitUntil(
    self.clients
      .matchAll({ type: 'window', includeUncontrolled: true })
      .then((clientList) => {
        // Check if there's already a FlashBite window open
        for (let i = 0; i < clientList.length; i++) {
          const client = clientList[i];
          if (client.url.includes(self.location.origin) && 'focus' in client) {
            client.navigate(targetUrl);
            return client.focus();
          }
        }
        // No existing window, open a new one
        return self.clients.openWindow(targetUrl);
      })
  );
});

// ─── Notification Close Handler ───
self.addEventListener('notificationclose', (event) => {
  // Analytics or cleanup can go here
  console.log('[FlashBite SW] Notification closed:', event.notification.tag);
});

// ═══════════════════════════════════════════════════════════════
// FCM (Firebase Cloud Messaging) - Background Push Notifications
// This section handles push messages when the browser tab is CLOSED
// Requires Firebase project configuration
// ═══════════════════════════════════════════════════════════════

// Custom 'push' listener removed.
// We now rely entirely on Firebase SDK's native background handler below
// which provides WhatsApp/YouTube style system-level push notifications
// without JS awakening delays.

// ─── Firebase FCM Initialization (for background messages) ───
function initializeFirebaseFCM() {
  try {
    // Dynamic import of Firebase compat scripts for SW
    importScripts('https://www.gstatic.com/firebasejs/10.14.1/firebase-app-compat.js');
    importScripts('https://www.gstatic.com/firebasejs/10.14.1/firebase-messaging-compat.js');

    if (typeof firebase !== 'undefined') {
      if (!firebase.apps.length) {
        firebase.initializeApp({
          apiKey: "AIzaSyBYFe8s2OZ2BVVuftaMDdJQxYWx0k9Cftw",
          authDomain: "my-portfolio-7c5aa.firebaseapp.com",
          projectId: "my-portfolio-7c5aa",
          storageBucket: "my-portfolio-7c5aa.firebasestorage.app",
          messagingSenderId: "898694127714",
          appId: "1:898694127714:web:324cd820a3f3bfa146b13b"
        });
      }
      
      const messaging = firebase.messaging();

      // Handle background messages from FCM
      messaging.onBackgroundMessage((payload) => {
        console.log('[FlashBite SW] FCM Background message:', payload);

        const notification = payload.notification || {};
        const data = payload.data || {};

        const title = notification.title || data.title || 'FlashBite';
        const body = notification.body || data.body || 'New update!';

        self.registration.showNotification(title, {
          body,
          icon: notification.icon || 'https://ui-avatars.com/api/?name=FB&background=FF5200&color=fff&size=192&font-size=0.5&bold=true',
          badge: 'https://ui-avatars.com/api/?name=FB&background=FF5200&color=fff&size=72&font-size=0.5&bold=true',
          vibrate: [200, 100, 200, 100, 200],
          tag: data.tag || 'flashbite-fcm-' + Date.now(),
          data: data,
          renotify: true,
        });
      });

      console.log('[FlashBite SW] FCM initialized in Service Worker ✅');
    }
  } catch (err) {
    console.warn('[FlashBite SW] FCM initialization in SW failed:', err);
  }
}

// Call it immediately so it is active even if the SW wakes up from background
initializeFirebaseFCM();
