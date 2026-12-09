'use client';
/** Explicación del acceso de educador, formulario de solicitud y estado de la solicitud ya enviada. */
import { useState, type FormEvent } from 'react';
import { useQuery, useQueryClient } from '@tanstack/react-query';
import { Banner, Loading } from '@/components/ui';
import { Field, SubmitButton } from '@/components/account/forms';
import { errorMessage } from '@/lib/account/api';
import { useAccount } from '@/lib/account/session';
import { educatorApi } from '@/lib/educators/api';

const MAX_REASON = 1000;

export function RequestPanel() {
  const { user } = useAccount();
  const qc = useQueryClient();
  const q = useQuery({ queryKey: ['educator', 'request'], queryFn: educatorApi.request, retry: false });
  const [institution, setInstitution] = useState('');
  const [level, setLevel] = useState('');
  const [reason, setReason] = useState('');
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [resend, setResend] = useState(false);

  const req = q.data?.request ?? null;
  const showForm = !req || (req.status === 'rejected' && resend);

  const submit = async (e: FormEvent) => {
    e.preventDefault();
    if (!institution.trim() || !level.trim() || !reason.trim()) { setError('Rellena la institución, el nivel y el motivo.'); return; }
    setBusy(true);
    setError(null);
    try {
      const { request } = await educatorApi.sendRequest({ institution: institution.trim(), level: level.trim(), reason: reason.trim() });
      qc.setQueryData(['educator', 'request'], { request });
      setResend(false);
    } catch (err) {
      setError(errorMessage(err));
    } finally {
      setBusy(false);
    }
  };

  return (
    <div className="space-y-5">
      <p className="text-[15px] leading-relaxed text-muted">
        Esta sección reúne material de apoyo para quienes enseñan: temas de filosofía y teología, fuentes y presentaciones.
        Es un borrador en revisión y el acceso lo concede el administrador tras una solicitud.
      </p>
      {q.isPending && <Loading>Comprobando tu solicitud…</Loading>}
      {q.isError && <Banner tone="error">{errorMessage(q.error)}</Banner>}
      {req && (
        <section aria-label="Estado de tu solicitud" className="rounded-md border border-line bg-surface p-4 shadow-card" data-testid="request-status">
          {req.status === 'pending' && <Banner tone="info">Tu solicitud está pendiente de revisión. Te avisaremos por correo.</Banner>}
          {req.status === 'approved' && <Banner tone="ok">Solicitud aprobada. Recarga la página para ver el contenido.</Banner>}
          {req.status === 'rejected' && <Banner tone="warn">Tu solicitud no fue aprobada.{req.note ? ` Motivo: ${req.note}` : ''}</Banner>}
          <p className="mt-3 text-[13px] text-muted">{req.institution} · {req.level}</p>
          {req.status === 'rejected' && !resend && <button type="button" className="btn mt-3" onClick={() => setResend(true)}>Enviar otra solicitud</button>}
        </section>
      )}
      {!q.isPending && !q.isError && showForm && (
        user && !user.verified ? (
          <Banner tone="warn">Verifica tu correo para poder enviar la solicitud.</Banner>
        ) : (
          <form onSubmit={submit} className="space-y-4" aria-label="Solicitud de acceso para educadores" data-testid="request-form">
            <Field label="Institución" value={institution} onChange={setInstitution} maxLength={190} autoComplete="organization" />
            <Field label="Nivel o materia que enseñas" value={level} onChange={setLevel} maxLength={60} />
            <label className="block text-[14px] font-medium">
              ¿Para qué quieres el material?
              <textarea className="input mt-1 min-h-[110px] w-full" value={reason} maxLength={MAX_REASON} onChange={(e) => setReason(e.target.value)} />
            </label>
            {error && <Banner tone="error">{error}</Banner>}
            <SubmitButton loading={busy}>Enviar solicitud</SubmitButton>
          </form>
        )
      )}
    </div>
  );
}
