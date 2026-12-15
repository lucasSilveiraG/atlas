import { useLiveQuery } from 'dexie-react-hooks';
import { ChevronRight, ImagePlus, Star, X } from 'lucide-react';
import { useMemo, useState } from 'react';
import { Link, useNavigate, useParams } from 'react-router';
import { makeLinkResolver, Markdown } from '../../components/Markdown';
import { MediaPicker } from '../../components/MediaPicker';
import { RecordPicker } from '../../components/RecordPicker';
import { Timeline } from '../../components/Timeline';
import { Button, IconButton } from '../../components/ui/Button';
import { AutoInput, FictDateInput, FieldWrap, TagInput } from '../../components/ui/Field';
import { Icon } from '../../components/ui/Icon';
import { EmptyState, MediaImage, Menu, Spinner, Tabs } from '../../components/ui/Misc';
import { Modal } from '../../components/ui/Modal';
import { db } from '../../database/db';
import { useRecordTimeline } from '../../hooks/useRecordTimeline';
import { useU } from '../../hooks/useUniverse';
import { CANON_STATUS, RECORD_STATUS } from '../../modules/registry/labels';
import { getModule } from '../../modules/registry/modules';
import { downloadBlob, exportRecordJson, exportRecordMarkdown } from '../../services/exportService';
import { deleteRecord, duplicateRecord, saveAsTemplate, toggleFavorite, updateRecord, wouldCreateCycle } from '../../services/recordService';
import { allTypes, resolveType } from '../../services/typeService';
import { askText, confirmAction, errorToast, toast } from '../../stores/uiStore';
import type { CanonStatus, RecordStatus, WorldRecord } from '../../types';
import { slugify, timeAgo } from '../../utils/text';
import { RecordFields } from './RecordFields';
import { RelationsPanel, useRecordRelations } from './RelationsPanel';
import { VersionsPanel } from './VersionsPanel';

type Tab = 'sheet' | 'relations' | 'gallery' | 'timeline' | 'notes' | 'history';

export function RecordPage() {
  const { rid } = useParams();
  const record = useLiveQuery(async () => (rid ? ((await db.records.get(rid)) ?? null) : null), [rid]);
  if (record === undefined) return <Spinner />;
  if (record === null)
    return (
      <div className="mx-auto max-w-xl p-8">
        <EmptyState icon="circle-help" title="Registro não encontrado" text="Ele pode ter sido excluído." />
      </div>
    );
  return <RecordView key={record.id} record={record} />;
}

