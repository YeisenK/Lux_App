'use client';
import Link from 'next/link';
import { usePathname } from 'next/navigation';
import { useEffect, useLayoutEffect, useMemo, useRef, useState, type ComponentType, type ReactNode } from 'react';
import { useHideOnScroll } from '@/hooks/useHideOnScroll';
import { useSettings } from '@/hooks/useSettings';
import { EdgeSwipeBack } from './motion/EdgeSwipeBack';
import { useRouteTransition } from '@/lib/motion/useRouteTransition';
import { LuxLogo } from './brand/LuxLogo';
import { EducatorWelcome } from './educators/EducatorWelcome';
import { useAccount } from '@/lib/account/session';
import { roleOf } from '@/lib/account/roles';
import { LitColor } from './LitColor';
import { useAccountsMode } from '@/lib/account/useAccountsMode';
import { resolveShortcuts } from '@/lib/shortcuts';
import { CompassIcon, HomeIcon, SettingsIcon, UserIcon } from './Icons';
import { ShortcutIcon } from './shortcuts/ShortcutIcon';
import { ShortcutsEditor } from './shortcuts/ShortcutsEditor';
import { BookOpenIcon, HandsIcon, MoreIcon } from './icons/Sacred';

type Dest = 'inicio' | 'orar' | 'biblia' | 'descubrir' | 'mas';
type Icon = ComponentType<{ size?: number }>;

/** Los cinco destinos principales (barra inferior y lateral). */
const MAIN: { id: Dest; href: string; label: string; Icon: Icon }[] = [
  { id: 'inicio', href: '/', label: 'Inicio', Icon: () => <HomeIcon /> },
  { id: 'orar', href: '/orar/', label: 'Orar', Icon: () => <HandsIcon size={22} /> },
  { id: 'biblia', href: '/leer/', label: 'Biblia', Icon: () => <BookOpenIcon size={22} /> },
  { id: 'descubrir', href: '/descubrir/', label: 'Descubrir', Icon: () => <CompassIcon /> },
  { id: 'mas', href: '/mas/', label: 'Mi espacio', Icon: () => <MoreIcon size={22} /> },
];

/** Barra simplificada del modo sencillo: pocas pestañas con etiqueta siempre visible. */
const SIMPLE_MAIN: { id: Dest; href: string; label: string; Icon: Icon }[] = [
  { id: 'inicio', href: '/', label: 'Inicio', Icon: () => <HomeIcon /> },
  { id: 'orar', href: '/oraciones/', label: 'Oraciones', Icon: () => <HandsIcon size={26} /> },
  { id: 'biblia', href: '/leer/', label: 'Biblia', Icon: () => <BookOpenIcon size={26} /> },
  { id: 'mas', href: '/ajustes/', label: 'Ajustes', Icon: () => <SettingsIcon /> },
];

/**
 * Pantallas que llegan en otras olas del plan Lux (docs/PLAN_LUX.md). Se activan (true) cuando la ruta existe;
 * mientras tanto no se enlazan. Ola 1: /calendario (L2). Ola 3: /formacion, /galeria.
 */
export const ROUTE_READY: Record<string, boolean> = { '/calendario/': true, '/formacion/': true, '/galeria/': true, '/historia/': true, '/padres/': true, '/santuarios/': true, '/descubrir/': true, '/guardados/': true };

/** Siempre al pie de la barra lateral de escritorio; lo demás son los atajos que elige la persona (lib/shortcuts.ts). */
const FOOTER: { href: string; label: string; Icon: Icon }[] = [
  { href: '/cuenta/', label: 'Cuenta', Icon: () => <UserIcon /> },
  { href: '/ajustes/', label: 'Ajustes', Icon: () => <SettingsIcon /> },
];

const GROUPS: Record<Dest, string[]> = {
  inicio: ['/hoy', '/calendario', '/santo', '/santos'],
  orar: ['/orar', '/misa', '/oracion', '/oraciones', '/novena', '/novenas', '/rutina', '/rutinas', '/rosario', '/en-memoria'],
  biblia: ['/leer', '/comparar'],
  descubrir: ['/descubrir', '/buscar', '/formacion', '/catecismo', '/documentos', '/documento-iglesia', '/diccionario', '/latin', '/itinerario', '/galeria', '/historia', '/padres', '/santuarios'],
  mas: ['/mas', '/fondos', '/guardados', '/favoritos', '/marcadores', '/diario', '/cuenta', '/educadores', '/admin', '/ajustes', '/descargas', '/fuentes', '/biblioteca', '/documento', '/libro', '/importar'],
};

