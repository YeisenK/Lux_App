'use client';

import { useEffect, useMemo, useRef, useState } from 'react';
import Link from 'next/link';
import L from 'leaflet';
import 'leaflet/dist/leaflet.css';
import type { Shrine } from '@bc/shared';
import {
  formatDistanceKm,
  formatShrineLocation,
  haversineKm,
  SHRINE_TYPE_LABEL,
  type UserCoords,
} from '@/lib/shrines/catalog';
import { CloseIcon } from '../Icons';

export interface ShrineMapProps {
  shrines: Shrine[];
  mode?: 'list' | 'single';
  userCoords?: UserCoords | null;
  detailFrom?: string | null;
}

function createPinIcon(selected: boolean): L.DivIcon {
  const fill = selected ? 'rgb(var(--gold))' : 'rgb(var(--accent-fill))';
  const size = selected ? 38 : 34;
  const height = selected ? 44 : 40;
  return L.divIcon({
    className: 'lux-shrine-pin',
    iconSize: [size, height],
    iconAnchor: [size / 2, height - 4],
    popupAnchor: [0, -(height - 8)],
    html: `<span style="display:flex;align-items:center;justify-content:center;width:${size}px;height:${height}px;">
      <svg viewBox="0 0 28 34" width="${size - 6}" height="${height - 6}" aria-hidden="true" style="filter:drop-shadow(0 2px 4px rgba(0,0,0,0.45));">
        <path d="M14 2C7.925 2 3 6.925 3 13c0 7.75 11 19 11 19s11-11.25 11-19C25 6.925 20.075 2 14 2z" fill="${fill}" stroke="#ffffff" stroke-width="2.2" />
        <circle cx="14" cy="12.5" r="4" fill="#ffffff" />
      </svg>
    </span>`,
  });
}

function createUserLocationIcon(): L.DivIcon {
  return L.divIcon({
    className: 'lux-user-pin',
    iconSize: [32, 32],
    iconAnchor: [16, 16],
    popupAnchor: [0, -14],
    html: `<span style="display:flex;align-items:center;justify-content:center;width:32px;height:32px;">
      <span style="display:grid;place-items:center;width:24px;height:24px;border-radius:9999px;background:rgb(var(--ok) / 0.25);">
        <span style="width:12px;height:12px;border-radius:9999px;background:rgb(var(--ok));border:2.5px solid #ffffff;box-shadow:0 1px 4px rgba(0,0,0,0.4);"></span>
      </span>
    </span>`,
  });
}

function buildPopupElement(title: string, subtitle?: string, extra?: string): HTMLElement {
  const box = document.createElement('div');
  box.style.fontFamily = 'var(--font-sans), system-ui, sans-serif';
  box.style.minWidth = '140px';
  const strong = document.createElement('strong');
  strong.textContent = title;
  strong.style.display = 'block';
  strong.style.fontSize = '13px';
  strong.style.lineHeight = '1.3';
  box.appendChild(strong);
  if (subtitle) {
    const sub = document.createElement('span');
    sub.textContent = subtitle;
    sub.style.display = 'block';
    sub.style.fontSize = '12px';
    sub.style.marginTop = '2px';
    sub.style.opacity = '0.8';
    box.appendChild(sub);
  }
  if (extra) {
    const note = document.createElement('span');
    note.textContent = extra;
    note.style.display = 'block';
    note.style.fontSize = '12px';
    note.style.marginTop = '2px';
    note.style.fontWeight = '600';
    box.appendChild(note);
  }
  return box;
}

function shrineHref(id: string, detailFrom?: string | null): string {
  const q = new URLSearchParams({ id });
  if (detailFrom) q.set('from', detailFrom);
  return `/santuarios/?${q.toString()}`;
}

