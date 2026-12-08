import type { CapacitorConfig } from '@capacitor/cli';

/**
 * Capacitor configuration for ClubMan (Android-only, Android 8+ / API 26 compatible).
 */
const config: CapacitorConfig = {
  appId: 'ir.dialogueclub.clubman',
  appName: 'ClubMan',
  webDir: 'dist',
  bundledWebRuntime: false,
  server: {
    androidScheme: 'https',
    cleartext: false,
  },
  android: {
    allowMixedContent: false,
    captureInput: true,
    webContentsDebuggingEnabled: false,
    backgroundColor: '#090B10',
    initialFocus: true,
  },
  plugins: {
    SplashScreen: {
      launchShowDuration: 2000,
      launchAutoHide: false,
      backgroundColor: '#090B10',
      androidSplashResourceName: 'splash',
      androidScaleType: 'CENTER_CROP',
      showSpinner: false,
      splashFullScreen: false,
      splashImmersive: false,
    },
    LocalNotifications: {
      smallIcon: 'ic_launcher_foreground',
      iconColor: '#F59E0B',
    },
  },
};

export default config;
