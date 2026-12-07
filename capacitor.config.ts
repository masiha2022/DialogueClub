import type { CapacitorConfig } from '@capacitor/cli';

/**
 * Capacitor configuration for ClubMan (React 19 + Vite SPA).
 */
const config: CapacitorConfig = {
  appId: 'ir.dialogueclub.clubman',
  appName: 'ClubMan',
  webDir: 'dist',
  bundledWebRuntime: false,
  server: {
    androidScheme: 'https',
    iosScheme: 'capacitor',
    cleartext: false,
  },
  android: {
    allowMixedContent: false,
    captureInput: true,
    webContentsDebuggingEnabled: false,
    backgroundColor: '#090B10',
    initialFocus: true,
  },
  ios: {
    contentInset: 'always',
    backgroundColor: '#090B10',
    limitsNavigationsToAppBoundDomains: false,
  },
  plugins: {
    SplashScreen: {
      launchShowDuration: 2000,
      launchAutoHide: false,
      backgroundColor: '#090B10',
      androidSplashResourceName: 'splash',
      androidScaleType: 'CENTER_CROP',
      showSpinner: false,
      splashFullScreen: true,
      splashImmersive: true,
    },
    StatusBar: {
      overlaysWebView: false,
      style: 'DARK',
      backgroundColor: '#090B10',
    },
    Keyboard: {
      resize: 'body',
      style: 'DARK',
      resizeOnFullScreen: true,
    },
    LocalNotifications: {
      smallIcon: 'ic_launcher_foreground',
      iconColor: '#F59E0B',
    },
  },
};

export default config;
