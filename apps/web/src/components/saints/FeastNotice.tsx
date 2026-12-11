'use client';
/** «Avisarme en las fiestas de mis santos», sin pasar por Ajustes. Solo activa este aviso: los demás siguen como estaban. */
import Link from 'next/link';
import { useState } from 'react';
import { useNotifications } from '@/hooks/useNotifications';
import { isTime } from '@/lib/daily/date';
import { Modal } from '../Modal';
import { Banner, Toggle } from '../ui';

export function FeastNotice() {
  const { settings: s, update, native, perm, enable, active } = useNotifications();
  const [explain, setExplain] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const on = active && s.notifyCompanions;

  const change = (v: boolean) => {
    setError(null);
    if (!v) return update({ notifyCompanions: false });
    if (active) return update({ notifyCompanions: true });
    setExplain(true);
  };
  const accept = async () => {
    setExplain(false);
    // Si no tenía avisos, se enciende solo este: el versículo diario no llega sin pedirlo.
    setError(await enable({ notifyCompanions: true, ...(s.notifyEnabled ? {} : { notifyVerse: false }) }));
  };

  return (
    <div className="card mt-3" data-testid="feast-notice">
      <Toggle label="Avisarme en sus fiestas" detail={native ? 'Un aviso discreto el día de cada santo tuyo' : 'En el navegador llega solo con Lux abierta; en la app de Android, siempre'} checked={on} onChange={change} />
      {on && (
        <div className="mt-2 border-t border-line pt-2">
          <Toggle label="También la víspera" detail="Para prepararte con una de sus oraciones" checked={s.notifyCompanionsEve} onChange={(v) => update({ notifyCompanionsEve: v })} />
          <label className="flex min-h-[48px] items-center justify-between gap-3 text-[15px]">
            Hora del aviso
            <input type="time" className="input !w-auto" value={s.notifyCompanionsTime} onChange={(e) => isTime(e.target.value) && update({ notifyCompanionsTime: e.target.value })} />
          </label>
          <p className="text-[13px] text-muted">El aviso nunca dice por qué elegiste al santo. <Link href="/ajustes/#notificaciones" className="text-accent">Todos los avisos</Link></p>
        </div>
      )}
      {perm === 'denied' && !error && s.notifyCompanions && <Banner tone="warn" className="mt-3">El sistema tiene bloqueadas las notificaciones de Lux. Actívalas en los ajustes del sistema.</Banner>}
      {error && <Banner tone="warn" className="mt-3">{error}</Banner>}
      <Modal open={explain} onClose={() => setExplain(false)} title="Avisos de tus santos" variant="dialog">
        <p className="mb-3 text-[15px]">Lux te avisará el día de la fiesta de los santos que elegiste. Se calcula en tu dispositivo y puedes quitarlo cuando quieras.</p>
        <p className="mb-5 text-[14px] text-muted">{native ? 'Android te pedirá permiso para mostrar notificaciones.' : 'Tu navegador te pedirá permiso. En la web solo llegan con Lux abierta.'}</p>
        <div className="flex flex-wrap gap-2">
          <button type="button" className="btn btn-primary" data-autofocus onClick={() => void accept()}>Continuar</button>
          <button type="button" className="btn" onClick={() => setExplain(false)}>Ahora no</button>
        </div>
      </Modal>
    </div>
  );
}
