import { render } from '@testing-library/react';
import { describe, expect, it, vi } from 'vitest';
import { RosaryBeads } from './RosaryBeads';
import { decadeTurn } from '@/lib/rosary/beads';

describe('RosaryBeads', () => {
  it('dibuja el rosario completo con una cuenta actual', () => {
    const { container } = render(<RosaryBeads stateOf={(i) => (i === 10 ? 'current' : i < 10 ? 'done' : 'pending')} />);
    expect(container.querySelector('svg')).toBeTruthy();
    expect(container.querySelectorAll('g[filter]').length).toBe(1);
  });
  it('la vista de decena y el toque avanzan', () => {
    const onTap = vi.fn();
    const { getByRole } = render(<RosaryBeads view="decade" stateOf={() => 'pending'} onTap={onTap} tapLabel="Siguiente" />);
    getByRole('button', { name: 'Siguiente' }).click();
    expect(onTap).toHaveBeenCalledOnce();
  });
  it('el giro deja la decena central arriba y es simétrico', () => {
    expect(decadeTurn(0)).toBe(0);
    expect(decadeTurn(3)).toBeCloseTo(0);
    expect(decadeTurn(1)).toBeCloseTo(-decadeTurn(5));
    expect(decadeTurn(2)).toBeCloseTo(-decadeTurn(4));
  });
  it('el resplandor dibuja diez cuentas con retraso en cascada', () => {
    const { container } = render(<RosaryBeads view="decade" stateOf={() => 'done'} sweep={{ key: 1, first: 1 }} />);
    const c = [...container.querySelectorAll('.bead-sweep')] as SVGElement[];
    expect(c).toHaveLength(10);
    expect(c[9]!.style.animationDelay).toBe('360ms');
  });
});
