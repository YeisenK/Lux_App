/** Altas por semana: barras en SVG propio, accesible (`role="img"` con resumen + tabla solo para lectores de pantalla). */
export function SignupsChart({ data }: { data: { week: string; count: number }[] }) {
  const W = 480;
  const H = 160;
  const pad = { l: 28, r: 8, t: 10, b: 24 };
  const max = Math.max(1, ...data.map((d) => d.count));
  const bw = (W - pad.l - pad.r) / Math.max(1, data.length);
  const total = data.reduce((a, d) => a + d.count, 0);
  const label = `Altas por semana, últimas ${data.length} semanas: ${total} en total, máximo ${max} en una semana.`;
  return (
    <figure className="m-0">
      <svg viewBox={`0 0 ${W} ${H}`} role="img" aria-label={label} className="h-auto w-full text-accent" data-testid="signups-chart">
        <line x1={pad.l} x2={W - pad.r} y1={H - pad.b} y2={H - pad.b} stroke="currentColor" strokeOpacity="0.25" />
        <text x={pad.l - 6} y={pad.t + 8} textAnchor="end" fontSize="10" fill="currentColor" className="text-muted">{max}</text>
        <text x={pad.l - 6} y={H - pad.b} textAnchor="end" fontSize="10" fill="currentColor" className="text-muted">0</text>
        {data.map((d, i) => {
          const h = Math.round(((H - pad.t - pad.b) * d.count) / max);
          const x = pad.l + i * bw + bw * 0.15;
          return (
            <g key={d.week}>
              <rect x={x} y={H - pad.b - h} width={bw * 0.7} height={h} rx="2" fill="currentColor"><title>{`${d.week}: ${d.count}`}</title></rect>
              {(i === 0 || i === data.length - 1 || i % 3 === 0) && (
                <text x={x + bw * 0.35} y={H - 8} textAnchor="middle" fontSize="9" fill="currentColor" className="text-muted">{d.week.replace(/^\d+-/, '')}</text>
              )}
            </g>
          );
        })}
      </svg>
      <figcaption className="sr-only">
        <table>
          <caption>Altas por semana</caption>
          <thead><tr><th>Semana</th><th>Altas</th></tr></thead>
          <tbody>{data.map((d) => <tr key={d.week}><td>{d.week}</td><td>{d.count}</td></tr>)}</tbody>
        </table>
      </figcaption>
    </figure>
  );
}
