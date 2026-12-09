'use client';
/**
 * Bienvenida a quien acaba de recibir el rol de educador: se muestra una sola vez por cuenta (y por dispositivo),
 * con el retrato de santo Tomás de Aquino de Carlo Crivelli. Se guarda en `bc.educator.welcomed` (ids de cuenta).
 */
import Link from 'next/link';
import { useEffect, useState } from 'react';
import { Modal } from '@/components/Modal';
import { ArtImage } from '@/components/ui/ArtImage';
import { artFor } from '@/lib/art';
import { useAccount } from '@/lib/account/session';
import { roleOf } from '@/lib/account/roles';

export const EDUCATOR_WELCOME_KEY = 'bc.educator.welcomed';

function welcomed(): string[] {
  try {
    const v = JSON.parse(localStorage.getItem(EDUCATOR_WELCOME_KEY) ?? '[]');
    return Array.isArray(v) ? v.map(String) : [];
  } catch {
    return [];
  }
}

function markWelcomed(id: string) {
  try {
    localStorage.setItem(EDUCATOR_WELCOME_KEY, JSON.stringify([...new Set([...welcomed(), id])]));
  } catch {
    /* sin almacenamiento: se volverá a mostrar, no pasa nada */
  }
}

export function EducatorWelcome() {
  const { status, user } = useAccount();
  const [open, setOpen] = useState(false);
  const id = user ? String(user.id) : '';
  const educator = status === 'authed' && roleOf(user) === 'educator';

  useEffect(() => {
    if (educator && id && !welcomed().includes(id)) setOpen(true);
  }, [educator, id]);

  if (!educator) return null;
  const close = () => {
    markWelcomed(id);
    setOpen(false);
  };
  const art = artFor('saint:tomas-de-aquino');

  return (
    <Modal open={open} onClose={close} title="Ya tienes acceso de educador" variant="dialog">
      <div className="flex flex-col gap-4">
        {art && (
          <figure className="-mx-1">
            <div className="relative h-64 overflow-hidden rounded-lg bg-night">
              <ArtImage src={art.src} alt={`${art.title}, de ${art.artist}`} focus={art.focus} poi={art.poi} ratio={art.ratio} loading="eager" sizes="(min-width: 768px) 480px, 100vw" />
            </div>
            <figcaption className="mt-1 text-[12px] text-muted">
              {art.title} · {art.artist}{art.year ? `, ${art.year}` : ''}
            </figcaption>
          </figure>
        )}
        <p className="reading !text-base">
          Tu solicitud fue aprobada. Ahora puedes usar la sección <strong>Educadores</strong>: temas de filosofía, fichas de fuentes y presentaciones para tus alumnos.
        </p>
        <blockquote className="border-l-2 border-accent pl-3 text-[15px] italic text-muted">
          «Contemplar y dar a otros lo contemplado».
          <span className="mt-1 block text-[12px] not-italic">Santo Tomás de Aquino, Suma Teológica II-II, q. 188, a. 6</span>
        </blockquote>
        <p className="text-[13px] text-muted">Es material en revisión, todavía no verificado: si ves un error, avísanos desde cada ficha.</p>
        <div className="flex flex-col gap-2 sm:flex-row-reverse">
          <Link href="/educadores/" className="btn btn-primary flex-1 justify-center" onClick={close}>
            Ver el material
          </Link>
          <button type="button" className="btn flex-1" onClick={close}>
            Ahora no
          </button>
        </div>
      </div>
    </Modal>
  );
}
