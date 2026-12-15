import { useLiveQuery } from 'dexie-react-hooks';
import { Search } from 'lucide-react';
import { useMemo, useState } from 'react';
import { db } from '../database/db';
import { useU } from '../hooks/useUniverse';
import { resolveType } from '../services/typeService';
import type { WorldRecord } from '../types';
import { normalize } from '../utils/text';
import { Button } from './ui/Button';
import { Icon } from './ui/Icon';
import { Modal } from './ui/Modal';

/** Seletor de registros com busca e filtro por tipo. */
export function RecordPicker({
  open,
  onClose,
  onPick,
  title = 'Escolher registro',
  typeIds,
  preferTypeIds,
  excludeIds = [],
  onCreate,
}: {
  open: boolean;
  onClose: () => void;
  onPick: (r: WorldRecord) => void;
  title?: string;
  typeIds?: string[];
  /** Tipos sugeridos aparecem primeiro (sem esconder os demais). */
  preferTypeIds?: string[];
  excludeIds?: string[];
  onCreate?: (name: string) => void;
}) {
  const { universe, types } = useU();
  const [q, setQ] = useState('');
  const records = useLiveQuery(() => (open ? db.records.where('universeId').equals(universe.id).toArray() : []), [open, universe.id]);
  const list = useMemo(() => {
    const t = normalize(q);
    return (records ?? [])
      .filter((r) => !excludeIds.includes(r.id))
      .filter((r) => !typeIds || typeIds.includes(r.typeId))
      .filter((r) => !t || normalize(r.name + ' ' + r.aliases.join(' ')).includes(t))
      .sort((a, b) => {
        const pa = preferTypeIds?.includes(a.typeId) ? 0 : 1;
        const pb = preferTypeIds?.includes(b.typeId) ? 0 : 1;
        return pa - pb || a.name.localeCompare(b.name);
      })
      .slice(0, 100);
  }, [records, q, typeIds, excludeIds, preferTypeIds]);
  return (
    <Modal open={open} onClose={onClose} title={title} size="md">
      <div className="relative mb-3">
        <Search size={15} className="absolute top-1/2 left-3 -translate-y-1/2 text-faint" />
        <input autoFocus className="field pl-9" placeholder="Buscar por nome…" value={q} onChange={(e) => setQ(e.target.value)} aria-label="Buscar registro" />
      </div>
      <div className="max-h-[50vh] space-y-0.5 overflow-y-auto">
        {list.map((r) => {
          const t = resolveType(r.typeId, types);
          return (
            <button
              key={r.id}
              onClick={() => {
                onPick(r);
                setQ('');
              }}
              className="flex w-full items-center gap-3 rounded-lg px-3 py-2 text-left hover:bg-surface-2"
            >
              <Icon name={t.icon} size={16} className="text-accent" />
              <span className="flex-1 truncate text-sm">{r.name}</span>
              <span className="text-xs text-faint">{(r.fields.subtype as string) || t.label}</span>
            </button>
          );
        })}
        {records && list.length === 0 && <p className="py-6 text-center text-sm text-muted">Nenhum registro encontrado.</p>}
      </div>
      {onCreate && q.trim() && (
        <div className="mt-3 border-t border-line pt-3">
          <Button
            size="sm"
            icon="plus"
            onClick={() => {
              onCreate(q.trim());
              setQ('');
            }}
          >
            Criar “{q.trim()}”
          </Button>
        </div>
      )}
    </Modal>
  );
}
