import type { CapacitorConfig } from '@capacitor/cli';

const config: CapacitorConfig = {
  appId: 'com.kinelle.app',
  appName: 'Kinelle',
  webDir: 'dist',
  server: {
    androidScheme: 'http',
    // Development only: KINELLE_DEV_SERVER=http://localhost:5173 makes the app
    // load the Vite dev server (reach it with `adb reverse tcp:5173 tcp:5173`)
    ...(process.env.KINELLE_DEV_SERVER ? { url: process.env.KINELLE_DEV_SERVER, cleartext: true } : {}),
  },
  plugins: {
    SplashScreen: {
      launchShowDuration: 1500,
      backgroundColor: '#060609',
      showSpinner: false,
      androidScaleType: 'CENTER_CROP',
    },
    StatusBar: {
      style: 'DARK',
      backgroundColor: '#060609',
      overlaysWebView: false,
    },
  },
  android: {
    backgroundColor: '#0a0a0a',
    buildOptions: {
      keystorePath: undefined,
      keystorePassword: undefined,
      keystoreAlias: undefined,
      keystoreAliasPassword: null,
      signingType: 'apksigner',
    },
  },
};

export default config;