export function ShrineMap({ shrines, mode = 'list', userCoords = null, detailFrom = null }: ShrineMapProps) {
  const containerRef = useRef<HTMLDivElement | null>(null);
  const mapRef = useRef<L.Map | null>(null);
  const layerRef = useRef<L.LayerGroup | null>(null);
  const prevViewSigRef = useRef<string>('');
  const prevUserKeyRef = useRef<string>('');
  const [selectedId, setSelectedId] = useState<string | null>(null);

  const selectedShrine = useMemo(
    () => (mode === 'list' && selectedId ? shrines.find((s) => s.id === selectedId) ?? null : null),
    [mode, selectedId, shrines],
  );

  // Inicializa el mapa de Leaflet una sola vez y limpia al desmontar.
  useEffect(() => {
    const el = containerRef.current;
    if (!el) return;

    const first = shrines[0];
    const initialCenter: [number, number] =
      mode === 'single' && first
        ? [first.lat, first.lon]
        : userCoords
          ? [userCoords.lat, userCoords.lon]
          : [23.6, -102.5];
    const initialZoom = mode === 'single' ? 15 : 5;

    const map = L.map(el, {
      center: initialCenter,
      zoom: initialZoom,
      scrollWheelZoom: mode === 'list',
    });

    L.tileLayer('https://tile.openstreetmap.org/{z}/{x}/{y}.png', {
      maxZoom: 18,
      updateWhenIdle: true,
      keepBuffer: 2,
      attribution:
        '&copy; <a href="https://www.openstreetmap.org/copyright" target="_blank" rel="noopener noreferrer">OpenStreetMap</a> contributors (ODbL)',
    }).addTo(map);

    const layer = L.layerGroup().addTo(map);
    mapRef.current = map;
    layerRef.current = layer;
    prevViewSigRef.current = '';
    prevUserKeyRef.current = '';

    return () => {
      map.remove();
      mapRef.current = null;
      layerRef.current = null;
    };
    // Solo se crea una instancia por montaje del componente.
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [mode]);

  // Actualiza marcadores y encuadre cuando cambian los santuarios, la selección o userCoords.
  useEffect(() => {
    const map = mapRef.current;
    const layer = layerRef.current;
    if (!map || !layer) return;

    layer.clearLayers();

    if (userCoords) {
      const userMarker = L.marker([userCoords.lat, userCoords.lon], {
        icon: createUserLocationIcon(),
        title: 'Tu ubicación',
        alt: 'Tu ubicación',
        zIndexOffset: 500,
      });
      userMarker.bindPopup(buildPopupElement('Tu ubicación'));
      userMarker.addTo(layer);
    }

    const defaultIcon = createPinIcon(false);
    const activeIcon = createPinIcon(true);

    for (const s of shrines) {
      const isSelected = mode === 'list' && s.id === selectedId;
      const distText = userCoords
        ? `A ${formatDistanceKm(haversineKm(userCoords.lat, userCoords.lon, s.lat, s.lon))}`
        : undefined;
      const marker = L.marker([s.lat, s.lon], {
        icon: isSelected ? activeIcon : defaultIcon,
        title: s.name,
        alt: s.name,
        zIndexOffset: isSelected ? 400 : 0,
      });
      marker.bindPopup(buildPopupElement(s.name, formatShrineLocation(s), distText));
      if (mode === 'list') {
        marker.on('click', () => {
          setSelectedId(s.id);
        });
      }
      marker.addTo(layer);
    }

    const userKey = userCoords ? `${userCoords.lat.toFixed(4)},${userCoords.lon.toFixed(4)}` : '';
    const shrinesSig = shrines.map((s) => s.id).join('|');
    const userActivated = userKey !== '' && userKey !== prevUserKeyRef.current;
    const setChanged = shrinesSig !== prevViewSigRef.current;

    if (mode === 'single') {
      const target = shrines[0];
      if (target && setChanged) {
        map.setView([target.lat, target.lon], 15);
      }
    } else if (userActivated && userCoords) {
      const nearest = shrines
        .map((s) => ({ s, d: haversineKm(userCoords.lat, userCoords.lon, s.lat, s.lon) }))
        .sort((a, b) => a.d - b.d)
        .slice(0, 5)
        .filter((x) => x.d <= 500);

      if (nearest.length > 0) {
        const bounds = L.latLngBounds([
          [userCoords.lat, userCoords.lon],
          ...nearest.map((x): [number, number] => [x.s.lat, x.s.lon]),
        ]);
        map.fitBounds(bounds, { padding: [36, 36], maxZoom: 12 });
      } else {
        map.setView([userCoords.lat, userCoords.lon], 10);
      }
    } else if (setChanged) {
      if (shrines.length === 1) {
        const only = shrines[0]!;
        map.setView([only.lat, only.lon], 13);
      } else if (shrines.length > 1) {
        const bounds = L.latLngBounds(shrines.map((s): [number, number] => [s.lat, s.lon]));
        map.fitBounds(bounds, { padding: [32, 32], maxZoom: 14 });
      } else if (userCoords) {
        map.setView([userCoords.lat, userCoords.lon], 10);
      } else {
        map.setView([23.6, -102.5], 5);
      }
    }

    prevViewSigRef.current = shrinesSig;
    prevUserKeyRef.current = userKey;
  }, [shrines, mode, userCoords, selectedId]);

  const heightCls =
    mode === 'single' ? 'h-[240px]' : 'h-[54vh] min-h-[340px] max-h-[560px]';

  const selectedDistance =
    selectedShrine && userCoords
      ? formatDistanceKm(haversineKm(userCoords.lat, userCoords.lon, selectedShrine.lat, selectedShrine.lon))
      : null;

  return (
    <div className="space-y-2">
      <div
        className={`relative z-0 isolate w-full overflow-hidden rounded-2xl border border-line bg-sunken ${heightCls}`}
        role="region"
        aria-label={mode === 'single' && shrines[0] ? `Mapa de ${shrines[0].name}` : 'Mapa de santuarios'}
      >
        <div ref={containerRef} className="h-full w-full" />
      </div>

      {selectedShrine && (
        <div
          className="card-soft flex items-start justify-between gap-3"
          role="region"
          aria-live="polite"
          aria-label="Santuario seleccionado en el mapa"
        >
          <div className="min-w-0 flex-1">
            <p className="eyebrow">
              {selectedShrine.types.map((t) => SHRINE_TYPE_LABEL[t]).join(' · ')}
            </p>
            <h3 className="mt-0.5 font-display text-[1.05rem] leading-snug">{selectedShrine.name}</h3>
            <p className="mt-0.5 text-[14px] text-muted">
              {formatShrineLocation(selectedShrine)}
              {selectedDistance ? ` · a ${selectedDistance}` : ''}
            </p>
            <div className="mt-3">
              <Link
                href={shrineHref(selectedShrine.id, detailFrom)}
                className="btn btn-primary"
              >
                Ver ficha
              </Link>
            </div>
          </div>
          <button
            type="button"
            onClick={() => setSelectedId(null)}
            className="tap grid h-11 w-11 shrink-0 place-items-center rounded-full text-muted hover:bg-sunken hover:text-fg"
            aria-label="Cerrar tarjeta del santuario"
          >
            <CloseIcon />
          </button>
        </div>
      )}

      <p className="text-[12px] text-muted">
        Mapa: ©{' '}
        <a
          href="https://www.openstreetmap.org/copyright"
          target="_blank"
          rel="noopener noreferrer"
          className="underline hover:text-fg"
        >
          OpenStreetMap contributors (ODbL)
        </a>{' '}
        · Datos: Wikidata (CC0)
      </p>
    </div>
  );
}
