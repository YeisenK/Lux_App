import type { Metadata, Viewport } from 'next';
import { Inter, Source_Serif_4 } from 'next/font/google';
import './globals.css';
import { Providers } from './providers';
import { AccountGate } from '@/components/account/AccountGate';
import { Toaster } from '@/components/ui/Toaster';
import { withBase } from '@/lib/base';

const sans = Inter({ subsets: ['latin'], variable: '--font-sans', display: 'swap' });
const serif = Source_Serif_4({ subsets: ['latin'], variable: '--font-serif', display: 'swap' });

export const metadata: Metadata = {
  title: { default: 'Lux', template: '%s · Lux' },
  description: 'Biblia, oración, Rosario y novenas: lectura, comparación de versiones, búsqueda y vida de oración católica.',
  manifest: withBase('/manifest.webmanifest'),
  icons: { icon: withBase('/icons/icon.svg'), apple: withBase('/icons/apple-touch-icon.png') },
  appleWebApp: { capable: true, title: 'Lux', statusBarStyle: 'black-translucent' },
};
export const viewport: Viewport = { themeColor: '#000000', width: 'device-width', initialScale: 1, viewportFit: 'cover' };

// Evita el parpadeo de tema antes de hidratar.
const themeScript = `try{var s=JSON.parse(localStorage.getItem('bc.settings')||'{}');var t=s.theme||'black';if(t==='dark'&&!(s.themeRev>=2))t='black';if(t==='system')t=matchMedia('(prefers-color-scheme: dark)').matches?'black':'light';document.documentElement.setAttribute('data-theme',t);if(s.simpleMode)document.documentElement.classList.add('simple');var fs=s.fontScale||1;if(s.simpleMode&&fs<1.25)fs=1.25;if(fs!==1)document.documentElement.style.setProperty('--font-scale',fs);if(s.lineHeight)document.documentElement.style.setProperty('--line-height',s.lineHeight)}catch(e){}`;

export default function RootLayout({ children }: { children: React.ReactNode }) {
  return (
    <html lang="es" className={`${sans.variable} ${serif.variable}`} suppressHydrationWarning>
      <head>
        <script dangerouslySetInnerHTML={{ __html: themeScript }} />
      </head>
      <body>
        <Providers>
          <AccountGate>{children}</AccountGate>
          <Toaster />
        </Providers>
      </body>
    </html>
  );
}
