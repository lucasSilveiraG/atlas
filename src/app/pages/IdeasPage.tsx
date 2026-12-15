import { useLiveQuery } from 'dexie-react-hooks';
import { useEffect, useMemo, useState } from 'react';
import { Link, useNavigate, useSearchParams } from 'react-router';
import { MediaPicker } from '../../components/MediaPicker';
import { RecordPicker } from '../../components/RecordPicker';
import { Button, IconButton } from '../../components/ui/Button';
import { AutoInput, FieldWrap, TagInput } from '../../components/ui/Field';
import { Icon } from '../../components/ui/Icon';
import { EmptyState, MediaImage, Spinner } from '../../components/ui/Misc';
import { Modal } from '../../components/ui/Modal';
import { db } from '../../database/db';
import { useU } from '../../hooks/useUniverse';
import { IDEA_STATUS } from '../../modules/registry/labels';
import { RECORD_MODULES } from '../../modules/registry/modules';
import { convertIdeaToRecord, createIdea, deleteIdea, updateIdea } from '../../services/ideaService';
import { allTypes } from '../../services/typeService';
import { confirmAction, errorToast, toast, useUI } from '../../stores/uiStore';
import type { Idea, IdeaStatus } from '../../types';
import { normalize, timeAgo, truncate } from '../../utils/text';

export function IdeasPage() {
  const { universe } = useU();
  const [params, setParams] = useSearchParams();
  const focus = params.get('focus');
  const ideas = useLiveQuery(() => db.ideas.where('universeId').equals(universe.id).reverse().sortBy('createdAt'), [universe.id]);
  const [status, setStatus] = useState<IdeaStatus | 'open' | ''>('open');
  const [q, setQ] = useState('');
  const [tag, setTag] = useState('');
  const [text, setText] = useState('');
  const setQuickIdeaOpen = useUI((s) => s.setQuickIdeaOpen);

  const allTags = useMemo(() => [...new Set((ideas ?? []).flatMap((i) => i.tags))].sort(), [ideas]);
  const list = useMemo(() => {
    const t = normalize(q);
    return (ideas ?? []).filter(
      (i) =>
        (status === '' || (status === 'open' ? i.status === 'new' || i.status === 'development' || i.status === 'approved' : i.status === status)) &&
        (!tag || i.tags.includes(tag)) &&
        (!t || normalize(`${i.title} ${i.text} ${i.notes}`).includes(t)),
    );
  }, [ideas, status, q, tag]);
  const focused = ideas?.find((i) => i.id === focus);

  if (!ideas) return <Spinner />;
  const add = async () => {
    if (!text.trim()) return;
    await createIdea({ universeId: universe.id, text: text.trim() }).catch(errorToast);
    setText('');
  };
  return (
    <div className="page-enter mx-auto max-w-6xl px-4 py-6 sm:px-6">
      <header className="mb-5 flex flex-wrap items-end gap-3">
        <div className="flex-1">
          <h1 className="font-display text-3xl font-semibold">Ideias e anotações</h1>
          <p className="mt-1 text-sm text-muted">
            Caixa de entrada de ideias soltas. Quando uma amadurecer, transforme-a em registro. Atalho em qualquer tela: <kbd className="rounded border border-line px-1 text-xs">Ctrl+I</kbd>.
          </p>
        </div>
        <Button variant="secondary" icon="maximize" onClick={() => setQuickIdeaOpen(true)}>
          Ideia detalhada
        </Button>
      </header>
      <div className="surface-card mb-5 flex gap-2 p-3">
        <input className="field flex-1" placeholder="Anote uma ideia e pressione Enter…" value={text} onChange={(e) => setText(e.target.value)} onKeyDown={(e) => e.key === 'Enter' && add()} aria-label="Nova ideia" />
        <Button variant="primary" icon="plus" onClick={add} disabled={!text.trim()}>
          Anotar
        </Button>
      </div>
      <div className="mb-4 flex flex-wrap gap-2">
        <input className="field w-56" placeholder="Filtrar…" value={q} onChange={(e) => setQ(e.target.value)} aria-label="Filtrar ideias" />
        <select className="field w-auto" value={status} onChange={(e) => setStatus(e.target.value as IdeaStatus)} aria-label="Status">
          <option value="open">Em aberto</option>
          <option value="">Todas</option>
          {Object.entries(IDEA_STATUS).map(([k, v]) => (
            <option key={k} value={k}>
              {v.label}
            </option>
          ))}
        </select>
        {allTags.length > 0 && (
          <select className="field w-auto" value={tag} onChange={(e) => setTag(e.target.value)} aria-label="Tag">
            <option value="">Todas as tags</option>
            {allTags.map((t) => (
              <option key={t}>{t}</option>
            ))}
          </select>
        )}
        <span className="ml-auto self-center text-sm text-muted">{list.length} ideias</span>
      </div>
      {list.length === 0 ? (
        <EmptyState icon="lightbulb" title={ideas.length ? 'Nenhuma ideia com estes filtros' : 'Sua caixa de ideias está vazia'} text="Fragmentos, perguntas, “e se…?”: tudo cabe aqui. Nada precisa estar pronto." />
      ) : (
        <div className="columns-1 gap-4 sm:columns-2 lg:columns-3">
          {list.map((i, n) => (
            <IdeaCard key={i.id} idea={i} delay={n} onOpen={() => setParams({ focus: i.id })} />
          ))}
        </div>
      )}
      {focused && <IdeaModal idea={focused} onClose={() => setParams({})} />}
    </div>
  );
}

