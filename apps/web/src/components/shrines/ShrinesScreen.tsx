'use client';

import { useEffect, useMemo, useRef, useState } from 'react';
import dynamic from 'next/dynamic';
import Link from 'next/link';
import { useSearchParams } from 'next/navigation';
import type { DedicationGroup, Shrine, ShrineType, ShrinesPack } from '@bc/shared';
import {
  countryName,
  DEDICATION_GROUP_LABEL,
  directionsUrl,
  filterShrines,
  formatDistanceKm,
  formatFeastDate,
  formatShrineLocation,
  haversineKm,
  isShrineFavorite,
  listShrineFavoriteIds,
  loadShrinesEnsured,
  REGION_SCOPE_LABEL,
  regionScopeOf,
  SHRINE_TYPE_LABEL,
  toggleShrineFavorite,
  type RegionScope,
  type UserCoords,
} from '@/lib/shrines/catalog';
import { isNative } from '@/lib/native/platform';
import { ChevronRight, HeartIcon } from '../Icons';
import { Banner, EmptyState, Loading, Rail, ScreenHeader, Section, Segmented, Skeleton } from '../ui';

const ShrineMap = dynamic(() => import('./ShrineMap').then((m) => m.ShrineMap), {
  ssr: false,
  loading: () => <div role="status" className="aspect-[4/3] w-full"><span className="sr-only">Cargando mapa…</span><Skeleton className="h-full w-full rounded-md" /></div>,
});

const REGION_SCOPES: RegionScope[] = ['all', 'mx', 'latam', 'es', 'world'];
const SHRINE_TYPES: ShrineType[] = [
  'basilica-mayor',
  'basilica-menor',
  'catedral',
  'santuario',
  'lugar-peregrinacion',
  'templo',
];
const DEDICATION_GROUPS: DedicationGroup[] = ['mariana', 'cristologica', 'santo', 'otra'];

function useOnlineStatus(): boolean {
  const [online, setOnline] = useState<boolean>(() =>
    typeof navigator !== 'undefined' ? navigator.onLine : true,
  );
  useEffect(() => {
    setOnline(typeof navigator !== 'undefined' ? navigator.onLine : true);
    const on = () => setOnline(true);
    const off = () => setOnline(false);
    window.addEventListener('online', on);
    window.addEventListener('offline', off);
    return () => {
      window.removeEventListener('online', on);
      window.removeEventListener('offline', off);
    };
  }, []);
  return online;
}

function safeInternalPath(raw: string | null): string | null {
  if (!raw) return null;
  return raw.startsWith('/') && !raw.startsWith('//') ? raw : null;
}

function safeExternalUrl(raw?: string): string | null {
  if (!raw) return null;
  return /^https?:\/\//i.test(raw) ? raw : null;
}

function ArchitecturalPlaceholderIcon() {
  return (
    <svg
      viewBox="0 0 64 64"
      width="48"
      height="48"
      fill="none"
      stroke="currentColor"
      strokeWidth="2"
      strokeLinecap="round"
      strokeLinejoin="round"
      aria-hidden="true"
    >
      <path d="M32 6v10M27 11h10" />
      <path d="M20 26c0-6.6 5.4-12 12-12s12 5.4 12 12" />
      <path d="M12 26h40v4H12z" />
      <path d="M16 30v22M26 30v22M38 30v22M48 30v22" />
      <path d="M28 52V40a4 4 0 0 1 8 0v12" />
      <path d="M8 52h48v4H8z" />
    </svg>
  );
}

