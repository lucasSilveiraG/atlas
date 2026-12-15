import { useLiveQuery } from 'dexie-react-hooks';
import { ChevronRight, Search, Star } from 'lucide-react';
import { useMemo, useState } from 'react';
import { Link, useNavigate } from 'react-router';
import { Button, IconButton } from '../../components/ui/Button';
import { Icon } from '../../components/ui/Icon';
import { CanonBadge, EmptyState, MediaImage, Spinner, StatusBadge } from '../../components/ui/Misc';
import { db } from '../../database/db';
import { useU } from '../../hooks/useUniverse';
import { CANON_STATUS, RECORD_STATUS } from '../../modules/registry/labels';
import type { RecordTypeDef } from '../../modules/registry/recordTypes';
import { toggleFavorite } from '../../services/recordService';
import type { WorldRecord } from '../../types';
import { normalize, timeAgo, truncate } from '../../utils/text';
import { CreateRecordModal } from './CreateRecordModal';

type View = 'cards' | 'list' | 'gallery' | 'table' | 'tree';
const VIEWS: { id: View; icon: string; label: string }[] = [
  { id: 'cards', icon: 'grid', label: 'Cards' },
  { id: 'list', icon: 'list', label: 'Lista' },
  { id: 'gallery', icon: 'image', label: 'Galeria' },
  { id: 'table', icon: 'table', label: 'Tabela' },
  { id: 'tree', icon: 'git-fork', label: 'Árvore' },
];
const PAGE = 60;

