'use client';
/** Avisos de los aniversarios, sin pasar por Ajustes. Solo activa este aviso: los demás siguen como estaban. */
import Link from 'next/link';
import { useState } from 'react';
import { useNotifications } from '@/hooks/useNotifications';
import { isTime } from '@/lib/daily/date';
import { Modal } from '../Modal';
import { Banner, Toggle } from '../ui';

export function MemorialNotice() {
  const { settings: s, update, native, perm, enable, active } = useNotifications();
  const [explain, setExplain] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const on = active && s.notifyMemorials;

  const change = (v: boolean) => {
    setError(null);
    if (!v) return update({ notifyMemorials: false });
    if (active) return update({ notifyMemorials: true });
    setExplain(true);
  };
  const accept = async () => {
    setExplain(false);
    // Si no tenía avisos, se enciende solo este: el versículo diario no llega sin pedirlo.
    setError(await enable({ notifyMemorials: true, ...(s.notifyEnabled ? {} : { notifyVerse: false }) }));
  };

  return (
    <div className="card" data-testid="memorial-notice">
      <Toggle label="Avisarme en los aniversarios" detail={native ? 'Un aviso discreto el día de su partida' : 'En el navegador llega solo con Lux abierta; en la app de Android, siempre'} checked={on} onChange={change} />
      {on && (
        <div className="mt-2 border-t border-line pt-2">
          <Toggle label="También la víspera" detail="Para preparar una oración o una Misa" checked={s.notifyMemorialsEve} onChange={(v) => update({ notifyMemorialsEve: v })} />
          <Toggle label="Decir el nombre en el aviso" detail="Se lee también con la pantalla bloqueada" checked={s.notifyMemorialsNames} onChange={(v) => update({ notifyMemorialsNames: v })} />
          <label className="flex min-h-[48px] items-center justify-between gap-3 px-4 text-[15px]">
            Hora del aviso
            <input type="time" className="input !w-auto" value={s.notifyMemorialsTime} onChange={(e) => isTime(e.target.value) && update({ notifyMemorialsTime: e.target.value })} />
          </label>
          <p className="px-4 text-[13px] text-muted">El aviso nunca dice el parentesco ni tu nota. <Link href="/ajustes/#notificaciones" className="text-accent">Todos los avisos</Link></p>
        </div>
      )}
      {perm === 'denied' && !error && s.notifyMemorials && <Banner tone="warn" className="mt-3">El sistema tiene bloqueadas las notificaciones de Lux. Actívalas en los ajustes del sistema.</Banner>}
      {error && <Banner tone="warn" className="mt-3">{error}</Banner>}
      <Modal open={explain} onClose={() => setExplain(false)} title="Avisos de los aniversarios" variant="dialog">
        <p className="mb-3 text-[15px]">Lux te avisará el día del aniversario de quienes encomiendas. Se calcula en tu dispositivo y puedes quitarlo cuando quieras. Por defecto, el aviso no dice el nombre.</p>
        <p className="mb-5 text-[14px] text-muted">{native ? 'Android te pedirá permiso para mostrar notificaciones.' : 'Tu navegador te pedirá permiso. En la web solo llegan con Lux abierta.'}</p>
        <div className="flex flex-wrap gap-2">
          <button type="button" className="btn btn-primary" data-autofocus onClick={() => void accept()}>Continuar</button>
          <button type="button" className="btn" onClick={() => setExplain(false)}>Ahora no</button>
        </div>
      </Modal>
    </div>
  );
}