function ShrineDetailView({
  shrine,
  back,
  online,
  userCoords,
}: {
  shrine: Shrine;
  back: string;
  online: boolean;
  userCoords: UserCoords | null;
}) {
  const [native, setNative] = useState(false);
  const [favorite, setFavorite] = useState(false);
  const [imgFailed, setImgFailed] = useState(false);

  useEffect(() => {
    let active = true;
    setImgFailed(false);
    void isNative().then((v) => {
      if (active) setNative(v);
    });
    void isShrineFavorite(shrine.id).then((v) => {
      if (active) setFavorite(v);
    });
    return () => {
      active = false;
    };
  }, [shrine.id]);

  const handleToggleFavorite = async () => {
    const next = await toggleShrineFavorite(shrine.id, shrine.name);
    setFavorite(next);
  };

  const typesLabel = shrine.types.map((t) => SHRINE_TYPE_LABEL[t]).join(' · ');
  const locationLabel = formatShrineLocation(shrine);
  const distanceLabel = userCoords
    ? formatDistanceKm(haversineKm(userCoords.lat, userCoords.lon, shrine.lat, shrine.lon))
    : null;
  const websiteUrl = safeExternalUrl(shrine.website);
  const wikipediaUrl = safeExternalUrl(shrine.wikipedia);
  const wikidataUrl = `https://www.wikidata.org/wiki/${encodeURIComponent(shrine.wikidata)}`;
  const canLoadImage = Boolean(shrine.image && online && !imgFailed);
  const imageLicenseUrl = safeExternalUrl(shrine.image?.licenseUrl);
  const imagePageUrl = safeExternalUrl(shrine.image?.page);

  return (
    <article data-testid="shrine-detail">
      <ScreenHeader back={back} eyebrow={typesLabel} title={shrine.name} subtitle={locationLabel} />

      <figure className="mb-6">
        {canLoadImage && shrine.image ? (
          <div className="overflow-hidden rounded-lg border border-line bg-sunken">
            <img
              src={shrine.image.thumb}
              alt={shrine.name}
              loading="lazy"
              decoding="async"
              onError={() => setImgFailed(true)}
              className="h-56 w-full object-cover sm:h-64"
            />
          </div>
        ) : (
          <div
            className="flex h-44 flex-col items-center justify-center gap-2 rounded-lg border border-line bg-sunken px-4 text-center text-muted"
            data-testid="shrine-image-placeholder"
          >
            <ArchitecturalPlaceholderIcon />
            <p className="text-[13px]">
              {!shrine.image
                ? 'Sin fotografía registrada'
                : !online
                  ? 'Fotografía disponible al tener conexión'
                  : 'No se pudo cargar la fotografía en este momento'}
            </p>
          </div>
        )}
        {shrine.image && (
          <figcaption className="mt-2 text-[12.5px] leading-snug text-muted">
            Foto: {shrine.image.artist} · Licencia:{' '}
            {imageLicenseUrl ? (
              <a
                href={imageLicenseUrl}
                target="_blank"
                rel="noopener noreferrer"
                className="text-accent underline hover:opacity-80"
              >
                {shrine.image.license}
              </a>
            ) : (
              shrine.image.license
            )}
            {imagePageUrl && (
              <>
                {' '}
                ·{' '}
                <a
                  href={imagePageUrl}
                  target="_blank"
                  rel="noopener noreferrer"
                  className="text-accent underline hover:opacity-80"
                >
                  Wikimedia Commons
                </a>
              </>
            )}
          </figcaption>
        )}
      </figure>

      <div className="mb-6 flex flex-wrap gap-3">
        <a
          href={directionsUrl(shrine, native)}
          target={native ? undefined : '_blank'}
          rel={native ? undefined : 'noopener noreferrer'}
          className="btn btn-primary"
        >
          Cómo llegar
        </a>
        <button
          type="button"
          onClick={() => void handleToggleFavorite()}
          aria-pressed={favorite}
          className={`btn ${favorite ? 'border-accent/60 bg-accent/15 text-fg' : ''}`}
        >
          <HeartIcon />
          <span>{favorite ? 'En favoritos' : 'Añadir a favoritos'}</span>
        </button>
      </div>

      <section className="card-soft mb-6">
        <p className="text-[16px] leading-relaxed">{shrine.description}</p>
        <p className="mt-2 text-[12.5px] text-muted">Reseña propia de Lux · CC BY-SA 4.0</p>
      </section>

      <Section title="Datos del santuario">
        <dl className="card-soft grid gap-x-4 gap-y-2.5 text-[15px] sm:grid-cols-[10rem_1fr]">
          <dt className="text-muted">Tipo</dt>
          <dd>{typesLabel}</dd>

          {(shrine.dedication || shrine.dedicationGroup) && (
            <>
              <dt className="text-muted">Advocación</dt>
              <dd>
                {shrine.dedication ?? ''}
                {shrine.dedicationGroup
                  ? `${shrine.dedication ? ' · ' : ''}${DEDICATION_GROUP_LABEL[shrine.dedicationGroup]}`
                  : ''}
              </dd>
            </>
          )}

          <dt className="text-muted">Ubicación</dt>
          <dd>{locationLabel}</dd>

          {shrine.feast && (
            <>
              <dt className="text-muted">Fiesta principal</dt>
              <dd>
                {shrine.feast.label}
                {shrine.feast.date ? ` (${formatFeastDate(shrine.feast.date)})` : ''}
              </dd>
            </>
          )}

          <dt className="text-muted">Coordenadas</dt>
          <dd className="tabular-nums">
            {shrine.lat.toFixed(5)}, {shrine.lon.toFixed(5)}
            {distanceLabel ? ` · a ${distanceLabel}` : ''}
          </dd>
        </dl>
      </Section>

      <Section title="Ubicación en el mapa">
        {online ? (
          <ShrineMap shrines={[shrine]} mode="single" />
        ) : (
          <Banner tone="info">
            Sin conexión: el mapa interactivo requiere internet para cargar los mosaicos. Las coordenadas y toda la información siguen disponibles sin red.
          </Banner>
        )}
      </Section>

      <Section title="Enlaces verificados">
        <div className="flex flex-wrap gap-2">
          {websiteUrl && (
            <a
              href={websiteUrl}
              target="_blank"
              rel="noopener noreferrer"
              className="btn"
            >
              Sitio oficial
            </a>
          )}
          {wikipediaUrl && (
            <a
              href={wikipediaUrl}
              target="_blank"
              rel="noopener noreferrer"
              className="btn"
            >
              Wikipedia
            </a>
          )}
          <a
            href={wikidataUrl}
            target="_blank"
            rel="noopener noreferrer"
            className="btn"
          >
            Wikidata (CC0)
          </a>
        </div>
      </Section>

      <p className="mt-4 rounded-xl border border-line bg-sunken px-4 py-3 text-[13px] leading-relaxed text-muted">
        Por respeto a la exactitud, Lux no incluye horarios de misa ni teléfonos: consúltalos en el sitio oficial o en la diócesis correspondiente.
      </p>
    </article>
  );
}

