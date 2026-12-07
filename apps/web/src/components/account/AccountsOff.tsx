'use client';
import Link from 'next/link';
import { PageHeader } from '@/components/ui';

/** Lo que se ve en una pantalla de cuenta cuando esta versión de la app no tiene cuentas (modo `off`). */
export function AccountsOff({ title }: { title: string }) {
  return (
    <div className="mx-auto max-w-md">
      <PageHeader title={title} back={true} />
      <p className="rounded-md border border-line bg-surface p-4 text-[15px] leading-relaxed text-muted shadow-card">
        Esta versión de Lux guarda todo en tu dispositivo y no usa cuentas.
      </p>
      <Link href="/" className="btn mt-4 w-full">Ir al inicio</Link>
    </div>
  );
}