function IdeaCard({ idea, onOpen, delay }: { idea: Idea; onOpen: () => void; delay: number }) {
  const s = IDEA_STATUS[idea.status];
  return (
    <button onClick={onOpen} className="surface-card lift mb-4 block w-full animate-fade-up break-inside-avoid overflow-hidden text-left" style={{ animationDelay: `${Math.min(delay, 12) * 25}ms` }}>
      {idea.mediaIds[0] && <MediaImage id={idea.mediaIds[0]} thumb className="max-h-40 w-full object-cover" />}
      <div className="p-4">
        {idea.title && <div className="mb-1 font-display text-lg font-semibold">{idea.title}</div>}
        <p className="text-sm whitespace-pre-line text-muted">{truncate(idea.text, 280)}</p>
        <div className="mt-3 flex flex-wrap items-center gap-1.5 text-xs">
          <span className="rounded-full px-2 py-0.5" style={{ background: `color-mix(in srgb, ${s.color} 18%, transparent)`, color: s.color }}>
            {s.label}
          </span>
          {idea.tags.map((t) => (
            <span key={t} className="rounded-full bg-surface-2 px-2 py-0.5 text-muted">
              #{t}
            </span>
          ))}
          <span className="ml-auto text-faint">{timeAgo(idea.createdAt)}</span>
        </div>
      </div>
    </button>
  );
}

function IdeaModal({ idea, onClose }: { idea: Idea; onClose: () => void }) {
  const { universe, types } = useU();
  const navigate = useNavigate();
  const [linking, setLinking] = useState(false);
  const [pickingMedia, setPickingMedia] = useState(false);
  const [converting, setConverting] = useState(false);
  const related = useLiveQuery(() => db.records.bulkGet(idea.relatedRecordIds), [idea.relatedRecordIds.join()]);
  const up = (patch: Partial<Idea>) => updateIdea(idea.id, patch).catch(errorToast);
  return (
    <Modal
      open
      onClose={onClose}
      side
      title="Ideia"
      footer={
        <>
          <Button
            variant="danger"
            icon="trash"
            className="mr-auto"
            onClick={async () => {
              if (!(await confirmAction({ title: 'Excluir esta ideia?', message: idea.convertedRecordId ? 'O registro criado a partir dela continua existindo.' : 'Esta ação não pode ser desfeita. Considere “Descartada” ou “Arquivada” para guardar o histórico.', danger: true, confirmLabel: 'Excluir' }))) return;
              await deleteIdea(idea.id);
              onClose();
            }}
          >
            Excluir
          </Button>
          {idea.convertedRecordId ? (
            <Button variant="primary" iconRight="arrow-right" onClick={() => navigate(`/u/${universe.id}/r/${idea.convertedRecordId}`)}>
              Abrir registro criado
            </Button>
          ) : (
            <Button variant="primary" icon="sparkles" onClick={() => setConverting(true)}>
              Transformar em registro
            </Button>
          )}
        </>
      }
    >
      <div className="space-y-4">
        <FieldWrap label="Título" htmlFor="idea-title">
          <AutoInput id="idea-title" value={idea.title} onCommit={(title) => up({ title })} placeholder="Opcional" />
        </FieldWrap>
        <FieldWrap label="Ideia" htmlFor="idea-text">
          <AutoInput id="idea-text" multiline value={idea.text} onCommit={(text) => up({ text })} />
        </FieldWrap>
        <div className="grid grid-cols-2 gap-3">
          <FieldWrap label="Status">
            <select className="field" value={idea.status} onChange={(e) => up({ status: e.target.value as IdeaStatus })}>
              {Object.entries(IDEA_STATUS).map(([k, v]) => (
                <option key={k} value={k}>
                  {v.label}
                </option>
              ))}
            </select>
          </FieldWrap>
          <FieldWrap label="Tipo sugerido">
            <select className="field" value={idea.suggestedTypeId ?? ''} onChange={(e) => up({ suggestedTypeId: e.target.value || undefined })}>
              <option value="">—</option>
              {allTypes(types).map((t) => (
                <option key={t.id} value={t.id}>
                  {t.label}
                </option>
              ))}
            </select>
          </FieldWrap>
        </div>
        <FieldWrap label="Tags">
          <TagInput value={idea.tags} onChange={(tags) => up({ tags })} />
        </FieldWrap>
        <FieldWrap label="Registros relacionados">
          <div className="flex flex-wrap gap-1.5">
            {(related ?? []).map((r, i) =>
              r ? (
                <span key={r.id} className="inline-flex items-center gap-1 rounded-full border border-line px-2 py-0.5 text-sm">
                  <Link to={`/u/${universe.id}/r/${r.id}`} className="hover:text-accent">
                    {r.name}
                  </Link>
                  <button aria-label={`Remover ${r.name}`} onClick={() => up({ relatedRecordIds: idea.relatedRecordIds.filter((_, j) => j !== i) })} className="text-faint hover:text-danger">
                    <Icon name="x" size={12} />
                  </button>
                </span>
              ) : null,
            )}
            <Button size="sm" variant="ghost" icon="link" onClick={() => setLinking(true)}>
              Vincular
            </Button>
          </div>
        </FieldWrap>
        <FieldWrap label="Imagens de referência">
          <div className="flex flex-wrap gap-2">
            {idea.mediaIds.map((m) => (
              <div key={m} className="group relative h-20 w-20 overflow-hidden rounded-lg border border-line">
                <MediaImage id={m} thumb className="h-full w-full object-cover" />
                <IconButton label="Remover imagem" className="absolute top-1 right-1 h-6 w-6 bg-bg/80" onClick={() => up({ mediaIds: idea.mediaIds.filter((x) => x !== m) })}>
                  <Icon name="x" size={12} />
                </IconButton>
              </div>
            ))}
            <button onClick={() => setPickingMedia(true)} className="flex h-20 w-20 items-center justify-center rounded-lg border border-dashed border-line-strong text-faint hover:border-accent hover:text-accent" aria-label="Adicionar imagem">
              <Icon name="plus" />
            </button>
          </div>
        </FieldWrap>
        <FieldWrap label="Notas" htmlFor="idea-notes">
          <AutoInput id="idea-notes" multiline value={idea.notes} onCommit={(notes) => up({ notes })} />
        </FieldWrap>
        <p className="text-xs text-faint">Criada {timeAgo(idea.createdAt)} · atualizada {timeAgo(idea.updatedAt)}</p>
      </div>
      <RecordPicker
        open={linking}
        onClose={() => setLinking(false)}
        excludeIds={idea.relatedRecordIds}
        onPick={(r) => {
          up({ relatedRecordIds: [...idea.relatedRecordIds, r.id] });
          setLinking(false);
        }}
      />
      <MediaPicker
        open={pickingMedia}
        multiple
        onClose={() => setPickingMedia(false)}
        onPick={(ids) => {
          up({ mediaIds: [...new Set([...idea.mediaIds, ...ids])] });
          setPickingMedia(false);
        }}
      />
      <ConvertModal open={converting} onClose={() => setConverting(false)} idea={idea} />
    </Modal>
  );
}