const sideLink = (on: boolean) => `flex min-h-[40px] items-center gap-3 rounded-lg px-3 text-[13.5px] transition-colors hover:bg-sunken ${on ? 'font-semibold text-fg' : 'text-muted'}`;
const norm = (p: string) => p.replace(/\/$/, '') || '/';
const within = (path: string, base: string) => path === base || path.startsWith(base + '/');

/** Destino principal que se ilumina para una ruta. */
export function destinationOf(pathname: string): Dest | null {
  const p = norm(pathname);
  if (p === '/') return 'inicio';
  for (const id of Object.keys(GROUPS) as Dest[]) if (GROUPS[id].some((b) => within(p, b))) return id;
  return null;
}

/** Rutas ya mostradas en esta sesión: la cascada de entrada (`.stagger`) solo corre la primera vez. */
const visited = new Set<string>();

/** Marca de la app: solo el nombre, en sans. */
function Brand() {
  const { status, user } = useAccount();
  const educator = status === 'authed' && roleOf(user) === 'educator';
  return (
    <Link href="/" aria-label={educator ? 'Lux, inicio (cuenta de educador)' : 'Lux, inicio'}>
      <LuxLogo size={26} {...(educator ? { badge: 'Educador', badgeClassName: 'hidden lg:inline-block' } : {})} />
    </Link>
  );
}