export function ShrinesScreen({ initialPack }: { initialPack?: ShrinesPack }) {
  const sp = useSearchParams();
  const id = sp.get('id');
  const from = safeInternalPath(sp.get('from'));
  const online = useOnlineStatus();
  const mountedRef = useRef(true);

  const [pack, setPack] = useState<ShrinesPack | null | undefined>(() =>
    initialPack !== undefined ? initialPack : undefined,
  );
  const [query, setQuery] = useState('');
  const [regionScope, setRegionScope] = useState<RegionScope>('all');
  const [country, setCountry] = useState<string>('all');
  const [type, setType] = useState<ShrineType | 'all'>('all');
  const [dedicationGroup, setDedicationGroup] = useState<DedicationGroup | 'all'>('all');
  const [view, setView] = useState<'list' | 'map'>('list');
  const [userCoords, setUserCoords] = useState<UserCoords | null>(null);
  const [locating, setLocating] = useState(false);
  const [geoError, setGeoError] = useState<string | null>(null);
  const [favoriteIds, setFavoriteIds] = useState<Set<string>>(() => new Set());

  useEffect(() => {
    mountedRef.current = true;
    return () => {
      mountedRef.current = false;
    };
  }, []);

  useEffect(() => {
    if (initialPack !== undefined) return;
    let active = true;
    void loadShrinesEnsured()
      .then((loaded) => {
        if (active) setPack(loaded);
      })
      .catch(() => {
        if (active) setPack(null);
      });
    return () => {
      active = false;
    };
  }, [initialPack]);

  useEffect(() => {
    let active = true;
    void listShrineFavoriteIds()
      .then((ids) => {
        if (active) setFavoriteIds(ids);
      })
      .catch(() => undefined);
    return () => {
      active = false;
    };
  }, [id]);

  const availableCountries = useMemo(() => {
    if (!pack) return [];
    const codes = new Set<string>();
    for (const s of pack.shrines) {
      const c = s.country.trim().toLowerCase();
      if (regionScope === 'all' || regionScopeOf(c) === regionScope) {
        codes.add(c);
      }
    }
    return [...codes].sort((a, b) => countryName(a).localeCompare(countryName(b), 'es'));
  }, [pack, regionScope]);

  const filtered = useMemo(() => {
    if (!pack) return [];
    return filterShrines(pack.shrines, {
      query,
      regionScope,
      country,
      type,
      dedicationGroup,
      userCoords,
    });
  }, [pack, query, regionScope, country, type, dedicationGroup, userCoords]);

  const handleScopeChange = (nextScope: RegionScope) => {
    setRegionScope(nextScope);
    if (nextScope !== 'all' && country !== 'all' && regionScopeOf(country) !== nextScope) {
      setCountry('all');
    }
  };

  const handleNearMe = () => {
    if (userCoords) {
      setUserCoords(null);
      setGeoError(null);
      return;
    }
    if (typeof navigator === 'undefined' || !navigator.geolocation?.getCurrentPosition) {
      setGeoError('Tu dispositivo o navegador no permite consultar la ubicación.');
      return;
    }
    setLocating(true);
    setGeoError(null);
    navigator.geolocation.getCurrentPosition(
      (pos) => {
        if (!mountedRef.current) return;
        setUserCoords({ lat: pos.coords.latitude, lon: pos.coords.longitude });
        setLocating(false);
      },
      (err) => {
        if (!mountedRef.current) return;
        const msg =
          err.code === 1
            ? 'No diste permiso para usar tu ubicación. Puedes activarlo en los ajustes del navegador o del teléfono, o buscar por país y nombre.'
            : err.code === 2
              ? 'No pudimos determinar tu ubicación en este momento. Inténtalo de nuevo más tarde.'
              : err.code === 3
                ? 'Se agotó el tiempo al buscar tu ubicación. Inténtalo de nuevo.'
                : 'No se pudo obtener tu ubicación.';
        setGeoError(msg);
        setLocating(false);
      },
      { enableHighAccuracy: false, timeout: 10000, maximumAge: 60000 },
    );
  };

  const resetFilters = () => {
    setQuery('');
    setRegionScope('all');
    setCountry('all');
    setType('all');
    setDedicationGroup('all');
  };

  if (pack === undefined) return <Loading header search rows={5} />;
  if (!pack) {
    return (
      <>
        <ScreenHeader title="Santuarios" />
        <Banner tone="warn">No se pudo cargar el catálogo de santuarios.</Banner>
      </>
    );
  }

  if (id) {
    const shrine = pack.shrines.find((s) => s.id === id);
    const back = from ?? '/santuarios/';
    if (!shrine) {
      return (
        <>
          <ScreenHeader back={back} title="Santuario no encontrado" />
          <Banner tone="warn">No se encontró ese santuario en el catálogo instalado.</Banner>
          <div className="mt-4">
            <Link href="/santuarios/" className="btn">
              Ver todos los santuarios
            </Link>
          </div>
        </>
      );
    }
    return <ShrineDetailView shrine={shrine} back={back} online={online} userCoords={userCoords} />;
  }

  const showMap = view === 'map' && online;

  return (
    <div data-testid="shrines-list-screen">
      <ScreenHeader
        title="Santuarios"
        subtitle={`${pack.shrines.length} basílicas, catedrales y santuarios de México, América Latina, España y el mundo.`}
      />

      <div className="mb-4 space-y-3">
        <input
          type="search"
          className="input"
          value={query}
          onChange={(e) => setQuery(e.target.value)}
          placeholder="Buscar por nombre, advocación, ciudad o país…"
          aria-label="Buscar santuarios"
        />

        <Rail>
          {REGION_SCOPES.map((scope) => {
            const active = regionScope === scope;
            return (
              <button
                key={scope}
                type="button"
                aria-pressed={active}
                onClick={() => handleScopeChange(scope)}
                className={`tap min-h-[44px] shrink-0 rounded-lg px-4 text-[14px] font-medium transition-colors ${
                  active
                    ? 'bg-ink text-ink-fg'
                    : 'border border-line bg-transparent text-fg hover:bg-sunken'
                }`}
              >
                {REGION_SCOPE_LABEL[scope]}
              </button>
            );
          })}
        </Rail>

        <div className="grid grid-cols-1 gap-2 sm:grid-cols-3">
          <select
            aria-label="Filtrar por país"
            className="input"
            value={country}
            onChange={(e) => setCountry(e.target.value)}
          >
            <option value="all">Todos los países</option>
            {availableCountries.map((code) => (
              <option key={code} value={code}>
                {countryName(code)}
              </option>
            ))}
          </select>

          <select
            aria-label="Filtrar por tipo de templo"
            className="input"
            value={type}
            onChange={(e) => setType(e.target.value as ShrineType | 'all')}
          >
            <option value="all">Todos los tipos</option>
            {SHRINE_TYPES.map((t) => (
              <option key={t} value={t}>
                {SHRINE_TYPE_LABEL[t]}
              </option>
            ))}
          </select>

          <select
            aria-label="Filtrar por advocación"
            className="input"
            value={dedicationGroup}
            onChange={(e) => setDedicationGroup(e.target.value as DedicationGroup | 'all')}
          >
            <option value="all">Todas las advocaciones</option>
            {DEDICATION_GROUPS.map((g) => (
              <option key={g} value={g}>
                {DEDICATION_GROUP_LABEL[g]}
              </option>
            ))}
          </select>
        </div>

        <div className="flex flex-wrap items-center gap-3">
          <button
            type="button"
            onClick={handleNearMe}
            disabled={locating}
            aria-pressed={Boolean(userCoords)}
            className={`btn ${userCoords ? 'border-accent/60 bg-accent/15 text-fg' : ''}`}
          >
            {locating ? 'Buscando ubicación…' : userCoords ? 'Cerca de mí · Activo' : 'Cerca de mí'}
          </button>

          <div className="min-w-[180px] flex-1 sm:max-w-[240px]">
            <Segmented
              label="Modo de visualización"
              value={view}
              onChange={setView}
              options={[
                { value: 'list', label: 'Lista' },
                { value: 'map', label: 'Mapa' },
              ]}
            />
          </div>
        </div>

        {geoError && <Banner tone="warn">{geoError}</Banner>}

        {!online && (
          <Banner tone={view === 'map' ? 'warn' : 'info'}>
            Sin conexión: el mapa interactivo requiere internet para cargar los mosaicos. Toda la lista y las fichas están disponibles sin red.
          </Banner>
        )}
      </div>

      <p className="mb-3 text-[13px] text-muted" aria-live="polite">
        {filtered.length === pack.shrines.length
          ? `${filtered.length} santuarios`
          : `${filtered.length} de ${pack.shrines.length} santuarios`}
        {userCoords ? ' · ordenados por cercanía' : ''}
      </p>

      {showMap ? (
        <ShrineMap
          shrines={filtered}
          mode="list"
          userCoords={userCoords}
          detailFrom={from}
        />
      ) : filtered.length === 0 ? (
        <EmptyState
          title="No encontramos santuarios con esos filtros"
          action={
            <button type="button" onClick={resetFilters} className="btn">
              Limpiar filtros
            </button>
          }
        >
          Prueba con otra búsqueda, cambia el país o quita alguno de los filtros activos.
        </EmptyState>
      ) : (
        <ul className="space-y-2" data-testid="shrines-list">
          {filtered.map((s) => {
            const location = formatShrineLocation(s);
            const types = s.types.map((t) => SHRINE_TYPE_LABEL[t]).join(' · ');
            const dist = userCoords
              ? formatDistanceKm(haversineKm(userCoords.lat, userCoords.lon, s.lat, s.lon))
              : null;
            const isFav = favoriteIds.has(s.id);
            const href = from
              ? `/santuarios/?id=${encodeURIComponent(s.id)}&from=${encodeURIComponent(from)}`
              : `/santuarios/?id=${encodeURIComponent(s.id)}`;

            return (
              <li key={s.id}>
                <Link
                  href={href}
                  className="tap card-soft flex min-h-[56px] items-center justify-between gap-3 hover:bg-sunken/60"
                >
                  <div className="min-w-0 flex-1">
                    <div className="flex items-center gap-2">
                      <span className="font-display text-[1.02rem] leading-snug">{s.name}</span>
                      {isFav && (
                        <span className="shrink-0 text-accent" aria-label="En favoritos" title="En favoritos">
                          <HeartIcon />
                        </span>
                      )}
                    </div>
                    <p className="mt-0.5 text-[13.5px] text-muted">
                      {location}
                      {dist ? ` · a ${dist}` : ''}
                    </p>
                    <p className="mt-0.5 text-[12.5px] text-muted">
                      {types}
                      {s.dedication ? ` · ${s.dedication}` : ''}
                    </p>
                  </div>
                  <span className="shrink-0 text-muted/70" aria-hidden="true">
                    <ChevronRight />
                  </span>
                </Link>
              </li>
            );
          })}
        </ul>
      )}
    </div>
  );
}
