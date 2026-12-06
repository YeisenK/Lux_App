import { render, screen } from '@testing-library/react';
import { describe, expect, it } from 'vitest';
import { formatRolling, RollingNumber } from './RollingNumber';

const strips = (c: HTMLElement) => [...c.querySelectorAll<HTMLElement>('.roll-strip')].map((s) => s.style.getPropertyValue('--d'));

describe('RollingNumber', () => {
  it('da formato al número y lo anuncia completo', () => {
    expect(formatRolling(1234.4)).toBe(Math.round(1234.4).toLocaleString('es'));
    render(<RollingNumber value={128} />);
    expect(screen.getByTestId('rolling-number').querySelector('.sr-only')?.textContent).toBe('128');
  });

  it('crea una columna por dígito y las coloca en su cifra', () => {
    const { container } = render(<RollingNumber value={305} />);
    // Sin IntersectionObserver (jsdom) se arma al montar: cada columna apunta a su dígito.
    expect(strips(container)).toEqual(['3', '0', '5']);
  });

  it('al cambiar de valor mueve las columnas existentes', () => {
    const { container, rerender } = render(<RollingNumber value={41} />);
    expect(strips(container)).toEqual(['4', '1']);
    rerender(<RollingNumber value={47} />);
    expect(strips(container)).toEqual(['4', '7']);
  });

  it('las columnas son decorativas para los lectores de pantalla', () => {
    const { container } = render(<RollingNumber value={9} />);
    expect(container.querySelector('.roll-col')?.getAttribute('aria-hidden')).toBe('true');
  });
});
