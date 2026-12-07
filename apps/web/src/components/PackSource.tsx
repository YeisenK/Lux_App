import type { Authority, PackSource } from '@bc/shared';
import { safeHttpUrl } from '../lib/safeUrl';

export const AUTHORITY_LABEL: Record<Authority, string> = {
  scripture: 'Sagrada Escritura',
  magisterium: 'Magisterio',
  patristic: 'Padres de la Iglesia',
  spiritual_classic: 'Clásico espiritual',
  devotional: 'Devocional (no litúrgico oficial)',
  theological_opinion: 'Opinión teológica',
  academic_hypothesis: 'Hipótesis académica',
  literary: 'Obra literaria',
  reference: 'Obra de consulta',
  personal: 'Personal',
};

export const isPublicDomain = (license: string) => /dominio p[uú]blico|public domain|\bPD\b|CC0/i.test(license);

export function LicenseBadge({ license, authority }: { license: string; authority?: Authority }) {
  const pd = isPublicDomain(license);
  return (
    <span className="inline-flex flex-wrap gap-1">
      {authority && <span className="rounded-md bg-sunken px-2.5 py-0.5 text-[12px] text-muted">{AUTHORITY_LABEL[authority]}</span>}
      <span className={`rounded-md px-2.5 py-0.5 text-[12px] font-medium ${pd ? 'bg-accent/15 text-accent' : 'bg-sunken text-muted'}`}>{pd ? 'Dominio público' : 'Licencia específica'}</span>
    </span>
  );
}

export function PackSourceInfo({ source, edition }: { source: PackSource; edition?: string | null }) {
  const link = (u: string) => {
    const href = safeHttpUrl(u);
    return href ? (
      <a className="break-all text-accent underline" href={href} target="_blank" rel="noopener noreferrer">
        {u}
      </a>
    ) : (
      <span className="break-all">{u}</span>
    );
  };
  const licenseHref = safeHttpUrl(source.licenseUrl);
  return (
    <dl className="grid grid-cols-[minmax(0,1fr)] gap-x-4 gap-y-1 text-sm [&_dd]:min-w-0 [&_dd]:[overflow-wrap:anywhere] sm:grid-cols-[8rem_minmax(0,1fr)] [&_dt]:mt-1.5 sm:[&_dt]:mt-0">
      {edition && (<><dt className="text-muted">Edición</dt><dd>{edition}</dd></>)}
      <dt className="text-muted">Fuente</dt>
      <dd>{source.name}</dd>
      <dt className="text-muted">Licencia</dt>
      <dd>{licenseHref ? <a className="text-accent underline" href={licenseHref} target="_blank" rel="noopener noreferrer">{source.license}</a> : source.license}</dd>
      <dt className="text-muted">Procedencia</dt>
      <dd>{link(source.provenanceUrl)}</dd>
      <dt className="text-muted">Obtenida</dt>
      <dd>{Number.isNaN(Date.parse(source.retrievedAt)) ? source.retrievedAt.slice(0, 10) : new Date(source.retrievedAt).toLocaleDateString('es')}</dd>
      {source.notes && (<><dt className="text-muted">Notas</dt><dd>{source.notes}</dd></>)}
    </dl>
  );
}
