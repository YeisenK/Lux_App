import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { cleanup, fireEvent, render, screen } from '@testing-library/react';

const account = { status: 'authed', user: { id: 7, email: 'a@b.c', role: 'educator' } as Record<string, unknown> };
vi.mock('@/lib/account/session', () => ({ useAccount: () => account }));
vi.mock('next/navigation', () => ({ useRouter: () => ({ push: vi.fn() }), usePathname: () => '/' }));

import { EDUCATOR_WELCOME_KEY, EducatorWelcome } from './EducatorWelcome';
import { LuxLogo } from '../brand/LuxLogo';

describe('Bienvenida de educador', () => {
  beforeEach(() => localStorage.clear());
  afterEach(() => cleanup());

  it('se muestra una vez con el cuadro de santo Tomás y no vuelve tras cerrarla', () => {
    render(<EducatorWelcome />);
    expect(screen.getByText('Ya tienes acceso de educador')).toBeTruthy();
    expect(screen.getByAltText(/Tomás de Aquino/)).toBeTruthy();
    fireEvent.click(screen.getByText('Ahora no'));
    expect(JSON.parse(localStorage.getItem(EDUCATOR_WELCOME_KEY)!)).toEqual(['7']);
    cleanup();
    render(<EducatorWelcome />);
    expect(screen.queryByText('Ya tienes acceso de educador')).toBeNull();
  });

  it('no aparece para usuarios normales ni administradores', () => {
    for (const role of ['user', 'admin']) {
      account.user = { id: 8, email: 'x@y.z', role };
      render(<EducatorWelcome />);
      expect(screen.queryByText('Ya tienes acceso de educador')).toBeNull();
      cleanup();
    }
    account.user = { id: 7, email: 'a@b.c', role: 'educator' };
  });

  it('el logotipo muestra la etiqueta', () => {
    render(<LuxLogo badge="Educador" />);
    expect(screen.getByText('Educador')).toBeTruthy();
  });
});