export function AppShell({ children }: { children: ReactNode }) {
  const path = usePathname() ?? '/';
  const simple = useSettings().settings.simpleMode;
  const items = simple ? SIMPLE_MAIN : MAIN;
  const dest = destinationOf(path);
  const hide = useHideOnScroll();
  // En la lectura larga la barra inferior se retira al bajar y vuelve al subir.
  const reading = within(norm(path), '/leer') || within(norm(path), '/documento') || within(norm(path), '/libro');
  const barHidden = reading && hide && !simple;
  const dark = dest === 'orar' && !within(norm(path), '/rosario');
  const accounts = useAccountsMode() !== 'off';
  const footer = FOOTER.filter((i) => accounts || i.href !== '/cuenta/');
  const shortcuts = resolveShortcuts(useSettings().settings.shortcuts);
  const [editShortcuts, setEditShortcuts] = useState(false);
  const mainRef = useRef<HTMLElement>(null);
  // Ancho real del área principal (sin la barra lateral ni la barra de desplazamiento): las cabeceras a sangre lo usan (.bleed-x).
  const areaRef = useRef<HTMLDivElement>(null);
  useLayoutEffect(() => {
    const el = areaRef.current;
    if (!el) return;
    const set = () => el.style.setProperty('--area-w', `${el.clientWidth}px`);
    set();
    if (typeof ResizeObserver === 'undefined') return;
    const ro = new ResizeObserver(set);
    ro.observe(el);
    return () => ro.disconnect();
  }, []);
  // Primera visita a esta ruta (para `.stagger`).
  const first = useMemo(() => !visited.has(path), [path]);
  useLayoutEffect(() => { visited.add(path); }, [path]);
  // Transición de `<main>` con dirección, foco al h1 y scroll de listas (lib/motion/useRouteTransition.ts).
  useRouteTransition(mainRef, path, dest);
  // Respuesta inmediata al tocar una pestaña: el indicador se mueve ya, sin esperar a que cargue la ruta nueva.
  const [tapped, setTapped] = useState<Dest | null>(null);
  useEffect(() => { setTapped(null); }, [path]);
  useEffect(() => {
    if (!tapped) return;
    const t = setTimeout(() => setTapped(null), 2500);
    return () => clearTimeout(t);
  }, [tapped]);
  const shown = tapped ?? dest;
  const activeIdx = items.findIndex((i) => i.id === shown);
  const secondaryActive = (href: string) => norm(path) === norm(href);

  return (
    <div className="min-h-dvh md:flex">
      <LitColor />
      <EducatorWelcome />
      <ShortcutsEditor open={editShortcuts} onClose={() => setEditShortcuts(false)} />
      {/* Franja de fondo bajo la barra de estado (Android edge-to-edge): en lectura el texto no se dibuja bajo ella. */}
      {reading && <div aria-hidden="true" data-testid="status-strip" className="pointer-events-none fixed inset-x-0 top-0 z-40 bg-bg md:hidden" style={{ height: 'var(--sat)' }} />}
      <aside className="sticky top-0 hidden h-dvh w-[4.75rem] shrink-0 flex-col border-r border-line bg-bg px-2 py-6 md:flex lg:w-64 lg:px-4">
        <div className="mb-8 flex justify-center lg:justify-start lg:px-2">
          <Brand />
        </div>
        <nav aria-label="Principal" className="flex flex-col gap-1">
          {items.map((i) => {
            const on = dest === i.id;
            return (
              <Link
                key={i.id}
                href={i.href}
                aria-current={on ? 'page' : undefined}
                className={`tap flex min-h-[44px] flex-col items-center justify-center gap-0.5 rounded-md px-1 text-[10.5px] leading-tight transition-colors hover:bg-sunken lg:flex-row lg:justify-start lg:gap-3 lg:px-3 lg:text-[15px] ${on ? 'font-semibold text-lit-text' : 'font-medium text-muted'}`}
              >
                <i.Icon />
                <span>{i.label}</span>
              </Link>
            );
          })}
        </nav>
        {!simple && (
          <div className="mt-8 hidden min-h-0 flex-1 flex-col lg:flex">
            <div className="mb-1 flex items-center justify-between pl-3">
              <p className="eyebrow" id="sidebar-shortcuts">Atajos</p>
              <button type="button" onClick={() => setEditShortcuts(true)} className="tap min-h-[36px] rounded-md px-3 text-[12.5px] font-medium text-muted hover:bg-sunken hover:text-fg" aria-label="Editar los atajos">Editar</button>
            </div>
            <nav aria-labelledby="sidebar-shortcuts" className="flex min-h-0 flex-col gap-0.5 overflow-y-auto" data-testid="sidebar-shortcuts">
              {shortcuts.map((i) => (
                <Link key={i.id} href={i.href} aria-current={secondaryActive(i.href) ? 'page' : undefined} className={sideLink(secondaryActive(i.href))}>
                  <ShortcutIcon id={i.id} />
                  <span className="min-w-0 truncate">{i.label}</span>
                </Link>
              ))}
              {!shortcuts.length && <p className="px-3 text-[13px] text-muted">Elige aquí lo que más usas.</p>}
            </nav>
          </div>
        )}
        <nav aria-label="Ajustes y cuenta" className="mt-auto hidden flex-col gap-0.5 border-t border-line pt-3 lg:flex">
          {footer.map((i) => (
            <Link key={i.href} href={i.href} aria-current={secondaryActive(i.href) ? 'page' : undefined} className={sideLink(secondaryActive(i.href))}>
              <i.Icon />
              <span>{i.label}</span>
            </Link>
          ))}
        </nav>
      </aside>

      <div ref={areaRef} className="min-w-0 flex-1">
        <main ref={mainRef} data-first-visit={first ? '' : undefined} className="mx-auto w-full max-w-6xl px-5 pb-[calc(7rem+var(--sab))] pt-[max(1.25rem,var(--sat))] md:px-10 md:pb-16 md:pt-10">{children}</main>
      </div>

      <EdgeSwipeBack mainRef={mainRef} path={path} />

      <nav
        aria-label="Principal"
        data-bottom-bar
        className={`${dark ? 'theme-prayer ' : ''}pb-safe fixed inset-x-0 bottom-0 z-40 border-t border-line bg-bg/95 transition-transform duration-200 md:hidden ${barHidden ? 'translate-y-full' : ''}`}
      >
        <ul className={`relative mx-auto grid max-w-xl ${simple ? 'grid-cols-4' : 'grid-cols-5'} px-1 pt-1`}>
          {/* Indicador que se desliza hasta la pestaña activa (solo transform). */}
          {activeIdx >= 0 && (
            <li aria-hidden="true" className="tab-indicator pointer-events-none absolute left-1 top-0 flex justify-center" style={{ width: `calc((100% - 0.5rem) / ${items.length})`, transform: `translateX(${activeIdx * 100}%)` }}>
              <span className="h-[3px] w-8 rounded-b-full bg-lit-text" />
            </li>
          )}
          {items.map((i) => {
            const on = shown === i.id;
            return (
              <li key={i.id}>
                <Link
                  href={i.href}
                  onClick={(e) => { if (!(e.metaKey || e.ctrlKey || e.shiftKey || e.altKey) && i.id !== dest) setTapped(i.id); }}
                  aria-current={on ? 'page' : undefined}
                  className={`tap flex ${simple ? 'min-h-[68px]' : 'min-h-[56px]'} flex-col items-center justify-center gap-0.5 ${simple ? 'text-[1rem]' : 'text-[11px]'} ${on ? `font-semibold text-lit-text${simple ? ' underline decoration-2 underline-offset-4' : ''}` : simple ? 'font-medium text-fg' : 'text-muted'} transition-colors duration-base`}
                >
                  <span className={`grid h-7 w-12 place-items-center ${on ? 'tab-icon-on' : ''}`}>
                    <i.Icon />
                  </span>
                  <span>{i.label}</span>
                </Link>
              </li>
            );
          })}
        </ul>
      </nav>
    </div>
  );
}
