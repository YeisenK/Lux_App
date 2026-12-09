const toMs = (v: string | number | null | undefined): number => {
  if (v === null || v === undefined || v === '') return NaN;
  return typeof v === 'number' ? (v < 1e12 ? v * 1000 : v) : Date.parse(v);
};
export const fmtDate = (v: string | number | null | undefined): string => {
  const t = toMs(v);
  return Number.isFinite(t) ? new Date(t).toLocaleDateString('es', { day: 'numeric', month: 'short', year: 'numeric' }) : '—';
};
export const fmtDateTime = (v: string | number | null | undefined): string => {
  const t = toMs(v);
  return Number.isFinite(t) ? new Date(t).toLocaleString('es', { day: 'numeric', month: 'short', year: 'numeric', hour: '2-digit', minute: '2-digit' }) : '—';
};
export const ROLE_LABEL = { user: 'Usuario', educator: 'Educador', admin: 'Administrador' } as const;
