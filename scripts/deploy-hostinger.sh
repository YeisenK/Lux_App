#!/usr/bin/env bash
# Despliega Lux en https://yeisen.dev/lux (Hostinger plan Single, sin SSH) por FTPS con curl.
#
# Qué hace:
#   1. Compila la web (NEXT_PUBLIC_BASE_PATH=/lux, NEXT_PUBLIC_ACCOUNTS=required, NEXT_PUBLIC_CONTENT_BASE=/lux/content/,
#      NEXT_PUBLIC_PRELOAD_ALL=1, NEXT_PUBLIC_ART_HD=1); el build copia content/ a out/content/ (≈ 120 MB) y los cuadros en HD (public-hd/) a out/art-hd/ y out/portraits-hd/, y se sube con el resto.
#   2. Empaqueta la API con apps/api/scripts/bundle.mjs (LUX_BASE_PATH=/lux) en dist-hostinger/lux/.
#   3. Copia apps/web/out/ a dist-hostinger/lux/.
#   4. Sube todo con UNA sola invocación de curl (archivo -K con pares upload-file/url y
#      --ftp-create-dirs: una sola conexión FTPS reutilizada). Orden: primero todo lo demás y al
#      final los index.html y sw.js, para no servir HTML que apunte a JS que aún no se ha subido.
#   5. Comprueba https://yeisen.dev/lux/api/health.
#
# NO borra nada del servidor: los archivos antiguos se quedan (p. ej. los _next/static/ con hash de
# versiones anteriores). Son inofensivos: nadie los referencia ya y pesan poco. Si hace falta
# limpiar, se hace a mano desde el Administrador de archivos de hPanel.
# Tampoco toca domains/yeisen.dev/lux-config/ (los secretos viven fuera de la web).
#
# Uso:  scripts/deploy-hostinger.sh [--dry-run] [--only-api | --only-web]
#   --dry-run   genera todo y muestra el resumen de archivos, sin conectar ni subir.
#   --only-api  sube solo lux/api/ (no compila la web).
#   --only-web  sube la web y el .htaccess, no la API.
#
# Variables (con valor por defecto):
#   LUX_FTP_HOST    5.183.10.142   (IP del FTP; el certificado es *.hstgr.io, ver LUX_FTP_NAME)
#   LUX_FTP_USER    u989580920
#   LUX_REMOTE_DIR  domains/yeisen.dev/public_html/lux   (relativa a la raíz FTP = home)
#   LUX_FTP_NAME    ftp.hstgr.io   (nombre que se valida contra el certificado TLS)
#   LUX_PUBLIC_URL  https://yeisen.dev/lux
# La contraseña: FTP_PASS en ~/.lux-secretos (líneas CLAVE=valor). Nunca se imprime; se escribe en un
# .netrc temporal (600) que se borra al salir.
set -euo pipefail

HOST="${LUX_FTP_HOST:-5.183.10.142}"
USER_FTP="${LUX_FTP_USER:-u989580920}"
REMOTE_DIR="${LUX_REMOTE_DIR:-domains/yeisen.dev/public_html/lux}"
FTP_NAME="${LUX_FTP_NAME:-ftp.hstgr.io}"
PUBLIC_URL="${LUX_PUBLIC_URL:-https://yeisen.dev/lux}"
SECRETS_FILE="${LUX_SECRETS_FILE:-$HOME/.lux-secretos}"
BASE_PATH=/lux

DRY=0; ONLY=""
for arg in "$@"; do
  case "$arg" in
    --dry-run)  DRY=1 ;;
    --only-api) ONLY=api ;;
    --only-web) ONLY=web ;;
    -h|--help)  sed -n '2,32p' "$0"; exit 0 ;;
    *) echo "Opción desconocida: $arg (usa --dry-run, --only-api, --only-web)" >&2; exit 2 ;;
  esac
done

ROOT="$(cd "$(dirname "${BASH_SOURCE[0]}")/.." && pwd)"
cd "$ROOT"
DIST="$ROOT/dist-hostinger/lux"
REMOTE_DIR="${REMOTE_DIR#/}"; REMOTE_DIR="${REMOTE_DIR%/}"

TMP="$(mktemp -d)"
trap 'rm -rf "$TMP"' EXIT INT TERM
CFG="$TMP/curl.cfg"; NETRC="$TMP/netrc"

# ── 1-3. Compilar y empaquetar ────────────────────────────────────────────────
rm -rf "$DIST"
if [[ "$ONLY" != api ]]; then
  echo "==> Compilando la web (base $BASE_PATH, cuentas obligatorias, contenido en $BASE_PATH/content/ y precarga)"
  pnpm --filter @bc/shared build >/dev/null
  NEXT_PUBLIC_BASE_PATH="$BASE_PATH" NEXT_PUBLIC_ACCOUNTS=required NEXT_PUBLIC_CONTENT_BASE="$BASE_PATH/content/" NEXT_PUBLIC_PRELOAD_ALL=1 NEXT_PUBLIC_ART_HD=1 pnpm --filter @bc/web build >/dev/null
  test -f apps/web/out/index.html || { echo "No existe apps/web/out/index.html" >&2; exit 1; }
fi
echo "==> Empaquetando la API"
LUX_BASE_PATH="$BASE_PATH" pnpm --filter @bc/api bundle >/dev/null
if [[ "$ONLY" != api ]]; then
  cp -a apps/web/out/. "$DIST/"   # no pisa .htaccess ni api/ (la web no los trae)
fi
if [[ ! -f "$DIST/.htaccess" || ! -f "$DIST/api/index.php" ]]; then
  echo "Paquete incompleto en $DIST" >&2; exit 1
