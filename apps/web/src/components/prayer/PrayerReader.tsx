'use client';
/** Lectura de una oración: /oracion/?id=<id>. Pensada para lectura larga, serena y sin distracciones. */
import Link from 'next/link';
import { useSearchParams } from 'next/navigation';
import { useMemo, useState } from 'react';
import { NATURE_HELP, NATURE_LABEL, formatReference, tryParseReference } from '@bc/shared';
import { useDefaultVersion } from '@/hooks/useBible';
import { usePrayerCatalog } from '@/hooks/usePrayers';
import { useSettings } from '@/hooks/useSettings';
import { refHref } from '@/lib/links';
import { prayerText } from '@/lib/prayers/catalog';
import { toggleFavorite, useIsFavorite } from '@/lib/prayers/favorites';
import { recordPrayed } from '@/lib/prayers/history';
import { markItemDone } from '@/lib/prayers/routines';
import { prayerShareText } from '@/lib/prayers/share';
import { shareText } from '@/lib/share';
import { PrayerAudioButton } from '../audio/PrayerAudio';
import { CheckIcon } from '../icons/Sacred';
import { ArtHeader, Tabs, EmptyState, IconButton, ListGroup, ListRow, Loading, NatureBadge, ScreenHeader, Section, TextSizeControl } from '../ui';
import { Markdown } from '../Markdown';
import { PrayerAddToCollection } from './PrayerAddToCollection';
import { PrayerAddToRoutine } from './PrayerAddToRoutine';
import { PrayerText } from './PrayerText';
import { GroupToggle } from './GroupToggle';
import { hasResponses, useGroupMode } from '@/lib/prayers/groupMode';
import { relatedFeastNovenas, saintLabel, SAINT_PATRONAGE } from '@/lib/prayers/devotions';
import { FavoriteButton } from '../ui/FavoriteButton';
import { toast, toastError } from '@/lib/toast';
import { safeHttpUrl } from '@/lib/safeUrl';

