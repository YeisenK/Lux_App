import { act, fireEvent, render, screen } from '@testing-library/react';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { Toaster } from '@/components/ui/Toaster';
import { clearToasts, getToasts, MAX_TOASTS, toast, toastError } from './toast';

beforeEach(() => {
  vi.useFakeTimers();
  act(() => clearToasts());
});
afterEach(() => {
  vi.useRealTimers();
});

describe('avisos', () => {
  it('guarda como mucho 3 y descarta el más antiguo', () => {
    act(() => {
      ['a', 'b', 'c', 'd'].forEach((m) => toast(m));
    });
    expect(MAX_TOASTS).toBe(3);
    expect(getToasts().map((t) => t.message)).toEqual(['b', 'c', 'd']);
  });

  it('un aviso repetido sustituye al anterior', () => {
    act(() => {
      toast('Copiado');
      toast('Copiado');
    });
    expect(getToasts()).toHaveLength(1);
  });

  it('se anuncian en una región aria-live=polite', () => {
    render(<Toaster />);
    act(() => void toast('Guardado en favoritos'));
    const region = screen.getByRole('status');
    expect(region.getAttribute('aria-live')).toBe('polite');
    expect(region.textContent).toContain('Guardado en favoritos');
  });

  it('desaparecen solos a los ~3 s', () => {
    render(<Toaster />);
    act(() => void toast('Hecho'));
    expect(screen.getByText('Hecho')).toBeTruthy();
    act(() => void vi.advanceTimersByTime(3000 + 250));
    expect(getToasts()).toHaveLength(0);
    expect(screen.queryByText('Hecho')).toBeNull();
  });

  it('la acción se ejecuta y cierra el aviso', () => {
    const undo = vi.fn();
    render(<Toaster />);
    act(() => void toast('Quitada', { action: { label: 'Deshacer', onClick: undo } }));
    fireEvent.click(screen.getByRole('button', { name: 'Deshacer' }));
    expect(undo).toHaveBeenCalledOnce();
    act(() => void vi.advanceTimersByTime(250));
    expect(getToasts()).toHaveLength(0);
  });

  it('el tono de error se marca', () => {
    act(() => void toastError('No se pudo copiar', { haptic: false }));
    expect(getToasts()[0]!.tone).toBe('error');
  });
});
