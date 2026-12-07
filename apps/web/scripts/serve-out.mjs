// Servidor estático mínimo para previsualizar `out/` (puerto 3000).
// API_PROXY=http://127.0.0.1:8787 reenvía `/api/*` (método, cabeceras, cookies y cuerpo) a la API PHP: así la web y la
// API comparten origen en local igual que en Hostinger (docs/CUENTAS.md).
import { createServer, request as httpRequest } from 'node:http';
import { request as httpsRequest } from 'node:https';
import { readFileSync } from 'node:fs';
import { readFile, stat } from 'node:fs/promises';
import { extname, join, normalize } from 'node:path';
import { fileURLToPath } from 'node:url';

const root = join(fileURLToPath(new URL('.', import.meta.url)), '..', 'out');
const types = { '.html': 'text/html; charset=utf-8', '.js': 'text/javascript', '.css': 'text/css', '.json': 'application/json', '.webmanifest': 'application/manifest+json', '.svg': 'image/svg+xml', '.png': 'image/png', '.txt': 'text/plain', '.webp': 'image/webp', '.jpg': 'image/jpeg', '.woff2': 'font/woff2' };
// CSP=«política» (o CSP_FILE=ruta a un .htaccess, de donde se extrae la cabecera Content-Security-Policy) añade la cabecera a
// cada respuesta; CSP_REPORT_ONLY=1 la envía como «Report-Only». Sirve para probar la CSP de producción en local.
let csp = process.env.CSP ?? '';
if (!csp && process.env.CSP_FILE) csp = /Content-Security-Policy "([^"]+)"/.exec(readFileSync(process.env.CSP_FILE, 'utf8'))?.[1] ?? '';
const cspHeader = process.env.CSP_REPORT_ONLY ? 'Content-Security-Policy-Report-Only' : 'Content-Security-Policy';
const proxy = process.env.API_PROXY ? new URL(process.env.API_PROXY) : null;
// BASE_PATH=/lux sirve out/ bajo /lux (como yeisen.dev/lux); compila con NEXT_PUBLIC_BASE_PATH igual.
const base = (process.env.BASE_PATH ?? '').replace(/\/+$/, '');
function forward(req, res) {
  const send = proxy.protocol === 'https:' ? httpsRequest : httpRequest;
  const headers = { ...req.headers, host: proxy.host };
  const up = send({ protocol: proxy.protocol, hostname: proxy.hostname, port: proxy.port, method: req.method, path: req.url, headers }, (r) => {
    res.writeHead(r.statusCode ?? 502, r.headers);
    r.pipe(res);
  });
  up.on('error', () => { if (!res.headersSent) res.writeHead(502, { 'Content-Type': 'application/json' }); res.end(JSON.stringify({ error: 'proxy', message: 'No se pudo conectar con la API.' })); });
  req.pipe(up);
}
createServer(async (req, res) => {
  const url = req.url ?? '/';
  if (base && !(url === base || url.startsWith(base + '/') || url.startsWith(base + '?'))) { res.writeHead(404); return res.end('Fuera de ' + base); }
  const rel = base ? url.slice(base.length) || '/' : url;
  if (proxy && /^\/api(\/|\?|$)/.test(rel)) return forward(req, res);
  let p = normalize(decodeURIComponent(new URL(rel, 'http://x').pathname)).replace(/^(\.\.[/\\])+/, '');
  let file = join(root, p);
  try { if ((await stat(file)).isDirectory()) file = join(file, 'index.html'); } catch { file = join(root, p + '.html'); }
  try { const b = await readFile(file); res.writeHead(200, { 'Content-Type': types[extname(file)] ?? 'application/octet-stream', ...(csp ? { [cspHeader]: csp } : {}) }); res.end(b); }
  catch { res.writeHead(404); res.end('No encontrado'); }
}).listen(Number(process.env.PORT) || 3000, () => console.log(`http://localhost:${Number(process.env.PORT) || 3000}`));