export function PrayerReader() {
  const id = useSearchParams().get('id') ?? '';
  const { data: cat, isLoading } = usePrayerCatalog();
  const { settings, update } = useSettings();
  const version = useDefaultVersion();
  const key = `prayer:${id}`;
  const fav = useIsFavorite(key);
  const [prayed, setPrayed] = useState(false);
  const [group] = useGroupMode();

  const p = cat?.prayerById.get(id);
  const related = useMemo(() => {
    if (!cat || !p) return [];
    const c = p.categories[0];
    return cat.prayers.filter((x) => x.id !== p.id && c && x.categories.includes(c)).slice(0, 6);
  }, [cat, p]);

  if (isLoading) return <Loading variant="article" header back />;
  if (!cat || cat.empty) return <EmptyState icon="candle" title="Preparando el devocionario…">Las oraciones aún no están disponibles. Vuelve en unos instantes.</EmptyState>;
  if (!p) {
    return (
      <div className="mx-auto max-w-read">
        <ScreenHeader back="/orar/" title="Oración no encontrada" />
        <EmptyState icon="book" title="No encontramos esa oración" action={<Link href="/oraciones/" className="tap inline-flex min-h-[44px] items-center rounded-lg bg-fg px-5 text-sm font-medium text-bg">Ver todas las oraciones</Link>} />
      </div>
    );
  }

  const chosen = settings.prayerVariants[p.id];
  const variant = p.variants?.find((v) => v.id === chosen);
  const text = prayerText(p, settings.prayerVariants);
  const category = cat.categories.find((c) => c.id === p.categories[0]);

  const setVariant = (vid: string | null) => {
    const next = { ...settings.prayerVariants };
    if (vid) next[p.id] = vid;
    else delete next[p.id];
    update({ prayerVariants: next });
  };
  const share = async () => {
    const r = await shareText(prayerShareText(p, text), p.title);
    if (r === 'copied') toast('Copiada al portapapeles');
    else if (r === 'failed') toastError('No se pudo compartir');
  };
  const markPrayed = async () => {
    await recordPrayed(key, p.title);
    await markItemDone(key).catch(() => 0); // si forma parte de la rutina de hoy, la marca
    setPrayed(true);
  };

  return (
    <article className="mx-auto max-w-read pb-8">
      <ArtHeader
        artKey={[`prayer:${p.id}`, `category:${p.categories[0] ?? 'default'}`, 'home:default']}
        back="/orar/"
        eyebrow={category?.title}
        title={p.title}
        subtitle={p.altTitles?.length ? p.altTitles.join(' · ') : undefined}
        meta={
          <span className="flex flex-wrap items-center gap-2 text-[13px] text-white/70">
            <NatureBadge label={NATURE_LABEL[p.nature]} title={NATURE_HELP[p.nature]} />
            {p.minutes ? <span>{p.minutes} min</span> : null}
            {p.attribution && <span>· {p.attribution}</span>}
          </span>
        }
        actions={
          <>
            <FavoriteButton
              label={fav ? 'Quitar de favoritas' : 'Añadir a favoritas'}
              pressed={fav}
              onToggle={() => {
                void toggleFavorite(key, p.title);
                toast(fav ? 'Quitada de favoritas' : 'Añadida a favoritas', { action: { label: 'Deshacer', onClick: () => void toggleFavorite(key, p.title) } });
              }}
            />
            <IconButton label="Compartir" onClick={() => void share()}>
              <svg viewBox="0 0 24 24" width="22" height="22" fill="none" stroke="currentColor" strokeWidth="1.8" strokeLinecap="round" strokeLinejoin="round" aria-hidden><path d="M12 15V3M8 7l4-4 4 4M5 12v7a2 2 0 0 0 2 2h10a2 2 0 0 0 2-2v-7" /></svg>
            </IconButton>
          </>
        }
      />

      {p.rubric && (
        <aside className="mb-5 rounded-lg bg-sunken px-4 py-3 text-[14px] leading-relaxed" aria-label="Indicación">
          <p className="eyebrow mb-0.5">Indicación</p>
          {p.rubric}
        </aside>
      )}

      <div className="mb-4 flex flex-wrap items-center justify-between gap-3">
        <TextSizeControl value={settings.prayerFontScale} onChange={(v) => update({ prayerFontScale: v })} />
        <div className="flex flex-wrap items-center gap-3">
          {hasResponses(text) && <GroupToggle />}
          <PrayerAudioButton clipKey={key} />
        </div>
      </div>

      {p.variants?.length ? (
        <div className="mb-4">
          <Tabs
            variant="underline"
            semantics="filter"
            bleed
            label="Versión del texto"
            value={variant?.id ?? 'main'}
            onChange={(v) => setVariant(v === 'main' ? null : v)}
            options={[{ value: 'main', label: 'Texto principal' }, ...p.variants.map((v) => ({ value: v.id, label: v.label }))]}
          />
          {variant?.note && <p className="mt-2 text-[13px] text-muted">{variant.note}</p>}
        </div>
      ) : null}

      <div className="prayer-reveal mb-8 max-w-reading">
        <PrayerText text={text} group={group} />
      </div>

      {p.latin && (
        <details key={String(settings.prayerShowLatin)} open={settings.prayerShowLatin} className="card-soft mb-6 !p-0">
          <summary className="tap flex min-h-[48px] cursor-pointer items-center justify-between px-5 text-[15px] font-medium">En latín</summary>
          <div className="border-t border-line px-5 py-4">
            <PrayerText text={p.latin} className="italic" />
          </div>
        </details>
      )}

      <div className="mb-8 flex flex-col gap-3 sm:flex-row">
        <button type="button" onClick={() => void markPrayed()} disabled={prayed} className="tap inline-flex min-h-[48px] flex-1 items-center justify-center gap-2 rounded-lg bg-ink px-6 text-[15px] font-semibold text-ink-fg disabled:bg-ok disabled:text-white">
          {prayed ? <><CheckIcon size={20} /> Rezada</> : 'Marcar como rezada'}
        </button>
        <PrayerAddToRoutine itemKey={key} title={p.title} />
      </div>
      <div className="mb-8 flex"><PrayerAddToCollection itemKey={key} title={p.title} /></div>
      <p className="sr-only" role="status">{prayed ? 'Oración registrada como rezada' : ''}</p>

      {p.scripture?.length ? (
        <Section title="En la Escritura">
          <div className="flex flex-wrap gap-2">
            {p.scripture.map((s) => {
              const ref = tryParseReference(s);
              return ref ? (
                <Link key={s} href={refHref(ref, version)} className="tap inline-flex min-h-[44px] items-center rounded-lg bg-surface px-4 text-[14px] ring-1 ring-line hover:bg-sunken">{formatReference(ref)}</Link>
              ) : (
                <span key={s} className="inline-flex min-h-[44px] items-center rounded-lg bg-surface px-4 text-[14px] ring-1 ring-line">{s}</span>
              );
            })}
          </div>
        </Section>
      ) : null}

      <Section title="Contexto">
        <p className="mb-2 text-[14px] leading-snug text-muted">{NATURE_HELP[p.nature]}</p>
        {p.context && (
          <div className="text-[15px] leading-relaxed text-fg/90 [&_.reading]:!text-[15px]"><Markdown text={p.context} /></div>
        )}
        {p.sources?.length ? (
          <div className="mt-2">
            <p className="eyebrow mb-1">Fuentes</p>
            <ul className="space-y-1 text-[14px]">
              {p.sources.map((s, i) => (
                <li key={i}>
                  {safeHttpUrl(s.url) ? <a href={safeHttpUrl(s.url)!} target="_blank" rel="noopener noreferrer" className="inline-flex min-h-[36px] items-center text-accent underline underline-offset-2">{s.label}</a> : <span className="text-muted">{s.label}</span>}
                </li>
              ))}
            </ul>
          </div>
        ) : null}
      </Section>

      {p.saints && p.saints.length > 0 && (
        <Section title="Santo o advocación">
          <div className="mb-3 flex flex-wrap gap-2">
            {p.saints.map((sid) => <Link key={sid} href={`/oraciones/santos/?s=${encodeURIComponent(sid)}`} className="tap inline-flex min-h-[44px] items-center rounded-lg bg-surface px-4 text-[14px] ring-1 ring-line hover:bg-sunken">{SAINT_PATRONAGE[sid]?.name ?? saintLabel(sid)}</Link>)}
          </div>
          {relatedFeastNovenas(cat, p.saints).length > 0 && (
            <ul className="space-y-1 text-[14px]">{relatedFeastNovenas(cat, p.saints).map((n) => <li key={n.id}><Link className="text-accent underline" href={`/novena/?id=${encodeURIComponent(n.id)}`}>{n.title}</Link>{n.feast ? ` · ${n.feast.label}` : ''}</li>)}</ul>
          )}
        </Section>
      )}

      {related.length > 0 && (
        <Section title={category ? `Más de «${category.title}»` : 'Oraciones relacionadas'}>
          <ListGroup>
            {related.map((r) => (
              <ListRow key={r.id} title={r.title} detail={detailOf(r.nature, r.minutes)} href={`/oracion/?id=${encodeURIComponent(r.id)}`} />
            ))}
          </ListGroup>
        </Section>
      )}
    </article>
  );
}

export function detailOf(nature: keyof typeof NATURE_LABEL, minutes?: number): string {
  return minutes ? `${NATURE_LABEL[nature]} · ${minutes} min` : NATURE_LABEL[nature];
}