export function RecordsBrowser({ moduleId, typesInModule, help }: { moduleId: string; typesInModule: RecordTypeDef[]; help: string }) {
  const { universe } = useU();
  const navigate = useNavigate();
  const typeIds = useMemo(() => typesInModule.map((t) => t.id), [typesInModule]);
  const records = useLiveQuery(
    () => db.records.where('[universeId+typeId]').anyOf(typeIds.map((t) => [universe.id, t])).toArray(),
    [universe.id, typeIds.join(',')],
  );
  const [view, setViewState] = useState<View>(() => (localStorage.getItem(`atlas-view-${moduleId}`) as View) || 'cards');
  const setView = (v: View) => {
    setViewState(v);
    localStorage.setItem(`atlas-view-${moduleId}`, v);
  };
  const [q, setQ] = useState('');
  const [typeFilter, setTypeFilter] = useState('');
  const [statusFilter, setStatusFilter] = useState('');
  const [canonFilter, setCanonFilter] = useState('');
  const [tagFilter, setTagFilter] = useState('');
  const [onlyFav, setOnlyFav] = useState(false);
  const [sort, setSort] = useState<'updated' | 'name' | 'created'>('updated');
  const [limit, setLimit] = useState(PAGE);
  const [creating, setCreating] = useState(false);
  const typeMap = useMemo(() => new Map(typesInModule.map((t) => [t.id, t])), [typesInModule]);

  const allTags = useMemo(() => [...new Set((records ?? []).flatMap((r) => r.tags))].sort(), [records]);
  const filtered = useMemo(() => {
    const t = normalize(q);
    const list = (records ?? []).filter(
      (r) =>
        (!typeFilter || r.typeId === typeFilter) &&
        (!statusFilter || r.status === statusFilter) &&
        (!canonFilter || r.canon === canonFilter) &&
        (!tagFilter || r.tags.includes(tagFilter)) &&
        (!onlyFav || r.favorite) &&
        (!t || normalize(`${r.name} ${r.aliases.join(' ')} ${r.summary} ${r.tags.join(' ')} ${(r.fields.subtype as string) ?? ''}`).includes(t)),
    );
    list.sort((a, b) => (sort === 'name' ? a.name.localeCompare(b.name) : sort === 'created' ? b.createdAt - a.createdAt : b.updatedAt - a.updatedAt));
    return list;
  }, [records, q, typeFilter, statusFilter, canonFilter, tagFilter, onlyFav, sort]);

  if (!records) return <Spinner />;
  const open = (r: WorldRecord) => navigate(`/u/${universe.id}/r/${r.id}`);
  const shown = filtered.slice(0, limit);
  const anyFilter = q || typeFilter || statusFilter || canonFilter || tagFilter || onlyFav;

  return (
    <div className="space-y-4">
      <div className="flex flex-wrap items-center gap-2">
        <div className="relative min-w-48 flex-1">
          <Search size={15} className="absolute top-1/2 left-3 -translate-y-1/2 text-faint" />
          <input className="field pl-9" placeholder="Filtrar por nome, resumo, tag…" value={q} onChange={(e) => setQ(e.target.value)} aria-label="Filtrar registros" />
        </div>
        {typesInModule.length > 1 && (
          <select className="field w-auto" value={typeFilter} onChange={(e) => setTypeFilter(e.target.value)} aria-label="Tipo">
            <option value="">Todos os tipos</option>
            {typesInModule.map((t) => (
              <option key={t.id} value={t.id}>
                {t.plural}
              </option>
            ))}
          </select>
        )}
        <select className="field w-auto" value={statusFilter} onChange={(e) => setStatusFilter(e.target.value)} aria-label="Status">
          <option value="">Qualquer status</option>
          {Object.entries(RECORD_STATUS).map(([k, v]) => (
            <option key={k} value={k}>
              {v.label}
            </option>
          ))}
        </select>
        <select className="field w-auto" value={canonFilter} onChange={(e) => setCanonFilter(e.target.value)} aria-label="Canon">
          <option value="">Canon: todos</option>
          {Object.entries(CANON_STATUS).map(([k, v]) => (
            <option key={k} value={k}>
              {v.label}
            </option>
          ))}
        </select>
        {allTags.length > 0 && (
          <select className="field w-auto" value={tagFilter} onChange={(e) => setTagFilter(e.target.value)} aria-label="Tag">
            <option value="">Todas as tags</option>
            {allTags.map((t) => (
              <option key={t} value={t}>
                #{t}
              </option>
            ))}
          </select>
        )}
        <select className="field w-auto" value={sort} onChange={(e) => setSort(e.target.value as typeof sort)} aria-label="Ordenar">
          <option value="updated">Recentes</option>
          <option value="name">A–Z</option>
          <option value="created">Criação</option>
        </select>
        <IconButton label="Somente favoritos" active={onlyFav} onClick={() => setOnlyFav(!onlyFav)}>
          <Star size={17} />
        </IconButton>
        <div className="flex rounded-xl border border-line p-0.5">
          {VIEWS.map((v) => (
            <IconButton key={v.id} label={`Ver como ${v.label}`} active={view === v.id} onClick={() => setView(v.id)} className="h-8 w-8">
              <Icon name={v.icon} size={16} />
            </IconButton>
          ))}
        </div>
        <Button variant="primary" icon="plus" onClick={() => setCreating(true)}>
          Novo
        </Button>
      </div>

      {records.length === 0 ? (
        <EmptyState icon={typesInModule[0]?.icon} title="Nenhum registro aqui ainda" text={help}>
          {typesInModule.slice(0, 4).map((t) => (
            <Button key={t.id} icon={t.icon} onClick={() => setCreating(true)}>
              {t.label}
            </Button>
          ))}
        </EmptyState>
      ) : filtered.length === 0 ? (
        <EmptyState icon="filter" title="Nenhum resultado com esses filtros">
          <Button
            onClick={() => {
              setQ('');
              setTypeFilter('');
              setStatusFilter('');
              setCanonFilter('');
              setTagFilter('');
              setOnlyFav(false);
            }}
          >
            Limpar filtros
          </Button>
        </EmptyState>
      ) : view === 'tree' ? (
        <TreeView records={filtered} all={records} typeMap={typeMap} uid={universe.id} filtered={!!anyFilter} />
      ) : view === 'table' ? (
        <TableView records={shown} typeMap={typeMap} uid={universe.id} />
      ) : view === 'list' ? (
        <div className="surface-card divide-y divide-line overflow-hidden">
          {shown.map((r) => (
            <Link key={r.id} to={`/u/${universe.id}/r/${r.id}`} className="flex items-center gap-3 px-4 py-2.5 transition-colors hover:bg-surface-2">
              <Icon name={typeMap.get(r.typeId)?.icon ?? 'circle'} size={16} className="shrink-0 text-accent" />
              <span className="min-w-0 flex-1 truncate">
                <span className="font-medium">{r.name}</span>
                {r.summary && <span className="ml-2 text-sm text-faint">{truncate(r.summary, 90)}</span>}
              </span>
              <span className="hidden text-xs text-faint sm:inline">{(r.fields.subtype as string) || typeMap.get(r.typeId)?.label}</span>
              <StatusBadge status={r.status} />
            </Link>
          ))}
        </div>
      ) : (
        <div className={view === 'gallery' ? 'grid grid-cols-2 gap-3 sm:grid-cols-3 lg:grid-cols-5' : 'grid gap-3 sm:grid-cols-2 xl:grid-cols-3'}>
          {shown.map((r, i) =>
            view === 'gallery' ? (
              <button key={r.id} onClick={() => open(r)} className="group relative aspect-[3/4] animate-fade-up overflow-hidden rounded-xl border border-line bg-surface-2 text-left" style={{ animationDelay: `${Math.min(i, 12) * 25}ms` }}>
                <MediaImage id={r.coverMediaId} thumb className="h-full w-full object-cover transition-transform duration-500 group-hover:scale-105" fallback={<div className="bg-graticule flex h-full items-center justify-center text-accent/40"><Icon name={typeMap.get(r.typeId)?.icon ?? 'circle'} size={42} /></div>} />
                <div className="absolute inset-x-0 bottom-0 bg-gradient-to-t from-black/85 to-transparent p-3 pt-10">
                  <div className="truncate font-display font-semibold text-white">{r.name}</div>
                  <div className="truncate text-xs text-white/70">{(r.fields.subtype as string) || typeMap.get(r.typeId)?.label}</div>
                </div>
              </button>
            ) : (
              <RecordCard key={r.id} r={r} type={typeMap.get(r.typeId)} onOpen={() => open(r)} delay={i} />
            ),
          )}
        </div>
      )}
      {filtered.length > limit && view !== 'tree' && (
        <div className="flex justify-center">
          <Button onClick={() => setLimit(limit + PAGE)}>
            Mostrar mais ({filtered.length - limit} restantes)
          </Button>
        </div>
      )}
      <CreateRecordModal open={creating} onClose={() => setCreating(false)} moduleId={moduleId} defaultTypeId={typeFilter || undefined} onCreated={(r) => navigate(`/u/${universe.id}/r/${r.id}`)} />
    </div>
  );
}

