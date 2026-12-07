import { assertPack, type CatalogEntry, type ContentPack } from '@bc/shared';

export const toHex = (buf: ArrayBuffer) => [...new Uint8Array(buf)].map((b) => b.toString(16).padStart(2, '0')).join('');

export async function sha256Hex(data: ArrayBuffer | Uint8Array): Promise<string> {
  const bytes = data instanceof Uint8Array ? data : new Uint8Array(data);
  return toHex(await crypto.subtle.digest('SHA-256', bytes as BufferSource));
}

export async function verifySha256(data: ArrayBuffer | Uint8Array, expected: string) {
  const got = await sha256Hex(data);
  if (got !== expected.trim().toLowerCase()) throw new Error('La verificación sha256 falló: el archivo está dañado o fue alterado');
}

export const isGzip = (b: Uint8Array) => b.length > 2 && b[0] === 0x1f && b[1] === 0x8b;

/** Límites de descarga: lo comprimido (red) y lo descomprimido (memoria; protege de «bombas» gzip). */
export const MAX_PACK_DOWNLOAD_BYTES = 120 * 1024 * 1024;
export const MAX_PACK_TEXT_BYTES = 600 * 1024 * 1024;

/** Descomprime gzip con DecompressionStream; si no es gzip, devuelve el texto tal cual. Corta si supera `maxBytes`. */
export async function gunzipToText(data: ArrayBuffer | Uint8Array, maxBytes = MAX_PACK_TEXT_BYTES): Promise<string> {
  const bytes = data instanceof Uint8Array ? data : new Uint8Array(data);
  if (!isGzip(bytes)) {
    if (bytes.length > maxBytes) throw new Error('El paquete es demasiado grande');
    return new TextDecoder().decode(bytes);
  }
  const ds = new DecompressionStream('gzip');
  const writer = ds.writable.getWriter();
  void writer.write(bytes as BufferSource).then(() => writer.close()).catch(() => undefined);
  const reader = ds.readable.getReader();
  const dec = new TextDecoder();
  let out = '';
  let total = 0;
  for (;;) {
    const { done, value } = await reader.read();
    if (done) break;
    total += value.length;
    if (total > maxBytes) {
      void reader.cancel().catch(() => undefined);
      throw new Error('El paquete descomprimido es demasiado grande');
    }
    out += dec.decode(value, { stream: true });
  }
  return out + dec.decode();
}

export function parsePack(text: string): ContentPack {
  let json: unknown;
  try {
    json = JSON.parse(text);
  } catch {
    throw new Error('El paquete no es JSON válido');
  }
  assertPack(json);
  return json;
}

export function resolvePackUrl(catalogUrl: string, entryUrl: string): string {
  // El catálogo puede ser una ruta del propio sitio (`/lux/content/catalog.json`): se resuelve contra la página.
  const page = typeof location !== 'undefined' && /^https?:/.test(location.href) ? location.href : 'http://localhost/';
  const u = new URL(entryUrl, new URL(catalogUrl, page));
  // Solo http(s): un catálogo no puede apuntar a `javascript:`, `data:`, `file:`, `blob:`…
  if (u.protocol !== 'https:' && u.protocol !== 'http:') throw new Error('La dirección del paquete no es válida');
  if (u.username || u.password) throw new Error('La dirección del paquete no es válida');
  return u.toString();
}

export interface DownloadOptions {
  fetchImpl?: typeof fetch;
  onProgress?: (fraction: number) => void;
  signal?: AbortSignal;
}

/** Descarga, verifica sha256, descomprime y valida un paquete del catálogo. */
export async function downloadPack(entry: CatalogEntry, catalogUrl: string, opts: DownloadOptions = {}): Promise<ContentPack> {
  const f = opts.fetchImpl ?? ((...a: Parameters<typeof fetch>) => fetch(...a));
  const res = await f(resolvePackUrl(catalogUrl, entry.url), { signal: opts.signal });
  if (!res.ok) throw new Error(`No se pudo descargar "${entry.title}" (${res.status})`);
  const total = Number(res.headers.get('content-length')) || entry.bytes || 0;
  // Tope de descarga: el menor entre el máximo absoluto y el doble de lo que anuncia el catálogo (con margen).
  const cap = entry.bytes > 0 ? Math.min(MAX_PACK_DOWNLOAD_BYTES, entry.bytes * 2 + 1024 * 1024) : MAX_PACK_DOWNLOAD_BYTES;
  if (total > cap) throw new Error(`"${entry.title}" es mayor de lo anunciado; se cancela la descarga`);
  let buf: Uint8Array;
  if (res.body) {
    const reader = res.body.getReader();
    const chunks: Uint8Array[] = [];
    let got = 0;
    for (;;) {
      const { done, value } = await reader.read();
      if (done) break;
      chunks.push(value);
      got += value.length;
      if (got > cap) {
        void reader.cancel().catch(() => undefined);
        throw new Error(`"${entry.title}" es mayor de lo anunciado; se cancela la descarga`);
      }
      if (total) opts.onProgress?.(Math.min(0.99, got / total));
    }
    buf = new Uint8Array(got);
    let o = 0;
    for (const c of chunks) (buf.set(c, o), (o += c.length));
  } else buf = new Uint8Array(await res.arrayBuffer());
  if (!/^[0-9a-f]{64}$/i.test((entry.sha256 ?? '').trim())) throw new Error('El catálogo no indica un sha256 válido para este paquete');
  await verifySha256(buf, entry.sha256);
  const pack = parsePack(await gunzipToText(buf));
  if (pack.id !== entry.id) throw new Error(`El paquete descargado (${pack.id}) no corresponde a ${entry.id}`);
  return pack;
}
