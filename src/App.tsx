"use client";

import * as React from 'react';
import { BrowserRouter as Router, Routes, Route, useNavigate } from 'react-router-dom';
import { Zap } from 'lucide-react';
import { AuthProvider, useAuth } from './context/AuthContext';
import { CartProvider } from './context/CartContext';
import { NotificationProvider } from './context/NotificationContext';
import { NotificationToast } from './components/NotificationToast';
import { NotificationPermission } from './components/NotificationPermission';
import { ErrorBoundary } from './components/ErrorBoundary';
import { Navbar } from './components/Navbar';
import { Home } from './pages/Home';
import { Cart } from './pages/Cart';
import { Profile } from './pages/Profile';
import { Admin } from './pages/Admin';
import { OrderTracking } from './pages/OrderTracking';
import { Login } from './pages/Login';
import { isNativePlatform } from './lib/platform';

// ─── Capacitor Native Initialization ───
// Only loads on native platforms (Android/iOS)
function CapacitorInit() {
  const navigate = useNavigate();

  React.useEffect(() => {
    if (!isNativePlatform()) return;

    let cleanup: (() => void) | undefined;

    async function initCapacitor() {
      try {
        // StatusBar: Make it match the app theme
        const { StatusBar, Style } = await import('@capacitor/status-bar');
        await StatusBar.setBackgroundColor({ color: '#FF5200' });
        await StatusBar.setStyle({ style: Style.Dark });
        console.info('[FlashBite] StatusBar configured ✅');
      } catch (err) {
        // StatusBar not available on web
      }

      try {
        // SplashScreen: Hide after app is ready
        const { SplashScreen } = await import('@capacitor/splash-screen');
        await SplashScreen.hide();
      } catch (err) {
        // SplashScreen not available
      }

      try {
        // App lifecycle: handle back button and deep links
        const { App: CapApp } = await import('@capacitor/app');

        // Handle back button on Android
        const backHandler = await CapApp.addListener('backButton', ({ canGoBack }) => {
          if (canGoBack) {
            window.history.back();
          } else {
            CapApp.exitApp();
          }
        });

        // Handle app URL open (deep links)
        const urlHandler = await CapApp.addListener('appUrlOpen', (event) => {
          // Example: flashbite://order/123
          const slug = event.url.split('.app').pop();
          if (slug) {
            navigate(slug);
          }
        });

        // Handle app state changes
        const stateHandler = await CapApp.addListener('appStateChange', ({ isActive }) => {
          console.log('[FlashBite] App state:', isActive ? 'foreground' : 'background');
        });

        cleanup = () => {
          backHandler.remove();
          urlHandler.remove();
          stateHandler.remove();
        };
      } catch (err) {
        console.warn('[FlashBite] App plugin init failed:', err);
      }
    }

    initCapacitor();

    return () => {
      if (cleanup) cleanup();
    };
  }, [navigate]);

  return null; // This component renders nothing
}

function AuthGuard({ children }: { children: React.ReactNode }) {
  const { user, loading } = useAuth();
  
  if (loading) {
    return (
      <div className="min-h-[60vh] flex items-center justify-center">
        <div className="animate-spin rounded-full h-12 w-12 border-t-2 border-b-2 border-brand-neon"></div>
      </div>
    );
  }

  if (!user) {
    return <Login />;
  }

  return <>{children}</>;
}

export default function App() {
  const [showContact, setShowContact] = React.useState(false);

  return (
    <ErrorBoundary>
      <AuthProvider>
        <NotificationProvider>
          <CartProvider>
            <Router>
              {/* Initialize Capacitor plugins on native */}
              <CapacitorInit />
              <div className="min-h-screen flex flex-col">
                <NotificationToast />
                <NotificationPermission />
                <Navbar />
              <main className="flex-1">
                <AuthGuard>
                  <Routes>
                    <Route path="/" element={<Home />} />
                    <Route path="/cart" element={<Cart />} />
                    <Route path="/profile" element={<Profile />} />
                    <Route path="/admin" element={<Admin />} />
                    <Route path="/order/:orderId" element={<OrderTracking />} />
                    <Route path="/login" element={<Login />} />
                  </Routes>
                </AuthGuard>
              </main>
              
              <footer className="py-12 px-4 border-t border-gray-100 bg-white">
                  <div className="max-w-7xl mx-auto flex flex-col md:flex-row justify-between items-center gap-8">
                    <div className="flex items-center gap-2 group cursor-pointer">
                      <div className="bg-brand-neon p-1.5 rounded-lg group-hover:rotate-12 transition-transform">
                        <Zap className="w-5 h-5 text-white fill-current" />
                      </div>
                      <span className="text-xl font-black tracking-tighter italic text-gray-900">
                        FLASH<span className="text-brand-neon">BITE</span>
                      </span>
                    </div>
                    
                    <div className="flex flex-wrap justify-center gap-6 sm:gap-8 text-sm text-gray-400 font-bold uppercase tracking-widest">
                      <a href="#" className="hover:text-brand-neon transition-colors">Privacy</a>
                      <a href="#" className="hover:text-brand-neon transition-colors">Terms</a>
                      <a href="#" className="hover:text-brand-neon transition-colors">Help</a>
                      <button 
                        onClick={() => setShowContact(!showContact)}
                        className="hover:text-brand-neon transition-colors uppercase"
                      >
                        {showContact ? '8318171422 / 83030 64735' : 'Contact'}
                      </button>
                    </div>
                    
                    <p className="text-[10px] text-gray-300 font-mono font-bold uppercase tracking-widest">
                      &copy; 2026 FLASHBITE. ALL RIGHTS RESERVED.
                  </p>
                </div>
              </footer>
            </div>
          </Router>
        </CartProvider>
      </NotificationProvider>
    </AuthProvider>
    </ErrorBoundary>
  );
}