function RecordView({ record }: { record: WorldRecord }) {
  const { universe, types, calendar } = useU();
  const navigate = useNavigate();
  const type = resolveType(record.typeId, types);
  const mod = getModule(type.moduleId);
  const [tab, setTab] = useState<Tab>('sheet');
  const [coverPick, setCoverPick] = useState(false);
  const [parentPick, setParentPick] = useState(false);
  const [changeType, setChangeType] = useState(false);
  const [editContent, setEditContent] = useState(!record.content);
  const parent = useLiveQuery(() => (record.parentId ? db.records.get(record.parentId) : undefined), [record.parentId]);
  const children = useLiveQuery(() => db.records.where('parentId').equals(record.id).toArray(), [record.id]) ?? [];
  const rels = useRecordRelations(record.id);
  const allNames = useLiveQuery(() => db.records.where('universeId').equals(universe.id).toArray((rs) => rs.map((r) => ({ id: r.id, name: r.name, aliases: r.aliases }))), [universe.id]);
  const resolver = useMemo(() => makeLinkResolver(allNames ?? []), [allNames]);
  const timeline = useRecordTimeline(tab === 'timeline' ? record : undefined, types, universe.id, record.name);
  const backlinks = useLiveQuery(
    () => db.records.where('universeId').equals(universe.id).filter((r) => r.id !== record.id && r.content.includes(`[[${record.name}]]`)).toArray(),
    [universe.id, record.name, record.id],
  );

  const up = (patch: Partial<WorldRecord>) => updateRecord(record.id, patch).catch(errorToast);

  const actions = [
    { label: record.favorite ? 'Remover dos favoritos' : 'Favoritar', icon: 'star', onClick: () => toggleFavorite(record.id) },
    {
      label: 'Duplicar',
      icon: 'copy',
      onClick: async () => {
        const r = await duplicateRecord(record.id);
        toast('Registro duplicado.');
        navigate(`/u/${universe.id}/r/${r.id}`);
      },
    },
    { label: 'Alterar tipo', icon: 'shapes', onClick: () => setChangeType(true) },
    {
      label: 'Salvar como modelo',
      icon: 'bookmark',
      onClick: async () => {
        const name = await askText({ title: 'Salvar como modelo', label: 'Nome do modelo', initial: `Modelo de ${type.label.toLowerCase()}` });
        if (!name) return;
        await saveAsTemplate(record, name);
        toast('Modelo salvo. Ele aparece ao criar novos registros deste tipo.');
      },
    },
    'sep' as const,
    { label: 'Exportar Markdown', icon: 'file-text', onClick: async () => downloadBlob(await exportRecordMarkdown(record.id), `${slugify(record.name)}.md`) },
    { label: 'Exportar JSON', icon: 'file-json', onClick: async () => downloadBlob(await exportRecordJson(record.id), `${slugify(record.name)}.json`) },
    { label: 'Imprimir / PDF', icon: 'printer', onClick: () => window.open(`#/print/${universe.id}/${record.id}`, '_blank') },
    'sep' as const,
    {
      label: 'Excluir registro',
      icon: 'trash',
      danger: true,
      onClick: async () => {
        const n = rels?.rels.length ?? 0;
        const ok = await confirmAction({
          title: `Excluir "${record.name}"?`,
          message: `O registro, suas ${n} relação(ões) e seu histórico de versões serão excluídos. ${children.length ? `Os ${children.length} registros que pertencem a ele passarão a pertencer a ${parent ? `"${parent.name}"` : 'nenhum'}. ` : ''}Esta ação não pode ser desfeita.`,
          danger: true,
          confirmLabel: 'Excluir',
        });
        if (!ok) return;
        await deleteRecord(record.id);
        toast('Registro excluído.');
        navigate(mod ? `/u/${universe.id}/m/${mod.id}` : `/u/${universe.id}`);
      },
    },
  ];

  return (
    <div className="mx-auto max-w-6xl px-4 pt-4 pb-16 sm:px-6">
      {/* Trilha */}
      <nav aria-label="Trilha" className="mb-3 flex flex-wrap items-center gap-1 text-xs text-faint">
        {mod && (
          <Link to={`/u/${universe.id}/m/${mod.id}`} className="hover:text-accent">
            {mod.label}
          </Link>
        )}
        <AncestorTrail record={record} uid={universe.id} />
      </nav>

      {/* Cabeçalho */}
      <header className="relative mb-6 overflow-hidden rounded-2xl border border-line">
        <div className="relative h-44 sm:h-56">
          <MediaImage id={record.coverMediaId} className="h-full w-full object-cover" fallback={<div className="bg-graticule h-full w-full bg-gradient-to-br from-accent/15 via-surface-2 to-secondary/10" />} />
          <div className="absolute inset-0 bg-gradient-to-t from-bg via-bg/50 to-transparent" />
          <div className="absolute top-3 right-3 flex gap-1.5">
            <Button size="sm" variant="secondary" onClick={() => setCoverPick(true)}>
              <ImagePlus size={15} /> {record.coverMediaId ? 'Trocar capa' : 'Adicionar capa'}
            </Button>
            {record.coverMediaId && (
              <IconButton label="Remover capa" className="bg-surface-2/80" onClick={() => up({ coverMediaId: undefined })}>
                <X size={15} />
              </IconButton>
            )}
          </div>
        </div>
        <div className="relative -mt-16 px-5 pb-5">
          <div className="mb-2 flex flex-wrap items-center gap-2 text-sm text-muted">
            <span className="inline-flex items-center gap-1.5 rounded-full border border-accent/30 bg-surface/80 px-2.5 py-0.5 text-accent backdrop-blur">
              <Icon name={type.icon} size={14} />
              {(record.fields.subtype as string) || type.label}
            </span>
            <select aria-label="Status" value={record.status} onChange={(e) => up({ status: e.target.value as RecordStatus })} className="rounded-full border border-line bg-surface/80 px-2.5 py-0.5 text-xs backdrop-blur" style={{ color: RECORD_STATUS[record.status].color }} title={RECORD_STATUS[record.status].hint}>
              {Object.entries(RECORD_STATUS).map(([k, v]) => (
                <option key={k} value={k}>
                  {v.label}
                </option>
              ))}
            </select>
            <select aria-label="Canon" value={record.canon} onChange={(e) => up({ canon: e.target.value as CanonStatus })} className="rounded-full border border-line bg-surface/80 px-2.5 py-0.5 text-xs backdrop-blur" style={{ color: CANON_STATUS[record.canon].color }} title={CANON_STATUS[record.canon].hint}>
              {Object.entries(CANON_STATUS).map(([k, v]) => (
                <option key={k} value={k}>
                  Canon: {v.label}
                </option>
              ))}
            </select>
            {record.canon === 'alternative' && (
              <input aria-label="Nome da versão alternativa" className="rounded-full border border-line bg-surface/80 px-2.5 py-0.5 text-xs" placeholder="Nome da versão…" defaultValue={record.altVersion} onBlur={(e) => up({ altVersion: e.target.value || undefined })} />
            )}
          </div>
          <div className="flex items-start gap-2">
            <NameEditor record={record} />
            <IconButton label={record.favorite ? 'Remover dos favoritos' : 'Favoritar'} active={record.favorite} onClick={() => toggleFavorite(record.id)}>
              <Star size={19} fill={record.favorite ? 'currentColor' : 'none'} />
            </IconButton>
            <Menu trigger={(p) => <IconButton label="Mais ações" {...p}><Icon name="more" size={19} /></IconButton>} items={actions} />
          </div>
          <div className="mt-1 flex flex-wrap items-center gap-x-3 gap-y-1 text-xs text-faint">
            <span>
              Pertence a:{' '}
              <button onClick={() => setParentPick(true)} className="text-muted underline decoration-dotted underline-offset-2 hover:text-accent">
                {parent ? parent.name : 'nenhum (definir)'}
              </button>
              {parent && (
                <button className="ml-1 hover:text-danger" aria-label="Remover pertencimento" onClick={() => up({ parentId: undefined })}>
                  ✕
                </button>
              )}
            </span>
            <span>Criado {timeAgo(record.createdAt)}</span>
            <span>Editado {timeAgo(record.updatedAt)}</span>
          </div>
        </div>
      </header>

      <Tabs<Tab>
        value={tab}
        onChange={setTab}
        tabs={[
          { id: 'sheet', label: 'Ficha', icon: 'file-text' },
          { id: 'relations', label: 'Relações', icon: 'share-2', count: rels?.rels.length },
          { id: 'gallery', label: 'Galeria', icon: 'images', count: record.gallery.length },
          { id: 'timeline', label: 'Linha do tempo', icon: 'hourglass' },
          { id: 'notes', label: 'Notas e fontes', icon: 'feather' },
          { id: 'history', label: 'Histórico', icon: 'history' },
        ]}
      />

      <div className="mt-5">
        {tab === 'sheet' && (
          <div className="grid gap-6 lg:grid-cols-[1fr_300px]">
            <div className="min-w-0 space-y-6">
              <FieldWrap label="Descrição curta" htmlFor="rec-summary" help="Uma ou duas frases. Aparece em cards, buscas e exportações.">
                <AutoInput id="rec-summary" multiline minRows={2} value={record.summary} onCommit={(v) => up({ summary: v })} placeholder={`O que é ${record.name}, em poucas palavras?`} />
              </FieldWrap>
              {type.dated && (
                <div className="grid gap-4">
                  <FieldWrap label="Data / início" help="Datas fictícias no calendário do universo. Marque 'aprox.' para datas incertas.">
                    <FictDateInput value={record.date} onChange={(v) => up({ date: v })} calendar={calendar} />
                  </FieldWrap>
                  <FieldWrap label="Fim (se for um período)">
                    <FictDateInput value={record.endDate} onChange={(v) => up({ endDate: v })} calendar={calendar} />
                  </FieldWrap>
                </div>
              )}
              <FieldWrap
                label="Descrição completa"
                help="Markdown simples: # título, **negrito**, *itálico*, - listas. Use [[Nome]] para linkar outro registro."
                extra={
                  <button className="text-xs text-accent hover:underline" onClick={() => setEditContent(!editContent)}>
                    {editContent ? 'Visualizar' : 'Editar'}
                  </button>
                }
              >
                {editContent ? (
                  <AutoInput multiline minRows={6} value={record.content} onCommit={(v) => up({ content: v })} placeholder="Escreva livremente. Ex.: Fundada sobre as costelas de um leviatã, [[Porto Âmbar]] cresce…" className="font-[450]" />
                ) : record.content ? (
                  <div className="cursor-text rounded-xl border border-transparent p-1 hover:border-line" onDoubleClick={() => setEditContent(true)} title="Clique duplo para editar">
                    <Markdown text={record.content} resolveLink={resolver} uid={universe.id} />
                  </div>
                ) : (
                  <button className="w-full rounded-xl border border-dashed border-line py-6 text-sm text-muted hover:text-accent" onClick={() => setEditContent(true)}>
                    Escrever descrição completa
                  </button>
                )}
              </FieldWrap>
              <RecordFields record={record} type={type} />
            </div>
            <aside className="space-y-5">
              <FieldWrap label="Tags">
                <TagInput value={record.tags} onChange={(tags) => up({ tags })} />
              </FieldWrap>
              <FieldWrap label="Também conhecido como" help="Apelidos e nomes alternativos. Também funcionam em [[links]] e na busca.">
                <TagInput value={record.aliases} onChange={(aliases) => up({ aliases })} placeholder="Outro nome…" />
              </FieldWrap>
              <SidebarList title={`Contém (${children.length})`} items={children} uid={universe.id} types={types} emptyText="Nada pertence a este registro." />
              {rels && rels.rels.length > 0 && (
                <div>
                  <div className="mb-1.5 text-xs font-semibold tracking-wide text-muted uppercase">Conexões rápidas</div>
                  <div className="flex flex-wrap gap-1.5">
                    {[...rels.others.values()].slice(0, 14).map((o) => (
                      <Link key={o.id} to={`/u/${universe.id}/r/${o.id}`} className="rounded-full border border-line px-2.5 py-0.5 text-xs text-muted hover:border-accent hover:text-accent">
                        {o.name}
                      </Link>
                    ))}
                  </div>
                </div>
              )}
              {backlinks && backlinks.length > 0 && <SidebarList title="Citado em" items={backlinks} uid={universe.id} types={types} />}
            </aside>
          </div>
        )}
        {tab === 'relations' && <RelationsPanel record={record} />}
        {tab === 'gallery' && <GalleryPanel record={record} />}
        {tab === 'timeline' &&
          (timeline && timeline.length ? (
            <Timeline items={timeline} calendar={calendar} />
          ) : (
            <EmptyState icon="hourglass" title="Nada datado ainda" text="Adicione datas (nascimento, fundação, descoberta), relacione este registro a eventos ou dê datas às relações para montar a linha do tempo." />
          ))}
        {tab === 'notes' && <NotesPanel record={record} />}
        {tab === 'history' && <VersionsPanel record={record} />}
      </div>

      <MediaPicker open={coverPick} onClose={() => setCoverPick(false)} onPick={([id]) => up({ coverMediaId: id, gallery: record.gallery.includes(id) ? record.gallery : [...record.gallery, id] })} title="Imagem de capa" />
      <RecordPicker
        open={parentPick}
        onClose={() => setParentPick(false)}
        title={`${record.name} pertence a…`}
        preferTypeIds={type.parentTypes}
        excludeIds={[record.id]}
        onPick={async (p) => {
          if (await wouldCreateCycle(record.id, p.id)) {
            toast('Isso criaria um ciclo na hierarquia (um registro dentro de si mesmo).', 'error');
            return;
          }
          await up({ parentId: p.id });
          setParentPick(false);
        }}
      />
      <ChangeTypeModal open={changeType} onClose={() => setChangeType(false)} record={record} />
    </div>
  );
}

