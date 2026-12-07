'use client';
/**
 * Progreso de una novena como un pequeño rosario de nueve cuentas (SVG): hechas en el color del modelo de rosario
 * elegido (o en el acento si no se indica), pendientes tenues y la actual con un halo que respira.
 * Se usa en la tarjeta de la novena y en su pantalla (docs/DISENO.md, «Pantallas de oración»).
 */
import { rosaryLook } from '@/lib/rosary/looks';

const GAP = 13;
const PAD = 9;
const R = 4.2;
const DROP = 9;

export function NineDays({
  done,
  current = null,
  total = 9,
  look,
  className = '',
}: {
  /** Días hechos (número de día → true) */
  done?: Record<number, unknown> | null;
  /** Día en curso (1…total), con halo */
  current?: number | null;
  total?: number;
  /** Modelo de rosario (`ROSARY_LOOKS`); sin él, el color de acento */
  look?: string | null;
  className?: string;
}) {
  const l = look ? rosaryLook(look) : null;
  const fill = l?.bead ?? 'rgb(var(--accent))';
  const width = PAD * 2 + (total - 1) * GAP;
  const height = DROP + R * 2 + 8;
  const mid = (total - 1) / 2;
  // Las cuentas cuelgan en una curva suave: más bajas en el centro.
  const pos = Array.from({ length: total }, (_, i) => ({ x: PAD + i * GAP, y: R + 4 + DROP * (1 - ((i - mid) / Math.max(mid, 1)) ** 2) }));
  const chain = pos.map((p, i) => `${i === 0 ? 'M' : 'L'} ${p.x} ${p.y}`).join(' ');
  const count = Object.values(done ?? {}).filter(Boolean).length;
  return (
    <svg
      viewBox={`0 0 ${width} ${height}`}
      role="img"
      aria-label={`${count} de ${total} días hechos`}
      className={`block h-auto w-full max-w-[168px] overflow-visible ${className}`}
      style={{ aspectRatio: `${width} / ${height}` }}
    >
      <path d={chain} fill="none" stroke={l?.chain ?? 'currentColor'} strokeOpacity={0.4} strokeWidth={0.8} />
      {pos.map((p, i) => {
        const day = i + 1;
        const isDone = !!done?.[day];
        const isCur = current === day && !isDone;
        return (
          <g key={day}>
            {isCur && <circle cx={p.x} cy={p.y} r={R * 2} fill={fill} opacity={0.3} className="bead-halo" />}
            <circle
              cx={p.x}
              cy={p.y}
              r={isCur ? R * 1.15 : R}
              fill={fill}
              fillOpacity={isDone || isCur ? 1 : 0.3}
              stroke={isDone || isCur ? (l?.rim ?? 'none') : 'currentColor'}
              strokeOpacity={isDone || isCur ? 1 : 0.3}
              strokeWidth={0.7}
              style={{ transition: 'fill-opacity .4s ease, stroke-opacity .4s ease' }}
            />
            {isDone && <circle cx={p.x - R * 0.3} cy={p.y - R * 0.35} r={R * 0.38} fill="#fff" opacity={0.4} />}
          </g>
        );
      })}
    </svg>
  );
}
