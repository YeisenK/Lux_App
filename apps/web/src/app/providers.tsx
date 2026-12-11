'use client';
import { QueryClient, QueryClientProvider } from '@tanstack/react-query';
import { useEffect, useState, type ReactNode } from 'react';
import { SettingsProvider } from '@/hooks/useSettings';
import { NotificationSync } from '@/components/NotificationSync';
import { WidgetSync } from '@/components/WidgetSync';
import { CompanionSync } from '@/components/saints/CompanionSync';
import { BundledPrayersBootstrap } from '@/hooks/usePrayers';
import { BundledPacksBootstrap } from '@/hooks/useBundled';
import { PreloadBootstrap } from '@/hooks/usePreload';
import { Welcome } from '@/components/onboarding/Welcome';
import { AccountProvider } from '@/lib/account/session';
import { initNative } from '@/lib/native/init';
import { isNative } from '@/lib/native/platform';
import { withBase } from '@/lib/base';

export function Providers({ children }: { children: ReactNode }) {
  const [qc] = useState(() => new QueryClient({ defaultOptions: { queries: { refetchOnWindowFocus: false } } }));
  useEffect(() => {
    let cleanup: () => void = () => undefined;
    let alive = true;
    void isNative().then((native) => {
      if (!alive) return;
      if (native) {
        // En Android el contenido ya va empaquetado: sin service worker.
        void initNative().then((c) => (alive ? (cleanup = c) : c())).catch(() => undefined);
      } else if ('serviceWorker' in navigator && process.env.NODE_ENV === 'production') {
        navigator.serviceWorker.register(withBase('/sw.js'), { scope: withBase('/') }).catch(() => undefined);
      }
    });
    return () => {
      alive = false;
      cleanup();
    };
  }, []);
  return (
    <QueryClientProvider client={qc}>
      <SettingsProvider>
        <NotificationSync />
        <WidgetSync />
        <CompanionSync />
        <BundledPrayersBootstrap />
        <BundledPacksBootstrap />
        <PreloadBootstrap />
        <AccountProvider>{children}</AccountProvider>
        <Welcome />
      </SettingsProvider>
    </QueryClientProvider>
  );
}