function NameEditor({ record }: { record: WorldRecord }) {
  return (
    <AutoInput
      aria-label="Nome"
      value={record.name}
      onCommit={(v) => v.trim() && updateRecord(record.id, { name: v.trim() })}
      className="!border-transparent !bg-transparent !px-1 font-display text-3xl font-semibold hover:!border-line focus:!border-accent sm:text-4xl"
    />
  );
}

function AncestorTrail({ record, uid }: { record: WorldRecord; uid: string }) {
  const chain = useLiveQuery(async () => {
    const out: WorldRecord[] = [];
    let cur = record.parentId;
    const seen = new Set<string>();
    while (cur && !seen.has(cur) && out.length < 8) {
      seen.add(cur);
      const r = await db.records.get(cur);
      if (!r) break;
      out.unshift(r);
      cur = r.parentId;
    }
    return out;
  }, [record.parentId]);
  return (
    <>
      {chain?.map((r) => (
        <span key={r.id} className="inline-flex items-center gap-1">
          <ChevronRight size={12} />
          <Link to={`/u/${uid}/r/${r.id}`} className="hover:text-accent">
            {r.name}
          </Link>
        </span>
      ))}
      <ChevronRight size={12} />
      <span className="text-muted">{record.name}</span>
    </>
  );
}

