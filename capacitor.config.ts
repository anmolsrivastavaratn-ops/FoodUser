import type { CapacitorConfig } from '@capacitor/cli';

const config: CapacitorConfig = {
  appId: 'com.flashbite.app',
  appName: 'FlashBite',
  webDir: 'dist',
  // Allow Razorpay and bank redirect URLs to work inside WebView
  server: {
    allowNavigation: [
      'api.razorpay.com',
      '*.razorpay.com',
      'checkout.razorpay.com',
      '*.bankofbaroda.co.in',
      '*.hdfcbank.com',
      '*.icicibank.com',
      '*.sbi.co.in',
      '*.axisbank.com',
      '*.kotak.com',
      '*.yesbank.in',
      '*.paytm.com',
      '*.phonepe.com',
      '*.googleapis.com',
      '*',
    ],
  },
  // Plugins configuration
  plugins: {
    PushNotifications: {
      // Show push notification when app is in foreground
      presentationOptions: ['badge', 'sound', 'alert'],
    },
    SplashScreen: {
      launchShowDuration: 1500,
      launchAutoHide: true,
      backgroundColor: '#FF5200',
      showSpinner: true,
      spinnerColor: '#FFFFFF',
      androidScaleType: 'CENTER_CROP',
    },
    LocalNotifications: {
      iconColor: '#FF5200',
    },
  },
};

export default config;
