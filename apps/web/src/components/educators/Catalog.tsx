'use client';
import { useState } from 'react';
import { useQuery } from '@tanstack/react-query';
import { Banner, EmptyState, ListGroup, ListRow, Loading, Tabs } from '@/components/ui';
import { errorMessage } from '@/lib/account/api';
import { loadCatalogCached } from '@/lib/educators/load';
import { KIND_LABEL, type ItemKind } from '@/lib/educators/types';

const KINDS: ItemKind[] = ['topic', 'source', 'slides'];

export function Catalog() {
  const [kind, setKind] = useState<ItemKind>('topic');
  const q = useQuery({ queryKey: ['educator', 'catalog'], queryFn: loadCatalogCached, retry: false });
  if (q.isPending) return <Loading>Cargando el catálogo…</Loading>;
  if (q.isError) return <Banner tone="error">{errorMessage(q.error)}</Banner>;
  const items = q.data.data.filter((i) => i.kind === kind);
  return (
    <div>
      <Banner tone="warn" className="mb-4">Material en revisión, no verificado.</Banner>
      {q.data.fromCache && <Banner className="mb-4">Sin conexión: se muestra la última copia guardada en este dispositivo.</Banner>}
      <Tabs
        label="Tipo de material"
        value={kind}
        onChange={setKind}
        fill
        className="mb-4"
        options={KINDS.map((k) => ({ value: k, label: KIND_LABEL[k] }))}
      />
      {items.length === 0 ? (
        <EmptyState title="Todavía no hay nada aquí">Cuando se publique material de este tipo, lo verás en esta lista.</EmptyState>
      ) : (
        <ListGroup>
          {items.map((i) => (
            <ListRow key={i.id} title={i.title} detail={i.summary} href={`/educadores/item/?id=${encodeURIComponent(i.id)}`} />
          ))}
        </ListGroup>
      )}
    </div>
  );
}