function SidebarList({ title, items, uid, types, emptyText }: { title: string; items: WorldRecord[]; uid: string; types: ReturnType<typeof useU>['types']; emptyText?: string }) {
  if (!items.length && !emptyText) return null;
  return (
    <div>
      <div className="mb-1.5 text-xs font-semibold tracking-wide text-muted uppercase">{title}</div>
      {items.length === 0 ? (
        <p className="text-xs text-faint">{emptyText}</p>
      ) : (
        <ul className="space-y-0.5">
          {items.slice(0, 20).map((c) => (
            <li key={c.id}>
              <Link to={`/u/${uid}/r/${c.id}`} className="flex items-center gap-2 rounded-lg px-2 py-1 text-sm hover:bg-surface-2">
                <Icon name={resolveType(c.typeId, types).icon} size={14} className="text-accent" />
                <span className="truncate">{c.name}</span>
              </Link>
            </li>
          ))}
        </ul>
      )}
    </div>
  );
}

function GalleryPanel({ record }: { record: WorldRecord }) {
  const [picking, setPicking] = useState(false);
  const [viewer, setViewer] = useState<string | null>(null);
  const up = (patch: Partial<WorldRecord>) => updateRecord(record.id, patch);
  return (
    <div className="space-y-4">
      <div className="flex items-center gap-2">
        <h3 className="font-display text-lg font-semibold">Galeria</h3>
        <span className="text-xs text-faint">As imagens ficam na biblioteca de mídia e podem ser usadas por outros registros sem duplicação.</span>
        <Button size="sm" variant="primary" icon="plus" className="ml-auto" onClick={() => setPicking(true)}>
          Adicionar imagens
        </Button>
      </div>
      {record.gallery.length === 0 ? (
        <EmptyState icon="images" title="Galeria vazia" text="Adicione retratos, referências, mapas ou ilustrações (diferentes aparências, períodos, ângulos)." />
      ) : (
        <div className="grid grid-cols-2 gap-3 sm:grid-cols-3 lg:grid-cols-4">
          {record.gallery.map((id) => (
            <div key={id} className="group relative aspect-square overflow-hidden rounded-xl border border-line">
              <button className="h-full w-full" onClick={() => setViewer(id)} aria-label="Ampliar imagem">
                <MediaImage id={id} thumb className="h-full w-full object-cover transition-transform duration-500 group-hover:scale-105" />
              </button>
              <div className="absolute top-2 right-2 flex gap-1 opacity-0 transition-opacity group-hover:opacity-100">
                <button className="rounded-md bg-black/60 px-2 py-1 text-xs text-white" onClick={() => up({ coverMediaId: id })}>
                  {record.coverMediaId === id ? 'Capa ✓' : 'Usar como capa'}
                </button>
                <button className="rounded-md bg-black/60 px-2 py-1 text-xs text-white" aria-label="Remover da galeria" onClick={() => up({ gallery: record.gallery.filter((g) => g !== id), coverMediaId: record.coverMediaId === id ? undefined : record.coverMediaId })}>
                  ✕
                </button>
              </div>
            </div>
          ))}
        </div>
      )}
      <MediaPicker open={picking} multiple onClose={() => setPicking(false)} onPick={(ids) => up({ gallery: [...record.gallery, ...ids.filter((i) => !record.gallery.includes(i))], coverMediaId: record.coverMediaId ?? ids[0] })} title="Adicionar à galeria" />
      <Modal open={!!viewer} onClose={() => setViewer(null)} size="full">
        {viewer && <MediaImage id={viewer} className="mx-auto max-h-[80vh] rounded-lg object-contain" />}
      </Modal>
    </div>
  );
}