fi
# Seguridad: jamás se sube una configuración real.
if find "$DIST" \( -name 'config.local.php' -o -name '.env*' -o -name '*.sqlite' \) | grep -q .; then
  echo "Hay secretos en $DIST; aborto." >&2; exit 1
fi

# ── 4. Lista de subida y archivo -K (lo genera node: codifica URLs y escapa comillas) ──
LUX_DIST="$DIST" LUX_ONLY="$ONLY" LUX_REMOTE="$REMOTE_DIR" LUX_HOSTNAME="$FTP_NAME" \
LUX_CFG="$CFG" LUX_IP="$HOST" node --input-type=module - <<'JS'
import { readdirSync, writeFileSync, statSync } from 'node:fs';
import { join, relative, sep } from 'node:path';
const { LUX_DIST: dist, LUX_ONLY: only, LUX_REMOTE: remote, LUX_HOSTNAME: name, LUX_CFG: cfg, LUX_IP: ip } = process.env;
const files = [];
(function walk(d) {
  for (const e of readdirSync(d, { withFileTypes: true })) {
    const p = join(d, e.name);
    if (e.isDirectory()) walk(p); else if (e.isFile()) files.push(p);
  }
})(dist);
const rel = (p) => relative(dist, p).split(sep).join('/');
let list = files.map((p) => ({ p, r: rel(p), size: statSync(p).size }));
if (only === 'api') list = list.filter((f) => f.r.startsWith('api/'));
if (only === 'web') list = list.filter((f) => !f.r.startsWith('api/'));
// 0 = normal, 1 = index.html (en cualquier carpeta), 2 = sw.js (el último de todos)
const rank = (r) => (r === 'sw.js' ? 2 : r === 'index.html' || r.endsWith('/index.html') ? 1 : 0);
list.sort((a, b) => rank(a.r) - rank(b.r) || (a.r < b.r ? -1 : 1));
const q = (s) => '"' + s.replace(/\\/g, '\\\\').replace(/"/g, '\\"') + '"';
const enc = (r) => r.split('/').map(encodeURIComponent).join('/');
let out = [
  '# Generado por scripts/deploy-hostinger.sh (sin secretos: la contraseña va en el .netrc)',
  'ssl-reqd', 'ftp-create-dirs', 'globoff', 'silent', 'show-error',
  'connect-timeout = 30', 'retry = 3', 'retry-delay = 2',
  `resolve = "${name}:21:${ip}"`, '',
].join('\n');
for (const f of list) {
  out += `upload-file = ${q(f.p)}\nurl = ${q(`ftp://${name}/${remote}/${enc(f.r)}`)}\n`;
}
writeFileSync(cfg, out, { mode: 0o600 });
const total = list.reduce((s, f) => s + f.size, 0);
const tail = list.filter((f) => rank(f.r) > 0);
console.log(`Archivos a subir: ${list.length}`);
console.log(`Tamaño total:     ${(total / 1048576).toFixed(2)} MiB (${total} bytes)`);
console.log(`Destino:          ftp://${name}(${ip})/${remote}/`);
console.log(`Al final (${tail.length}):     ${tail.map((f) => f.r).join(', ')}`);
const top = {};
for (const f of list) {
  const k = f.r.includes('/') ? f.r.split('/')[0] + '/' : f.r;
  (top[k] ??= { n: 0, b: 0 }); top[k].n++; top[k].b += f.size;
}
console.log('Las 10 entradas de primer nivel más pesadas:');
for (const [k, v] of Object.entries(top).sort((a, b) => b[1].b - a[1].b).slice(0, 10)) console.log(`  ${k.padEnd(22)} ${String(v.n).padStart(5)} archivos  ${(v.b / 1024).toFixed(0).padStart(8)} KiB`);
JS

if [[ "$DRY" == 1 ]]; then
  echo "==> --dry-run: no se conecta ni se sube nada. Paquete en $DIST"
  exit 0
fi

# ── Contraseña → .netrc temporal (600), sin imprimirla ───────────────────────
PASS="${FTP_PASS:-}"
if [[ -z "$PASS" && -r "$SECRETS_FILE" ]]; then
  PASS="$(grep -E '^[[:space:]]*FTP_PASS=' "$SECRETS_FILE" | tail -n1 | cut -d= -f2- || true)"
  PASS="${PASS%$'\r'}"
  if [[ "$PASS" == \"*\" || "$PASS" == \'*\' ]]; then PASS="${PASS:1:${#PASS}-2}"; fi
fi
[[ -n "$PASS" ]] || { echo "Falta FTP_PASS en $SECRETS_FILE (formato FTP_PASS=valor)" >&2; exit 1; }
if [[ "$PASS" == *[[:space:]\"\\]* ]]; then
  echo "FTP_PASS contiene espacios, comillas o barras: no soportado en .netrc" >&2; exit 1
fi
umask 077
printf 'machine %s login %s password %s\n' "$FTP_NAME" "$USER_FTP" "$PASS" > "$NETRC"
chmod 600 "$NETRC"
unset PASS

echo "==> Subiendo por FTPS (una sola conexión)"
curl -K "$CFG" --netrc-file "$NETRC"
echo "==> Subida completada."

# ── 5. Comprobación ──────────────────────────────────────────────────────────
echo "==> $PUBLIC_URL/api/health"
curl -sS --max-time 20 -w '\nHTTP %{http_code}\n' "$PUBLIC_URL/api/health" || echo "No se pudo consultar /api/health" >&2