export function RecordCard({ r, type, onOpen, delay = 0 }: { r: WorldRecord; type?: RecordTypeDef; onOpen: () => void; delay?: number }) {
  return (
    <div className="surface-card lift group flex animate-fade-up gap-3 p-3" style={{ animationDelay: `${Math.min(delay, 12) * 25}ms` }}>
      <button onClick={onOpen} className="h-16 w-16 shrink-0 overflow-hidden rounded-lg border border-line bg-surface-2" aria-label={`Abrir ${r.name}`}>
        <MediaImage id={r.coverMediaId} thumb className="h-full w-full object-cover" fallback={<div className="flex h-full items-center justify-center text-accent/60"><Icon name={type?.icon ?? 'circle'} size={24} /></div>} />
      </button>
      <div className="min-w-0 flex-1">
        <div className="flex items-start gap-2">
          <button onClick={onOpen} className="min-w-0 flex-1 truncate text-left font-display text-[17px] font-semibold hover:text-accent">
            {r.name}
          </button>
          <button onClick={() => toggleFavorite(r.id)} aria-label={r.favorite ? 'Remover dos favoritos' : 'Favoritar'} title={r.favorite ? 'Remover dos favoritos' : 'Favoritar'} className={r.favorite ? 'text-accent' : 'text-faint opacity-0 group-hover:opacity-100 focus:opacity-100'}>
            <Star size={15} fill={r.favorite ? 'currentColor' : 'none'} />
          </button>
        </div>
        <div className="mt-0.5 flex flex-wrap items-center gap-1.5 text-xs text-faint">
          {(r.fields.subtype as string) || type?.label}
          <StatusBadge status={r.status} />
          <CanonBadge canon={r.canon} alt={r.altVersion} />
        </div>
        {r.summary && <p className="mt-1.5 line-clamp-2 text-sm text-muted">{r.summary}</p>}
      </div>
    </div>
  );
}