function NotesPanel({ record }: { record: WorldRecord }) {
  const up = (patch: Partial<WorldRecord>) => updateRecord(record.id, patch);
  return (
    <div className="grid gap-6 lg:grid-cols-2">
      <FieldWrap label="Observações internas" help="Anotações de bastidor: dúvidas, alternativas, lembretes. Não fazem parte da descrição.">
        <AutoInput multiline minRows={8} value={record.notes} onCommit={(v) => up({ notes: v })} placeholder="Lembretes, dúvidas, decisões pendentes…" />
      </FieldWrap>
      <div className="space-y-3">
        <div className="flex items-center">
          <span className="text-xs font-semibold tracking-wide text-muted uppercase">Fontes e referências</span>
          <Button
            size="sm"
            icon="plus"
            className="ml-auto"
            onClick={async () => {
              const title = await askText({ title: 'Nova referência', label: 'Título ou descrição', placeholder: 'Ex.: Livro I, capítulo 3 · Caderno de notas 2024 · Inspiração: …' });
              if (title) up({ sources: [...record.sources, { id: Date.now().toString(36), title }] });
            }}
          >
            Referência
          </Button>
        </div>
        {record.sources.length === 0 ? (
          <p className="text-sm text-faint">Registre onde esta informação aparece (capítulos, episódios) ou o que a inspirou.</p>
        ) : (
          <ul className="space-y-2">
            {record.sources.map((s, i) => (
              <li key={s.id} className="surface-card space-y-2 p-3">
                <div className="flex gap-2">
                  <AutoInput value={s.title} onCommit={(v) => up({ sources: record.sources.map((x, k) => (k === i ? { ...x, title: v } : x)) })} />
                  <IconButton label="Remover referência" onClick={() => up({ sources: record.sources.filter((x) => x.id !== s.id) })}>
                    <X size={15} />
                  </IconButton>
                </div>
                <AutoInput value={s.detail ?? ''} placeholder="Detalhe (página, capítulo, trecho)…" onCommit={(v) => up({ sources: record.sources.map((x, k) => (k === i ? { ...x, detail: v } : x)) })} />
                <AutoInput value={s.url ?? ''} placeholder="Link (opcional)" onCommit={(v) => up({ sources: record.sources.map((x, k) => (k === i ? { ...x, url: v } : x)) })} />
              </li>
            ))}
          </ul>
        )}
      </div>
    </div>
  );
}

function ChangeTypeModal({ open, onClose, record }: { open: boolean; onClose: () => void; record: WorldRecord }) {
  const { types } = useU();
  const [typeId, setTypeId] = useState(record.typeId);
  const list = allTypes(types);
  return (
    <Modal
      open={open}
      onClose={onClose}
      title="Alterar tipo"
      description="Os valores de campos compatíveis são mantidos; os demais continuam guardados e voltam se você retornar ao tipo anterior."
      size="sm"
      footer={
        <>
          <Button variant="ghost" onClick={onClose}>
            Cancelar
          </Button>
          <Button
            variant="primary"
            onClick={async () => {
              await updateRecord(record.id, { typeId }, { forceVersion: true, reason: 'Antes de alterar o tipo' });
              toast('Tipo alterado.');
              onClose();
            }}
          >
            Alterar
          </Button>
        </>
      }
    >
      <select className="field" value={typeId} onChange={(e) => setTypeId(e.target.value)}>
        {list.map((t) => (
          <option key={t.id} value={t.id}>
            {getModule(t.moduleId)?.label} → {t.label}
          </option>
        ))}
      </select>
    </Modal>
  );
}
