import { useLiveQuery } from 'dexie-react-hooks';
import { useEffect, useMemo, useRef, useState } from 'react';
import { useSearchParams } from 'react-router';
import { Button } from '../../components/ui/Button';
import { AutoInput, FieldWrap, TagInput } from '../../components/ui/Field';
import { Icon } from '../../components/ui/Icon';
import { EmptyState, MediaImage, Spinner, useMediaUrl } from '../../components/ui/Misc';
import { Modal } from '../../components/ui/Modal';
import { db } from '../../database/db';
import { useU } from '../../hooks/useUniverse';
import { downloadBlob } from '../../services/exportService';
import { ACCEPTED_MEDIA, addMedia, deleteMedia, mediaKind, mediaUsage, updateMedia } from '../../services/mediaService';
import { confirmAction, errorToast, toast } from '../../stores/uiStore';
import type { MediaAsset } from '../../types';
import { formatBytes, formatDateTime, normalize } from '../../utils/text';

const KIND_ICON = { image: 'image', pdf: 'file-text', audio: 'music', text: 'file-text', other: 'file' } as const;

export function MediaPage() {
  const { universe } = useU();
  const [params, setParams] = useSearchParams();
  const focus = params.get('focus');
  const fileRef = useRef<HTMLInputElement>(null);
  const [folder, setFolder] = useState('');
  const [q, setQ] = useState('');
  const [kind, setKind] = useState('');
  const [busy, setBusy] = useState(false);
  const [dragOver, setDragOver] = useState(false);
  // Carrega só metadados para a grade (blobs ficam no IndexedDB até serem exibidos)
  const media = useLiveQuery(() => db.media.where('universeId').equals(universe.id).reverse().sortBy('createdAt'), [universe.id]);
  const folders = useMemo(() => [...new Set((media ?? []).map((m) => m.folder || 'Geral'))].sort(), [media]);
  const list = useMemo(() => {
    const t = normalize(q);
    return (media ?? []).filter((m) => (!folder || m.folder === folder) && (!kind || mediaKind(m.mime) === kind) && (!t || normalize(`${m.name} ${m.description} ${m.tags.join(' ')} ${m.credits}`).includes(t)));
  }, [media, folder, q, kind]);
  const total = (media ?? []).reduce((s, m) => s + m.size, 0);
  const focused = media?.find((m) => m.id === focus);

  const upload = async (files: FileList | File[]) => {
    setBusy(true);
    let added = 0;
    let dup = 0;
    const before = new Set((media ?? []).map((m) => m.id));
    for (const f of Array.from(files)) {
      try {
        const m = await addMedia(universe.id, f, { folder: folder || 'Geral' });
        if (before.has(m.id)) dup++;
        else {
          added++;
          before.add(m.id);
        }
      } catch (e) {
        errorToast(e);
      }
    }
    setBusy(false);
    if (added) toast(`${added} arquivo(s) adicionado(s).`);
    if (dup) toast(`${dup} arquivo(s) já existiam na biblioteca e foram reaproveitados.`, 'info');
  };

  if (!media) return <Spinner />;
  return (
    <div
      className="page-enter mx-auto max-w-7xl px-4 py-6 sm:px-6"
      onDragOver={(e) => {
        e.preventDefault();
        setDragOver(true);
      }}
      onDragLeave={() => setDragOver(false)}
      onDrop={(e) => {
        e.preventDefault();
        setDragOver(false);
        if (e.dataTransfer.files.length) upload(e.dataTransfer.files);
      }}
    >
      <header className="mb-5 flex flex-wrap items-end gap-3">
        <div className="flex-1">
          <h1 className="font-display text-3xl font-semibold">Biblioteca de mídia</h1>
          <p className="mt-1 text-sm text-muted">
            Imagens, PDFs, áudios e textos de referência, guardados neste navegador. Um mesmo arquivo pode ser usado em várias fichas sem ser duplicado. {media.length} arquivos · {formatBytes(total)}.
          </p>
        </div>
        <Button variant="primary" icon="upload" disabled={busy} onClick={() => fileRef.current?.click()}>
          {busy ? 'Enviando…' : 'Adicionar arquivos'}
        </Button>
        <input ref={fileRef} type="file" multiple accept={ACCEPTED_MEDIA} hidden onChange={(e) => e.target.files && upload(e.target.files).then(() => (e.target.value = ''))} />
      </header>
      <div className="mb-4 flex flex-wrap gap-2">
        <input className="field w-56" placeholder="Buscar por nome, tag, crédito…" value={q} onChange={(e) => setQ(e.target.value)} aria-label="Buscar mídia" />
        <select className="field w-auto" value={folder} onChange={(e) => setFolder(e.target.value)} aria-label="Pasta">
          <option value="">Todas as pastas</option>
          {folders.map((f) => (
            <option key={f}>{f}</option>
          ))}
        </select>
        <select className="field w-auto" value={kind} onChange={(e) => setKind(e.target.value)} aria-label="Tipo de arquivo">
          <option value="">Todos os tipos</option>
          <option value="image">Imagens</option>
          <option value="pdf">PDF</option>
          <option value="audio">Áudio</option>
          <option value="text">Texto</option>
        </select>
      </div>
      <div className={`rounded-2xl transition-all ${dragOver ? 'outline-2 outline-offset-4 outline-accent outline-dashed' : ''}`}>
        {list.length === 0 ? (
          <EmptyState icon="image" title={media.length ? 'Nada encontrado' : 'Biblioteca vazia'} text="Arraste arquivos para cá ou use “Adicionar arquivos”. Tudo fica salvo localmente, sem enviar nada para a internet." />
        ) : (
          <div className="grid grid-cols-2 gap-3 sm:grid-cols-3 md:grid-cols-4 lg:grid-cols-6">
            {list.map((m, i) => (
              <button key={m.id} onClick={() => setParams({ focus: m.id })} className="surface-card lift group animate-fade-up overflow-hidden text-left" style={{ animationDelay: `${Math.min(i, 18) * 20}ms` }}>
                <div className="flex aspect-square items-center justify-center bg-surface-2">
                  {mediaKind(m.mime) === 'image' ? <MediaImage id={m.id} thumb className="h-full w-full object-cover" alt={m.description || m.name} /> : <Icon name={KIND_ICON[mediaKind(m.mime)]} size={36} className="text-accent/70" />}
                </div>
                <div className="p-2">
                  <div className="truncate text-xs font-medium">{m.name}</div>
                  <div className="text-[10px] text-faint">
                    {m.folder} · {formatBytes(m.size)}
                  </div>
                </div>
              </button>
            ))}
          </div>
        )}
      </div>
      {focused && <MediaModal m={focused} folders={folders} onClose={() => setParams({})} />}
    </div>
  );
}

