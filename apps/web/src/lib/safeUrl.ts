/**
 * URL externa segura para `href`: solo http(s), sin credenciales ni caracteres de control. Cualquier otra cosa
 * (`javascript:`, `data:`, `vbscript:`, `blob:`, URL relativas…) devuelve `null`. Se usa con todo enlace cuyo destino
 * viene de datos (paquetes de contenido, catálogos, sincronización).
 */
export function safeHttpUrl(raw: unknown): string | null {
  if (typeof raw !== 'string' || raw.length > 4000) return null;
  // eslint-disable-next-line no-control-regex
  if (/[\u0000- \u007f-\u009f]/.test(raw)) return null;
  try {
    const u = new URL(raw);
    if (u.protocol !== 'https:' && u.protocol !== 'http:') return null;
    if (u.username || u.password) return null;
    return u.href;
  } catch {
    return null;
  }
}
