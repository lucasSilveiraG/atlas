import { useLiveQuery } from 'dexie-react-hooks';
import { Upload } from 'lucide-react';
import { useRef, useState } from 'react';
import { db } from '../database/db';
import { useU } from '../hooks/useUniverse';
import { addMedia } from '../services/mediaService';
import { errorToast } from '../stores/uiStore';
import { normalize } from '../utils/text';
import { Button } from './ui/Button';
import { MediaImage } from './ui/Misc';
import { Modal } from './ui/Modal';

/**
 * Escolhe uma imagem da biblioteca (sem duplicar o arquivo) ou envia uma nova.
 * A mesma mídia pode ser usada por vários registros.
 */
export function MediaPicker({ open, onClose, onPick, multiple, title = 'Escolher imagem' }: { open: boolean; onClose: () => void; onPick: (ids: string[]) => void; multiple?: boolean; title?: string }) {
  const { universe } = useU();
  const media = useLiveQuery(() => (open ? db.media.where('universeId').equals(universe.id).filter((m) => m.mime.startsWith('image/')).reverse().sortBy('createdAt') : []), [open, universe.id]);
  const [sel, setSel] = useState<string[]>([]);
  const [q, setQ] = useState('');
  const [busy, setBusy] = useState(false);
  const input = useRef<HTMLInputElement>(null);
  const upload = async (files: FileList) => {
    setBusy(true);
    try {
      const ids: string[] = [];
      for (const f of Array.from(files)) ids.push((await addMedia(universe.id, f)).id);
      if (!multiple) {
        onPick(ids.slice(0, 1));
        onClose();
      } else setSel((s) => [...s, ...ids]);
    } catch (e) {
      errorToast(e);
    } finally {
      setBusy(false);
    }
  };
  const list = (media ?? []).filter((m) => !q || normalize(m.name + ' ' + m.tags.join(' ')).includes(normalize(q)));
  return (
    <Modal
      open={open}
      onClose={() => {
        setSel([]);
        onClose();
      }}
      title={title}
      size="lg"
      footer={
        multiple ? (
          <>
            <Button variant="ghost" onClick={onClose}>
              Cancelar
            </Button>
            <Button
              variant="primary"
              disabled={!sel.length}
              onClick={() => {
                onPick(sel);
                setSel([]);
                onClose();
              }}
            >
              Adicionar {sel.length || ''}
            </Button>
          </>
        ) : undefined
      }
    >
      <div className="mb-3 flex gap-2">
        <input className="field" placeholder="Filtrar imagens…" value={q} onChange={(e) => setQ(e.target.value)} />
        <Button icon="upload" disabled={busy} onClick={() => input.current?.click()}>
          Enviar
        </Button>
        <input ref={input} type="file" accept="image/*" multiple={multiple} hidden onChange={(e) => e.target.files?.length && upload(e.target.files)} />
      </div>
      {list.length === 0 ? (
        <button onClick={() => input.current?.click()} className="flex w-full flex-col items-center gap-2 rounded-xl border border-dashed border-line py-12 text-sm text-muted hover:border-accent hover:text-accent">
          <Upload size={22} /> Nenhuma imagem na biblioteca. Clique para enviar.
        </button>
      ) : (
        <div className="grid grid-cols-3 gap-2 sm:grid-cols-5">
          {list.map((m) => {
            const on = sel.includes(m.id);
            return (
              <button
                key={m.id}
                title={m.name}
                onClick={() => {
                  if (!multiple) {
                    onPick([m.id]);
                    onClose();
                  } else setSel(on ? sel.filter((x) => x !== m.id) : [...sel, m.id]);
                }}
                className={`relative aspect-square overflow-hidden rounded-lg border-2 transition-all ${on ? 'border-accent' : 'border-transparent hover:border-line-strong'}`}
              >
                <MediaImage id={m.id} thumb className="h-full w-full object-cover" />
                {on && <span className="absolute top-1 right-1 rounded-full bg-accent px-1.5 text-xs text-accent-ink">✓</span>}
              </button>
            );
          })}
        </div>
      )}
    </Modal>
  );
}