function MediaModal({ m, folders, onClose }: { m: MediaAsset; folders: string[]; onClose: () => void }) {
  const { universe } = useU();
  const url = useMediaUrl(m.id);
  const usage = useLiveQuery(() => mediaUsage(m.id, universe.id), [m.id, universe.id]);
  const kind = mediaKind(m.mime);
  const up = (patch: Partial<MediaAsset>) => updateMedia(m.id, patch).catch(errorToast);
  return (
    <Modal
      open
      onClose={onClose}
      size="xl"
      title={m.name}
      footer={
        <>
          <Button
            variant="danger"
            icon="trash"
            className="mr-auto"
            onClick={async () => {
              const uses = usage ?? [];
              const ok = await confirmAction({
                title: `Excluir "${m.name}"?`,
                message: uses.length ? `Este arquivo é usado em: ${uses.join('; ')}. Essas referências serão removidas. Esta ação não pode ser desfeita.` : 'Este arquivo não está em uso. Esta ação não pode ser desfeita.',
                danger: true,
                confirmLabel: 'Excluir arquivo',
              });
              if (!ok) return;
              await deleteMedia(m.id);
              onClose();
            }}
          >
            Excluir
          </Button>
          <Button icon="download" onClick={() => downloadBlob(m.blob, m.name)}>
            Baixar
          </Button>
        </>
      }
    >
      <div className="grid gap-5 md:grid-cols-[1fr_320px]">
        <div className="flex min-h-64 items-center justify-center overflow-hidden rounded-xl bg-surface-2">
          {!url ? (
            <Spinner />
          ) : kind === 'image' ? (
            <img src={url} alt={m.description || m.name} className="max-h-[65vh] object-contain" />
          ) : kind === 'pdf' ? (
            <iframe src={url} title={m.name} className="h-[65vh] w-full" />
          ) : kind === 'audio' ? (
            <audio src={url} controls className="w-full max-w-md" />
          ) : kind === 'text' ? (
            <TextPreview blob={m.blob} />
          ) : (
            <Icon name="file" size={48} className="text-faint" />
          )}
        </div>
        <div className="space-y-3">
          <FieldWrap label="Nome" htmlFor="m-name">
            <AutoInput id="m-name" value={m.name} onCommit={(name) => name.trim() && up({ name: name.trim() })} />
          </FieldWrap>
          <FieldWrap label="Pasta" htmlFor="m-folder">
            <input id="m-folder" list="media-folders" className="field" defaultValue={m.folder} onBlur={(e) => e.target.value.trim() && e.target.value !== m.folder && up({ folder: e.target.value.trim() })} />
            <datalist id="media-folders">
              {folders.map((f) => (
                <option key={f} value={f} />
              ))}
            </datalist>
          </FieldWrap>
          <FieldWrap label="Descrição (também usada como texto alternativo)" htmlFor="m-desc">
            <AutoInput id="m-desc" multiline value={m.description} onCommit={(description) => up({ description })} />
          </FieldWrap>
          <FieldWrap label="Tags">
            <TagInput value={m.tags} onChange={(tags) => up({ tags })} />
          </FieldWrap>
          <div className="grid grid-cols-2 gap-3">
            <FieldWrap label="Créditos" htmlFor="m-credits">
              <AutoInput id="m-credits" value={m.credits} onCommit={(credits) => up({ credits })} placeholder="Autor / licença" />
            </FieldWrap>
            <FieldWrap label="Origem" htmlFor="m-origin">
              <AutoInput id="m-origin" value={m.origin} onCommit={(origin) => up({ origin })} placeholder="Link ou fonte" />
            </FieldWrap>
          </div>
          <div className="text-xs text-faint">
            {m.mime} · {formatBytes(m.size)}
            {m.width ? ` · ${m.width}×${m.height}px` : ''} · {formatDateTime(m.createdAt)}
          </div>
          <div>
            <div className="mb-1 text-xs font-semibold tracking-wide text-muted uppercase">Usado em</div>
            {usage === undefined ? <Spinner /> : usage.length ? <ul className="list-disc space-y-0.5 pl-5 text-sm">{usage.map((u, i) => <li key={i}>{u}</li>)}</ul> : <p className="text-sm text-faint">Nenhum lugar ainda.</p>}
          </div>
        </div>
      </div>
    </Modal>
  );
}

function TextPreview({ blob }: { blob: Blob }) {
  const [text, setText] = useState<string>();
  useEffect(() => {
    let alive = true;
    blob.text().then((t) => alive && setText(t.slice(0, 200_000)));
    return () => {
      alive = false;
    };
  }, [blob]);
  return <pre className="max-h-[65vh] w-full overflow-auto p-4 text-sm whitespace-pre-wrap">{text ?? '…'}</pre>;
}