function ConvertModal({ open, onClose, idea }: { open: boolean; onClose: () => void; idea: Idea }) {
  const { universe, types } = useU();
  const navigate = useNavigate();
  const all = allTypes(types);
  const [typeId, setTypeId] = useState(idea.suggestedTypeId ?? 'character');
  const [name, setName] = useState(idea.title || idea.text.split('\n')[0].slice(0, 80));
  useEffect(() => {
    if (open) setName(idea.title || idea.text.split('\n')[0].slice(0, 80));
  }, [open, idea.title, idea.text]);
  return (
    <Modal
      open={open}
      onClose={onClose}
      size="sm"
      title="Transformar em registro"
      description="O texto, as tags, as imagens e os vínculos passam para o novo registro. A ideia fica guardada como “Incorporada”."
      footer={
        <>
          <Button variant="ghost" onClick={onClose}>
            Cancelar
          </Button>
          <Button
            variant="primary"
            disabled={!name.trim()}
            onClick={async () => {
              try {
                const r = await convertIdeaToRecord(idea.id, typeId, universe.id, name);
                toast('Registro criado a partir da ideia.');
                navigate(`/u/${universe.id}/r/${r.id}`);
              } catch (e) {
                errorToast(e);
              }
            }}
          >
            Criar registro
          </Button>
        </>
      }
    >
      <div className="space-y-4">
        <FieldWrap label="Nome" htmlFor="conv-name">
          <input id="conv-name" className="field" value={name} onChange={(e) => setName(e.target.value)} />
        </FieldWrap>
        <FieldWrap label="Tipo de registro">
          <select className="field" value={typeId} onChange={(e) => setTypeId(e.target.value)}>
            {RECORD_MODULES.map((m) => (
              <optgroup key={m.id} label={m.label}>
                {all
                  .filter((t) => t.moduleId === m.id)
                  .map((t) => (
                    <option key={t.id} value={t.id}>
                      {t.label}
                    </option>
                  ))}
              </optgroup>
            ))}
          </select>
        </FieldWrap>
      </div>
    </Modal>
  );
}