function TableView({ records, typeMap, uid }: { records: WorldRecord[]; typeMap: Map<string, RecordTypeDef>; uid: string }) {
  return (
    <div className="surface-card scroll-thin overflow-x-auto">
      <table className="w-full min-w-[720px] text-sm">
        <thead className="border-b border-line text-left text-xs text-faint uppercase">
          <tr>
            <th className="px-4 py-2.5 font-semibold">Nome</th>
            <th className="px-3 py-2.5 font-semibold">Tipo</th>
            <th className="px-3 py-2.5 font-semibold">Status</th>
            <th className="px-3 py-2.5 font-semibold">Canon</th>
            <th className="px-3 py-2.5 font-semibold">Tags</th>
            <th className="px-3 py-2.5 font-semibold">Atualizado</th>
          </tr>
        </thead>
        <tbody className="divide-y divide-line">
          {records.map((r) => (
            <tr key={r.id} className="hover:bg-surface-2">
              <td className="px-4 py-2">
                <Link to={`/u/${uid}/r/${r.id}`} className="font-medium hover:text-accent">
                  {r.name}
                </Link>
              </td>
              <td className="px-3 py-2 text-muted">{(r.fields.subtype as string) || typeMap.get(r.typeId)?.label}</td>
              <td className="px-3 py-2">
                <StatusBadge status={r.status} />
              </td>
              <td className="px-3 py-2 text-muted">{CANON_STATUS[r.canon].label}</td>
              <td className="px-3 py-2 text-xs text-faint">{r.tags.map((t) => `#${t}`).join(' ')}</td>
              <td className="px-3 py-2 text-xs text-faint">{timeAgo(r.updatedAt)}</td>
            </tr>
          ))}
        </tbody>
      </table>
    </div>
  );
}

/** Árvore hierárquica baseada em "Pertence a" (parentId). */
export function TreeView({ records, all, typeMap, uid, filtered }: { records: WorldRecord[]; all: WorldRecord[]; typeMap: Map<string, RecordTypeDef>; uid: string; filtered?: boolean }) {
  const ids = new Set(records.map((r) => r.id));
  const children = new Map<string, WorldRecord[]>();
  for (const r of all) {
    if (r.parentId && ids.has(r.parentId)) children.set(r.parentId, [...(children.get(r.parentId) ?? []), r]);
  }
  const roots = records.filter((r) => !r.parentId || !ids.has(r.parentId)).sort((a, b) => a.name.localeCompare(b.name));
  return (
    <div className="surface-card p-3">
      {filtered && <p className="mb-2 px-2 text-xs text-faint">Mostrando apenas registros que passam pelos filtros.</p>}
      <ul role="tree" className="space-y-0.5">
        {roots.map((r) => (
          <TreeNode key={r.id} r={r} kidsMap={children} ids={ids} typeMap={typeMap} uid={uid} depth={0} />
        ))}
      </ul>
      {all.some((r) => r.parentId && !ids.has(r.parentId) && ids.has(r.id)) && (
        <p className="mt-3 px-2 text-xs text-faint">Registros cujo "pertence a" está em outro módulo aparecem na raiz.</p>
      )}
    </div>
  );
}

function TreeNode({ r, kidsMap, ids, typeMap, uid, depth }: { r: WorldRecord; kidsMap: Map<string, WorldRecord[]>; ids: Set<string>; typeMap: Map<string, RecordTypeDef>; uid: string; depth: number }) {
  const kids = (kidsMap.get(r.id) ?? []).filter((k) => ids.has(k.id)).sort((a, b) => a.name.localeCompare(b.name));
  const [open, setOpen] = useState(depth < 2);
  return (
    <li role="treeitem" aria-expanded={kids.length ? open : undefined}>
      <div className="flex items-center gap-1 rounded-lg py-1 pr-2 hover:bg-surface-2" style={{ paddingLeft: depth * 18 + 4 }}>
        {kids.length ? (
          <button onClick={() => setOpen(!open)} className="rounded p-0.5 text-faint hover:text-ink" aria-label={open ? 'Recolher' : 'Expandir'}>
            <ChevronRight size={15} className={`transition-transform duration-200 ${open ? 'rotate-90' : ''}`} />
          </button>
        ) : (
          <span className="w-5" />
        )}
        <Icon name={typeMap.get(r.typeId)?.icon ?? 'circle'} size={15} className="text-accent" />
        <Link to={`/u/${uid}/r/${r.id}`} className="truncate text-sm hover:text-accent">
          {r.name}
        </Link>
        <span className="truncate text-xs text-faint">{(r.fields.subtype as string) || typeMap.get(r.typeId)?.label}</span>
        {kids.length > 0 && <span className="ml-auto text-[10px] text-faint">{kids.length}</span>}
      </div>
      {open && kids.length > 0 && (
        <ul role="group" className="animate-fade-in">
          {kids.map((k) => (
            <TreeNode key={k.id} r={k} kidsMap={kidsMap} ids={ids} typeMap={typeMap} uid={uid} depth={depth + 1} />
          ))}
        </ul>
      )}
    </li>
  );
}
