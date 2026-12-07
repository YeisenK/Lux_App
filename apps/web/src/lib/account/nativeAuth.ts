/**
 * Sesión de la app nativa (APK). El WebView sirve la web desde https://localhost, así que la cookie de la API
 * (yeisen.dev) no sirve: al entrar, la API devuelve el token de sesión (`X-Lux-Client: android`) y la app lo manda como
 * `Authorization: Bearer`. Nada de cookies.
 *
 * El token se guarda en el almacenamiento privado de la app con @capacitor/filesystem (Directory.Data, que ya forma
 * parte del APK; @capacitor/preferences no está instalado y no se añade otra dependencia nativa). No va a
 * localStorage. En memoria se guarda una copia para no leer el archivo en cada petición.
 */
const FILE = 'lux-account/session.json';

export interface TokenStore {
  read(): Promise<string | null>;
  write(token: string): Promise<void>;
  remove(): Promise<void>;
}

const valid = (t: unknown): t is string => typeof t === 'string' && /^[a-f0-9]{64}$/.test(t);

/** Almacén por defecto: archivo privado de la app (Capacitor Filesystem, Directory.Data). */
export const filesystemStore: TokenStore = {
  async read() {
    const { Filesystem, Directory, Encoding } = await import('@capacitor/filesystem');
    try {
      const r = await Filesystem.readFile({ path: FILE, directory: Directory.Data, encoding: Encoding.UTF8 });
      const o = JSON.parse(typeof r.data === 'string' ? r.data : '') as { token?: unknown } | null;
      return valid(o?.token) ? o.token : null;
    } catch {
      return null; // no existe todavía, o está dañado
    }
  },
  async write(token) {
    const { Filesystem, Directory, Encoding } = await import('@capacitor/filesystem');
    await Filesystem.writeFile({ path: FILE, directory: Directory.Data, encoding: Encoding.UTF8, data: JSON.stringify({ token }), recursive: true });
  },
  async remove() {
    const { Filesystem, Directory } = await import('@capacitor/filesystem');
    await Filesystem.deleteFile({ path: FILE, directory: Directory.Data }).catch(() => undefined);
  },
};

let store: TokenStore = filesystemStore;
let cached: Promise<string | null> | null = null;

/** Solo para pruebas: cambia el almacén y olvida la copia en memoria. */
export function _setTokenStore(s: TokenStore | null): void {
  store = s ?? filesystemStore;
  cached = null;
}

export function getNativeToken(): Promise<string | null> {
  cached ??= store.read().catch(() => null);
  return cached;
}

export async function setNativeToken(token: string): Promise<void> {
  if (!valid(token)) throw new Error('Token de sesión no válido.');
  cached = Promise.resolve(token);
  await store.write(token);
}

export async function clearNativeToken(): Promise<void> {
  cached = Promise.resolve(null);
  await store.remove().catch(() => undefined);
}
