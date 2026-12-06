import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { cleanup, fireEvent, render, screen, waitFor } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import type { ShrinesPack } from '@bc/shared';
import * as platform from '@/lib/native/platform';
import { ShrinesScreen } from './ShrinesScreen';

let mockParams = new URLSearchParams();

vi.mock('next/navigation', () => ({
  useSearchParams: () => mockParams,
  useRouter: () => ({
    back: vi.fn(),
    push: vi.fn(),
    replace: vi.fn(),
    prefetch: vi.fn(),
  }),
}));

const mapRenderSpy = vi.fn();

vi.mock('./ShrineMap', () => ({
  ShrineMap: (props: { shrines: { id: string }[]; mode?: 'list' | 'single' }) => {
    mapRenderSpy(props);
    return (
      <div data-testid="shrine-map" data-mode={props.mode ?? 'list'}>
        Mapa simulado ({props.shrines.length})
      </div>
    );
  },
}));

const TEST_PACK: ShrinesPack = {
  format: 1,
  kind: 'shrines',
  id: 'shrines.es',
  version: '2026.12.02',
  meta: {
    title: 'Mapa de santuarios',
    authority: 'reference',
    language: 'es',
    source: {
      name: 'Lux',
      license: 'Wikidata CC0 / Reseñas CC BY-SA 4.0',
      provenanceUrl: 'https://www.wikidata.org/',
      retrievedAt: '2026-12-02T00:00:00Z',
    },
  },
  shrines: [
    {
      id: 'basilica-de-guadalupe',
      name: 'Basílica de Santa María de Guadalupe',
      types: ['basilica-menor', 'santuario', 'lugar-peregrinacion'],
      dedication: 'Nuestra Señora de Guadalupe',
      dedicationGroup: 'mariana',
      country: 'mx',
      region: 'Ciudad de México',
      city: 'Ciudad de México',
      lat: 19.48444,
      lon: -99.11722,
      description: 'Principal centro de peregrinación católica de América al pie del Tepeyac.',
      feast: { label: 'Nuestra Señora de Guadalupe', date: '12-12' },
      wikidata: 'Q305419',
      wikipedia: 'https://es.wikipedia.org/wiki/Bas%C3%ADlica_de_Santa_Mar%C3%ADa_de_Guadalupe',
      website: 'http://www.virgendeguadalupe.org.mx',
      image: {
        file: 'Guadalupe.jpg',
        page: 'https://commons.wikimedia.org/wiki/File:Guadalupe.jpg',
        thumb: 'https://upload.wikimedia.org/wikipedia/commons/thumb/Guadalupe.jpg',
        artist: 'Arne Müseler',
        license: 'CC BY-SA 3.0 de',
        licenseUrl: 'https://creativecommons.org/licenses/by-sa/3.0/de/deed.en',
      },
      sources: [{ label: 'Wikidata (Q305419, CC0)', url: 'https://www.wikidata.org/wiki/Q305419' }],
    },
    {
      id: 'catedral-metropolitana-cdmx',
      name: 'Catedral Metropolitana de la Ciudad de México',
      types: ['catedral', 'templo'],
      dedication: 'Asunción de María',
      dedicationGroup: 'mariana',
      country: 'mx',
      region: 'Ciudad de México',
      city: 'Ciudad de México',
      lat: 19.43417,
      lon: -99.13306,
      description: 'Sede de la arquidiócesis primada de México en el Zócalo capitalino.',
      feast: { label: 'Asunción de la Santísima Virgen María', date: '08-15' },
      wikidata: 'Q610961',
      wikipedia: 'https://es.wikipedia.org/wiki/Catedral_Metropolitana_de_la_Ciudad_de_M%C3%A9xico',
      website: 'https://catedralmetropolitana.mx',
      sources: [{ label: 'Wikidata (Q610961, CC0)', url: 'https://www.wikidata.org/wiki/Q610961' }],
    },
    {
      id: 'basilica-del-pilar',
      name: 'Basílica del Pilar',
      types: ['basilica-menor', 'catedral'],
      dedication: 'Nuestra Señora del Pilar',
      dedicationGroup: 'mariana',
      country: 'es',
      region: 'Aragón',
      city: 'Zaragoza',
      lat: 41.6568,
      lon: -0.8785,
      description: 'Santuario mariano a orillas del río Ebro en Zaragoza.',
      feast: { label: 'Nuestra Señora del Pilar', date: '10-12' },
      wikidata: 'Q810684',
      sources: [{ label: 'Wikidata (Q810684, CC0)', url: 'https://www.wikidata.org/wiki/Q810684' }],
    },
    {
      id: 'basilica-san-pedro',
      name: 'Basílica de San Pedro',
      types: ['basilica-mayor', 'lugar-peregrinacion'],
      dedication: 'San Pedro Apóstol',
      dedicationGroup: 'santo',
      country: 'va',
      region: 'Ciudad del Vaticano',
      city: 'Ciudad del Vaticano',
      lat: 41.9022,
      lon: 12.4539,
      description: 'Basílica papal edificada sobre la tumba del apóstol san Pedro.',
      feast: { label: 'San Pedro y San Pablo', date: '06-29' },
      wikidata: 'Q12512',
      sources: [{ label: 'Wikidata (Q12512, CC0)', url: 'https://www.wikidata.org/wiki/Q12512' }],
    },
  ],
};

