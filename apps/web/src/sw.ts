import { NetworkOnly, Serwist } from 'serwist';

declare const self: {
  __SW_MANIFEST: { url: string; revision: string | null }[];
  addEventListener: (type: string, cb: (e: unknown) => void) => void;
  skipWaiting: () => void;
};

const serwist = new Serwist({
  precacheEntries: self.__SW_MANIFEST,
  precacheOptions: { ignoreURLParametersMatching: [/.*/], cleanupOutdatedCaches: true },
  skipWaiting: true,
  clientsClaim: true,
  navigationPreload: false,
  // La API de cuentas y sincronización (`/api/`, o `/lux/api/` en subcarpeta) NUNCA se cachea: solo red (la lectura sin conexión usa IndexedDB).
  // Las pantallas de cuenta (/entrar/, /cuenta/…) son HTML estático y van en el precaché, así que abren sin conexión.
  // Los cuadros en alta calidad de Wikimedia se descargan al vuelo y nunca se guardan.
  runtimeCaching: [
    { matcher: ({ url }: { url: URL }) => /(^|\/)api(\/|$)/.test(url.pathname), handler: new NetworkOnly() },
    { matcher: ({ url }: { url: URL }) => /(^|\.)wikimedia\.org$/.test(url.hostname), handler: new NetworkOnly() },
  ],
});
serwist.addEventListeners();
