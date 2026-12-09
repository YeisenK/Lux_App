// Prepara la API para Hostinger en dist-hostinger/api/ (en la raíz del repositorio).
//
// Resultado:
//   dist-hostinger/.htaccess        HTTPS, cabeceras y caché de la web estática (de hostinger/root.htaccess)
//   dist-hostinger/api/             index.php, install.php, .htaccess (de public/)
//   dist-hostinger/api/src/         código PHP (con .htaccess «Require all denied»)
//   dist-hostinger/api/migrations/  SQL (con .htaccess «Require all denied»)
//   dist-hostinger/api/migrate.php  migración por SSH (bloqueado desde la web por api/.htaccess)
//   dist-hostinger/api/admin.php    administración de cuentas por SSH (ídem)
//
// NO se empaqueta ningún contenido de educadores (ni siquiera educator-content.example/): el real vive fuera del
// repositorio y de la web (config `educator_content_dir`, p. ej. domains/yeisen.dev/lux-educadores/) y se sube a mano.
//
// La web estática (apps/web/out) se copia aparte a dist-hostinger/ (ver docs/DESPLIEGUE_HOSTINGER.md).
import { cp, mkdir, readFile, rm, writeFile } from 'node:fs/promises';
import { resolve } from 'node:path';

const apiDir = resolve(import.meta.dirname, '..');
// LUX_BASE_PATH=/lux prepara la app para una subcarpeta (yeisen.dev/lux): todo va a dist-hostinger/lux/.
// LUX_BASE_PATH (p. ej. /lux): solo segmentos simples, sin «..» ni barra final.
const base = (process.env.LUX_BASE_PATH ?? '').trim().replace(/\/+$/, '');
if (base && !/^(\/[A-Za-z0-9_-][A-Za-z0-9._-]*)+$/.test(base)) throw new Error(`LUX_BASE_PATH no válido: ${base}`);
// LUX_BUNDLE_OUT cambia la carpeta de salida (lo usan las pruebas para no tocar dist-hostinger/).
const outRoot = resolve(process.env.LUX_BUNDLE_OUT ?? resolve(apiDir, '../../dist-hostinger'), '.' + (base || '/'));
const out = resolve(outRoot, 'api');

const DENY = `# Acceso web denegado: este directorio solo lo lee PHP.
<IfModule mod_authz_core.c>
  Require all denied
</IfModule>
<IfModule !mod_authz_core.c>
  Order allow,deny
  Deny from all
</IfModule>
`;

await rm(out, { recursive: true, force: true });
await mkdir(out, { recursive: true });
await cp(resolve(apiDir, 'public'), out, { recursive: true });
await cp(resolve(apiDir, 'src'), resolve(out, 'src'), { recursive: true });
await cp(resolve(apiDir, 'migrations'), resolve(out, 'migrations'), { recursive: true });
await cp(resolve(apiDir, 'migrate.php'), resolve(out, 'migrate.php'));
await cp(resolve(apiDir, 'admin.php'), resolve(out, 'admin.php'));
await cp(resolve(apiDir, 'config.example.php'), resolve(out, 'config.example.php'));
await writeFile(resolve(out, 'src/.htaccess'), DENY);
await writeFile(resolve(out, 'migrations/.htaccess'), DENY);
let htaccess = (await readFile(resolve(apiDir, 'hostinger/root.htaccess'), 'utf8')).replaceAll('__LUX_BASE__', base);
// En una subcarpeta se heredan las cabeceras del sitio principal: se quitan para poner las de Lux.
if (base) htaccess = htaccess.replace('<IfModule mod_headers.c>\n', '<IfModule mod_headers.c>\n  Header unset Content-Security-Policy\n  Header always unset Content-Security-Policy\n  Header unset X-Frame-Options\n  Header unset Strict-Transport-Security\n');
if (htaccess.includes('__LUX_BASE__')) throw new Error('Quedó un marcador __LUX_BASE__ sin sustituir');
await writeFile(resolve(outRoot, '.htaccess'), htaccess);

console.log(`API preparada en ${out}`);
console.log('Recuerda copiar apps/web/out/ a dist-hostinger/ para la web estática, y crear lux-config/config.local.php fuera de public_html.');
