'use client';
/** Confirmación de una acción de administración: pide la contraseña (reautenticación) y, si procede, una nota. */
import { useState, type FormEvent, type ReactNode } from 'react';
import { Modal } from '@/components/Modal';
import { Banner } from '@/components/ui';
import { PasswordField, SubmitButton } from '@/components/account/forms';
import { errorMessage } from '@/lib/account/api';

export function ConfirmAction({ open, title, children, confirmLabel, withNote, noteLabel = 'Nota (opcional)', onConfirm, onClose }: {
  open: boolean;
  title: string;
  children?: ReactNode;
  confirmLabel: string;
  withNote?: boolean;
  noteLabel?: string;
  onConfirm: (password: string, note: string) => Promise<void>;
  onClose: () => void;
}) {
  const [password, setPassword] = useState('');
  const [note, setNote] = useState('');
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string | null>(null);

  const close = () => {
    setPassword('');
    setNote('');
    setError(null);
    onClose();
  };
  const submit = async (e: FormEvent) => {
    e.preventDefault();
    if (!password) { setError('Escribe tu contraseña para confirmar.'); return; }
    setBusy(true);
    setError(null);
    try {
      await onConfirm(password, note.trim());
      setPassword('');
      setNote('');
      onClose();
    } catch (err) {
      setError(errorMessage(err));
    } finally {
      setBusy(false);
    }
  };

  return (
    <Modal open={open} onClose={close} title={title} variant="dialog">
      <form onSubmit={submit} className="space-y-4" data-testid="confirm-action">
        {children && <div className="text-[15px] leading-relaxed text-muted">{children}</div>}
        {withNote && (
          <label className="block text-[14px] font-medium">
            {noteLabel}
            <textarea className="input mt-1 min-h-[88px] w-full" value={note} maxLength={500} onChange={(e) => setNote(e.target.value)} />
          </label>
        )}
        <PasswordField label="Tu contraseña" value={password} onChange={setPassword} autoComplete="current-password" data-autofocus />
        {error && <Banner tone="error">{error}</Banner>}
        <SubmitButton loading={busy}>{confirmLabel}</SubmitButton>
      </form>
    </Modal>
  );
}
