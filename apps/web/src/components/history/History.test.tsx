import { afterEach, describe, expect, it, vi } from 'vitest';
import { cleanup, render, screen, within } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { sampleHistoryPack } from '@/test/historyFixture';
import { HistoryScreen } from './HistoryScreen';
import { TodayInHistory } from './TodayInHistory';

let mockParams = new URLSearchParams();
vi.mock('next/navigation', () => ({
  useSearchParams: () => mockParams,
  useRouter: () => ({ back: vi.fn(), push: vi.fn(), replace: vi.fn(), prefetch: vi.fn() }),
}));
vi.mock('@/hooks/useToday', () => ({ useToday: () => '2026-12-12' }));

const pack = sampleHistoryPack();
afterEach(() => {
  cleanup();
  mockParams = new URLSearchParams();
});

describe('HistoryScreen', () => {
  it('muestra la línea de tiempo por épocas con encabezados fijos', () => {
    render(<HistoryScreen initialPack={pack} />);
    const heads = screen.getAllByRole('heading', { level: 2 });
    expect(heads.map((h) => h.textContent)).toEqual(['Época apostólica30-100', 'Iglesia imperial y Padres313-604', 'Evangelización de América1492-1810']);
    expect(heads[0]!.className).toContain('sticky');
    expect(screen.getByRole('status')).toHaveTextContent('4 hechos');
  });

  it('filtra por época y por etiqueta', async () => {
    const user = userEvent.setup();
    render(<HistoryScreen initialPack={pack} />);
    await user.click(screen.getByRole('button', { name: 'Iglesia imperial y Padres' }));
    expect(screen.getByRole('status')).toHaveTextContent('1 hecho');
    expect(screen.getByText('Primer Concilio de Nicea')).toBeInTheDocument();
    expect(screen.getByRole('button', { name: 'Iglesia imperial y Padres' })).toHaveAttribute('aria-pressed', 'true');
    await user.click(screen.getByRole('button', { name: 'Todas las épocas' }));
    await user.click(screen.getByRole('button', { name: 'Papado' }));
    expect(screen.getByText('Confirmación del patronato guadalupano')).toBeInTheDocument();
    expect(screen.queryByText('Primer Concilio de Nicea')).toBeNull();
  });

  it('busca sin tildes y ofrece quitar filtros si no hay resultados', async () => {
    const user = userEvent.setup();
    render(<HistoryScreen initialPack={pack} />);
    await user.type(screen.getByRole('searchbox', { name: 'Buscar en la historia' }), 'espiritu');
    expect(screen.getByText('Pentecostés y nacimiento de la Iglesia')).toBeInTheDocument();
    expect(screen.queryByText('Primer Concilio de Nicea')).toBeNull();
    await user.clear(screen.getByRole('searchbox'));
    await user.type(screen.getByRole('searchbox'), 'zzzz');
    expect(screen.getByText('Sin resultados')).toBeInTheDocument();
    await user.click(screen.getByRole('button', { name: 'Quitar filtros' }));
    expect(screen.getByRole('status')).toHaveTextContent('4 hechos');
  });

  it('la ficha enlaza a santos, Biblia, historia, santuarios y Padres', () => {
    mockParams = new URLSearchParams('id=apariciones-guadalupe-1531&from=/');
    render(<HistoryScreen initialPack={pack} />);
    expect(screen.getByRole('heading', { level: 1 })).toHaveTextContent('Apariciones de Santa María de Guadalupe');
    expect(screen.getByRole('link', { name: 'Volver' })).toHaveAttribute('href', '/');
    expect(screen.getByRole('link', { name: 'Juan diego' })).toHaveAttribute('href', expect.stringMatching(/\/santo\/?\?id=juan-diego/));
    expect(screen.getByRole('link', { name: 'Jn 2,1-11' })).toHaveAttribute('href', expect.stringMatching(/\/leer\/?\?b=John/));
    expect(screen.getByRole('link', { name: 'Primer Concilio de Nicea' })).toHaveAttribute('href', expect.stringMatching(/\/historia\/?\?id=concilio-de-nicea-i/));
    expect(screen.getByRole('link', { name: 'Basilica de guadalupe' })).toHaveAttribute('href', expect.stringMatching(/\/santuarios\/?\?id=/));
    expect(screen.getByRole('link', { name: 'Agustin de hipona' })).toHaveAttribute('href', expect.stringMatching(/\/padres\/?\?id=agustin-de-hipona/));
    const fuentes = screen.getByRole('link', { name: 'Vatican.va' });
    expect(fuentes).toHaveAttribute('rel', 'noopener noreferrer');
  });

  it('id desconocido y vuelta insegura', () => {
    mockParams = new URLSearchParams('id=nope&from=//evil.com');
    render(<HistoryScreen initialPack={pack} />);
    expect(screen.getByText('Hecho no encontrado')).toBeInTheDocument();
    expect(screen.getByRole('link', { name: 'Volver' })).toHaveAttribute('href', expect.stringMatching(/^\/historia\/?$/));
  });

  it('sin paquete avisa', () => {
    render(<HistoryScreen initialPack={null} />);
    expect(screen.getByText(/No se pudo cargar la Historia/)).toBeInTheDocument();
  });
});

describe('TodayInHistory', () => {
  it('lista las efemérides de hoy', () => {
    render(<TodayInHistory initialPack={pack} />);
    const list = screen.getByRole('list', { name: 'Efemérides de la Iglesia' });
    const links = within(list).getAllByRole('link');
    expect(links.map((a) => a.textContent)).toEqual(['1754Confirmación del patronato guadalupano', '1531Apariciones de Santa María de Guadalupe']);
    expect(links[0]).toHaveAttribute('href', expect.stringMatching(/^\/historia\/?\?id=misa-del-12-de-diciembre-2&from=%2F$/));
    expect(screen.getByText('12 de diciembre')).toBeInTheDocument();
  });
  it('respeta el límite', () => {
    render(<TodayInHistory initialPack={pack} limit={1} />);
    expect(screen.getAllByRole('listitem')).toHaveLength(1);
    expect(screen.getByText('y 1 más ese día')).toBeInTheDocument();
  });
  it('no muestra nada si ese día no hay efemérides', () => {
    const { container } = render(<TodayInHistory initialPack={pack} iso="2026-01-01" />);
    expect(container).toBeEmptyDOMElement();
  });
  it('no muestra nada sin paquete', () => {
    const { container } = render(<TodayInHistory initialPack={null} />);
    expect(container).toBeEmptyDOMElement();
  });
});
