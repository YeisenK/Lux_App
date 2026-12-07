// Prepara la API para Hostinger en dist-hostinger/api/ (en la raíz del repositorio).
//
// Resultado:
//   dist-hostinger/.htaccess        HTTPS, cabeceras y caché de la web estática (de hostinger/root.htaccess)
//   dist-hostinger/api/             index.php, install.php, .htaccess (de public/)
//   dist-hostinger/api/src/         código PHP (con .htaccess «Require all denied»)
//   dist-hostinger/api/migrations/  SQL (con .htaccess «Require all denied»)
//   dist-hostinger/api/migrate.php  migración por SSH (bloqueado desde la web por api/.htaccess)
//
// La web estática (apps/web/out) se copia aparte a dist-hostinger/ (ver docs/DESPLIEGUE_HOSTINGER.md).
import { cp, mkdir, rm, writeFile } from 'node:fs/promises';
import { resolve } from 'node:path';

const apiDir = resolve(import.meta.dirname, '..');
const outRoot = resolve(apiDir, '../../dist-hostinger');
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
await cp(resolve(apiDir, 'config.example.php'), resolve(out, 'config.example.php'));
await writeFile(resolve(out, 'src/.htaccess'), DENY);
await writeFile(resolve(out, 'migrations/.htaccess'), DENY);
await cp(resolve(apiDir, 'hostinger/root.htaccess'), resolve(outRoot, '.htaccess'));

console.log(`API preparada en ${out}`);
console.log('Recuerda copiar apps/web/out/ a dist-hostinger/ para la web estática, y crear lux-config/config.local.php fuera de public_html.');