function setOnline(value: boolean) {
  Object.defineProperty(window.navigator, 'onLine', {
    configurable: true,
    get: () => value,
  });
}

function setGeolocation(getCurrentPosition?: Geolocation['getCurrentPosition']) {
  Object.defineProperty(window.navigator, 'geolocation', {
    configurable: true,
    value: getCurrentPosition ? { getCurrentPosition } : undefined,
  });
}

beforeEach(() => {
  mockParams = new URLSearchParams();
  mapRenderSpy.mockClear();
  setOnline(true);
  platform._resetNativeCache();
});

afterEach(() => {
  cleanup();
  vi.restoreAllMocks();
});

describe('ShrinesScreen', () => {
  it('renderiza la lista y filtra por búsqueda sin tildes y filtros', async () => {
    const user = userEvent.setup();
    render(<ShrinesScreen initialPack={TEST_PACK} />);

    expect(screen.getByText('Basílica de Santa María de Guadalupe')).toBeInTheDocument();
    expect(screen.getByText('Basílica del Pilar')).toBeInTheDocument();
    expect(screen.getByText('Basílica de San Pedro')).toBeInTheDocument();

    const search = screen.getByLabelText('Buscar santuarios');
    await user.type(search, 'zaragoza');

    expect(screen.getByText('Basílica del Pilar')).toBeInTheDocument();
    expect(screen.queryByText('Basílica de Santa María de Guadalupe')).not.toBeInTheDocument();

    await user.clear(search);
    await user.selectOptions(screen.getByLabelText('Filtrar por tipo de templo'), 'basilica-mayor');
    expect(screen.getByText('Basílica de San Pedro')).toBeInTheDocument();
    expect(screen.queryByText('Basílica del Pilar')).not.toBeInTheDocument();
  });

  it('NO pide geolocalización al montar y SÍ al pulsar «Cerca de mí»', async () => {
    const user = userEvent.setup();
    const getCurrentPosition = vi.fn((success: PositionCallback) => {
      success({
        coords: { latitude: 19.434, longitude: -99.133 },
      } as GeolocationPosition);
    });
    setGeolocation(getCurrentPosition);

    render(<ShrinesScreen initialPack={TEST_PACK} />);
    expect(getCurrentPosition).not.toHaveBeenCalled();

    const btn = screen.getByRole('button', { name: /cerca de m[ií]/i });
    await user.click(btn);

    expect(getCurrentPosition).toHaveBeenCalledTimes(1);
    expect(screen.getByText(/ordenados por cercan[ií]a/i)).toBeInTheDocument();

    // Un toque desactiva «Cerca de mí»
    await user.click(screen.getByRole('button', { name: /cerca de m[ií]/i }));
    expect(screen.queryByText(/ordenados por cercan[ií]a/i)).not.toBeInTheDocument();
  });

  it('muestra aviso claro si el usuario deniega la geolocalización', async () => {
    const user = userEvent.setup();
    const getCurrentPosition = vi.fn((_ok: PositionCallback, err?: PositionErrorCallback) => {
      err?.({ code: 1, message: 'denied', PERMISSION_DENIED: 1, POSITION_UNAVAILABLE: 2, TIMEOUT: 3 } as GeolocationPositionError);
    });
    setGeolocation(getCurrentPosition);

    render(<ShrinesScreen initialPack={TEST_PACK} />);
    await user.click(screen.getByRole('button', { name: /cerca de m[ií]/i }));

    expect(screen.getByRole('status')).toHaveTextContent(/no diste permiso/i);
  });

  it('sin conexión no monta el mapa y mantiene la lista y aviso disponibles', async () => {
    const user = userEvent.setup();
    setOnline(false);
    render(<ShrinesScreen initialPack={TEST_PACK} />);

    expect(screen.getByText(/el mapa interactivo requiere internet/i)).toBeInTheDocument();
    await user.click(screen.getByRole('button', { name: 'Mapa' }));

    expect(screen.queryByTestId('shrine-map')).not.toBeInTheDocument();
    expect(mapRenderSpy).not.toHaveBeenCalled();
    expect(screen.getByTestId('shrines-list')).toBeInTheDocument();
    expect(screen.getByText('Basílica de Santa María de Guadalupe')).toBeInTheDocument();
  });

  it('renderiza la ficha con «Cómo llegar», atribución de Commons, favoritos y nota sin horarios', async () => {
    const user = userEvent.setup();
    mockParams = new URLSearchParams('id=basilica-de-guadalupe&from=/historia/');

    render(<ShrinesScreen initialPack={TEST_PACK} />);

    expect(screen.getByTestId('shrine-detail')).toBeInTheDocument();
    expect(screen.getByRole('heading', { name: 'Basílica de Santa María de Guadalupe' })).toBeInTheDocument();
    expect(screen.getByRole('link', { name: /volver/i }).getAttribute('href')).toMatch(/^\/historia\/?$/);

    // Imagen en línea + atribución
    const img = screen.getByRole('img', { name: 'Basílica de Santa María de Guadalupe' });
    expect(img).toHaveAttribute('src', 'https://upload.wikimedia.org/wikipedia/commons/thumb/Guadalupe.jpg');
    expect(screen.getByText(/Arne Müseler/)).toBeInTheDocument();
    expect(screen.getByRole('link', { name: 'CC BY-SA 3.0 de' })).toHaveAttribute(
      'href',
      'https://creativecommons.org/licenses/by-sa/3.0/de/deed.en',
    );
    expect(screen.getByRole('link', { name: 'Wikimedia Commons' })).toHaveAttribute(
      'href',
      'https://commons.wikimedia.org/wiki/File:Guadalupe.jpg',
    );

    // Si falla la carga de la imagen muestra respaldo arquitectónico
    fireEvent.error(img);
    expect(screen.getByTestId('shrine-image-placeholder')).toBeInTheDocument();

    // Cómo llegar en web
    expect(screen.getByRole('link', { name: 'Cómo llegar' })).toHaveAttribute(
      'href',
      'https://www.google.com/maps/dir/?api=1&destination=19.48444,-99.11722',
    );

    // Favorito en IndexedDB
    const favBtn = screen.getByRole('button', { name: /a[ñn]adir a favoritos/i });
    await user.click(favBtn);
    await waitFor(() => {
      expect(screen.getByRole('button', { name: /en favoritos/i })).toHaveAttribute('aria-pressed', 'true');
    });

    // Enlaces verificados y ausencia de horarios
    expect(screen.getByRole('link', { name: 'Sitio oficial' })).toHaveAttribute('href', 'http://www.virgendeguadalupe.org.mx');
    expect(screen.getByRole('link', { name: 'Wikipedia' })).toBeInTheDocument();
    expect(screen.getByRole('link', { name: 'Wikidata (CC0)' })).toHaveAttribute('href', 'https://www.wikidata.org/wiki/Q305419');
    expect(screen.getByText(/Reseña propia de Lux · CC BY-SA 4.0/)).toBeInTheDocument();
    expect(screen.getByText(/Lux no incluye horarios de misa ni teléfonos/i)).toBeInTheDocument();
  });

  it('en ficha sin red no intenta cargar la miniatura ni monta el mapa', () => {
    setOnline(false);
    mockParams = new URLSearchParams('id=basilica-de-guadalupe');
    render(<ShrinesScreen initialPack={TEST_PACK} />);

    expect(screen.queryByRole('img', { name: 'Basílica de Santa María de Guadalupe' })).not.toBeInTheDocument();
    expect(screen.getByTestId('shrine-image-placeholder')).toBeInTheDocument();
    expect(screen.queryByTestId('shrine-map')).not.toBeInTheDocument();
    expect(mapRenderSpy).not.toHaveBeenCalled();
  });

  it('usa enlace geo: en Android nativo y monta el mapa con conexión al elegir Mapa', async () => {
    const user = userEvent.setup();
    vi.spyOn(platform, 'isNative').mockResolvedValue(true);

    mockParams = new URLSearchParams('id=basilica-de-guadalupe');
    const { unmount } = render(<ShrinesScreen initialPack={TEST_PACK} />);

    await waitFor(() => {
      expect(screen.getByRole('link', { name: 'Cómo llegar' })).toHaveAttribute(
        'href',
        `geo:19.48444,-99.11722?q=19.48444,-99.11722(${encodeURIComponent('Basílica de Santa María de Guadalupe')})`,
      );
    });
    unmount();

    mockParams = new URLSearchParams();
    render(<ShrinesScreen initialPack={TEST_PACK} />);
    await user.click(screen.getByRole('button', { name: 'España' }));
    expect(screen.getByText('Basílica del Pilar')).toBeInTheDocument();
    expect(screen.queryByText('Basílica de Santa María de Guadalupe')).not.toBeInTheDocument();

    await user.click(screen.getByRole('button', { name: 'Mapa' }));
    await waitFor(() => {
      expect(screen.getByTestId('shrine-map')).toBeInTheDocument();
    });
    expect(mapRenderSpy).toHaveBeenCalled();
  });
});
