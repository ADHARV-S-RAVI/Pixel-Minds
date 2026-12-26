import { PixelSplash } from './components/Loading';
import { DevicePushProvider } from './contexts/DevicePush';
import { InboxProvider } from './contexts/Inbox';
import { RewardsProvider } from './contexts/Rewards';
import { StrictMode } from 'react';
import { createRoot } from 'react-dom/client';
import { BrowserRouter } from 'react-router-dom';
import './index.css';
import App from './App';
import { ThemeProvider } from './contexts/ThemeContext';
import { AuthProvider } from './contexts/AuthContext';
import { AppProvider } from './store';

// Register Service Worker for PWA installation & offline caching
if (import.meta.env.PROD && typeof window !== 'undefined' && 'serviceWorker' in navigator) {
  navigator.serviceWorker.addEventListener('message', event => {
    if (event.data?.type === 'refresh-inbox') window.dispatchEvent(new Event('pm:notification-update'));
  });
  // Start before the permission prompt, even if images are still loading.
  navigator.serviceWorker.register('/sw.js', { updateViaCache: 'none' }).catch((err) => {
    console.warn('[PWA] Service Worker registration failed:', err);
  });
}

createRoot(document.getElementById('root')!).render(
  <StrictMode>
    <ThemeProvider>
      <PixelSplash />
      <AuthProvider>
        <RewardsProvider>
          <AppProvider>
            <BrowserRouter>
              <InboxProvider>
                <DevicePushProvider><App /></DevicePushProvider>
              </InboxProvider>
            </BrowserRouter>
          </AppProvider>
        </RewardsProvider>
      </AuthProvider>
    </ThemeProvider>
  </StrictMode>
);
