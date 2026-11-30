// Must stay the first import: moves data saved under the old app name
import './lib/runMigration';
import React from 'react';
import ReactDOM from 'react-dom/client';
import App from './App';

// Fonts — Inter for everything
import '@fontsource/inter/400.css';
import '@fontsource/inter/500.css';
import '@fontsource/inter/600.css';
import '@fontsource/inter/700.css';
import '@fontsource/inter/800.css';

// Liquid Glass: glass tiers, ambient light, motion
import './styles/liquid.css';
import { applyGlassTier } from './lib/glass';

// Before the first paint, so glass never flashes at the wrong strength
applyGlassTier();

// Initialize Capacitor plugins (safe to import on web — they're no-ops)
import { Capacitor } from '@capacitor/core';
import { StatusBar, Style } from '@capacitor/status-bar';
import { SplashScreen } from '@capacitor/splash-screen';

// Only run StatusBar on native (Android/iOS) — web doesn't implement it
if (Capacitor.isNativePlatform()) {
  StatusBar.setStyle({ style: Style.Dark });
  StatusBar.setBackgroundColor({ color: '#060609' });
}

// Hide splash screen once the app is ready
SplashScreen.hide();

// UI demo build only (npm run build:demo): fake data, no playback
if (import.meta.env.MODE === 'demo') {
  const { installDemo } = await import('./demo/installDemo');
  installDemo();
}

ReactDOM.createRoot(document.getElementById('root')!).render(
  <React.StrictMode>
    <App />
  </React.StrictMode>,
);
