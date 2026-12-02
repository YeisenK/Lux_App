import { afterEach, describe, expect, it, vi } from 'vitest';
import { cleanup, render, screen, within } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { QueryClient, QueryClientProvider } from '@tanstack/react-query';
import type { Father, FathersPack } from '@bc/shared';
import { FathersScreen } from './FathersScreen';

let mockParams = new URLSearchParams();
vi.mock('next/navigation', () => ({
  useSearchParams: () => mockParams,
  useRouter: () => ({ back: vi.fn(), push: vi.fn(), replace: vi.fn(), prefetch: vi.fn() }),
}));

const mk = (o: Partial<Father> & Pick<Father, 'id' | 'name' | 'century' | 'groups'>): Father => ({
  bio: 'Biografía de prueba.',
  ideas: ['Una idea clave'],
  works: [{ title: 'Confesiones', original: 'Confessiones' }],
  quotes: [{ text: 'Nos hiciste para ti.', work: 'Confesiones', ref: 'I, 1, 1', translation: 'Traducción propia de Lux' }],
  sources: [{ label: 'Catholic Encyclopedia', url: 'https://www.newadvent.org/cathen/02084a.htm' }],
  ...o,
});

const PACK: FathersPack = {
  format: 1,
  kind: 'fathers',
  id: 'fathers.es',
  version: '2026.12.02',
  meta: { title: 'Padres', authority: 'patristic', language: 'es', source: { name: 'Lux', license: 'CC BY-SA 4.0', provenanceUrl: 'https://example.org', retrievedAt: '2026-12-02T00:00:00Z' } },
  fathers: [
    mk({
      id: 'agustin-de-hipona', name: 'San Agustín de Hipona', century: 5, groups: ['doctor', 'latino'], title: 'Doctor de la gracia',
      died: { date: '28 de agosto de 430', place: 'Hipona' }, saintId: 'agustin-de-hipona',
      doctor: { order: 2, year: 1298, date: '1298-03-03', pope: 'Bonifacio VIII', source: { label: 'Liber Sextus' } },
      portrait: { src: '/portraits/x.webp', file: 'X.jpg', artist: 'Anónimo', license: 'Public domain', sourceUrl: 'https://commons.wikimedia.org/wiki/File:X.jpg' },
    }),
    mk({ id: 'origenes-de-alejandria', name: 'Orígenes de Alejandría', century: 3, groups: ['griego'], died: { date: 'c. 253' },
      portrait: { src: '/portraits/origenes-de-alejandria.webp', file: 'O.jpg', artist: 'Autor Ejemplo', license: 'Public domain', sourceUrl: 'https://commons.wikimedia.org/wiki/File:O.jpg' } }),
    mk({ id: 'clemente-i', name: 'San Clemente I', century: 1, groups: ['apostolico'], died: { date: 'c. 101' } }),
  ],
};

const renderScreen = () =>
  render(
    <QueryClientProvider client={new QueryClient()}>
      <FathersScreen initialPack={PACK} />
    </QueryClientProvider>,
  );

afterEach(() => {
  cleanup();
  mockParams = new URLSearchParams();
});

describe('FathersScreen', () => {
  it('lista agrupada y busca sin tildes', async () => {
    renderScreen();
    expect(screen.getByRole('heading', { name: /Padres apostólicos/ })).toBeTruthy();
    expect(screen.getByRole('heading', { name: /Padres griegos/ })).toBeTruthy();
    const search = screen.getByRole('searchbox', { name: /Buscar/ });
    await userEvent.type(search, 'origenes');
    expect(screen.getByText('Orígenes de Alejandría')).toBeTruthy();
    expect(screen.queryByText('San Clemente I')).toBeNull();
  });

  it('el filtro «Doctores» muestra solo doctores', async () => {
    renderScreen();
    await userEvent.click(screen.getByRole('button', { name: 'Doctores' }));
    expect(screen.getByText('San Agustín de Hipona')).toBeTruthy();
    expect(screen.queryByText('San Clemente I')).toBeNull();
  });

  it('ficha: proclamación, citas con referencia, santoral y retrato con crédito', () => {
    mockParams = new URLSearchParams('id=agustin-de-hipona');
    renderScreen();
    const doc = screen.getByTestId('father-doctor');
    expect(within(doc).getByText(/3 de marzo de 1298 por Bonifacio VIII/)).toBeTruthy();
    expect(screen.getByText(/Confesiones, I, 1, 1/)).toBeTruthy();
    expect(screen.getByText('Traducción propia de Lux')).toBeTruthy();
    const santoral = screen.getByRole('link', { name: /santoral/i });
    expect(santoral.getAttribute('href')).toMatch(/^\/santo\/?\?id=agustin-de-hipona/);
    // Con arte del santoral (`saint:agustin-de-hipona`) se prefiere al retrato propio.
    expect(screen.getByTestId('father-portrait').textContent).toContain('Philippe de Champaigne');
  });

  it('ficha sin saintId: retrato propio con autor y licencia', () => {
    mockParams = new URLSearchParams('id=origenes-de-alejandria');
    renderScreen();
    const fig = screen.getByTestId('father-portrait');
    expect(fig.textContent).toContain('Autor Ejemplo');
    expect(fig.textContent).toContain('Public domain');
    expect(screen.queryByRole('link', { name: /santoral/i })).toBeNull();
  });

  it('id desconocido avisa', () => {
    mockParams = new URLSearchParams('id=nadie');
    renderScreen();
    expect(screen.getByText(/Padre no encontrado/)).toBeTruthy();
  });
});
