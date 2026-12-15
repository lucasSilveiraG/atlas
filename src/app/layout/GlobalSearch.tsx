import { Clock, CornerDownLeft, Search, X } from 'lucide-react';
import { useEffect, useMemo, useRef, useState } from 'react';
import { createPortal } from 'react-dom';
import { useNavigate } from 'react-router';
import { Icon } from '../../components/ui/Icon';
import { Kbd } from '../../components/ui/Misc';
import { useU } from '../../hooks/useUniverse';
import { MODULES, getModule } from '../../modules/registry/modules';
import { buildIndex, getRecentSearches, pushRecentSearch, searchDocs, type SearchDoc, type SearchHit } from '../../services/searchService';
import { resolveType } from '../../services/typeService';
import { useUI } from '../../stores/uiStore';
import { truncate } from '../../utils/text';

export function docLink(uid: string, d: SearchDoc): string {
  switch (d.kind) {
    case 'record':
      return `/u/${uid}/r/${d.id}`;
    case 'idea':
      return `/u/${uid}/ideas?focus=${d.id}`;
    case 'map':
      return `/u/${uid}/maps/${d.id}`;
    case 'media':
      return `/u/${uid}/media?focus=${d.id}`;
    case 'word':
      return `/u/${uid}/m/languages/dictionary?word=${d.id}`;
  }
}

const KIND_LABEL: Record<SearchDoc['kind'], string> = { record: 'Registros', idea: 'Ideias', map: 'Mapas', media: 'Mídia', word: 'Palavras' };

/** Paleta de busca global (Ctrl+K): registros, ideias, mapas, mídia, palavras e módulos. */
export function GlobalSearch() {
  const { universe, types } = useU();
  const open = useUI((s) => s.searchOpen);
  const setOpen = useUI((s) => s.setSearchOpen);
  const navigate = useNavigate();
  const [q, setQ] = useState('');
  const [docs, setDocs] = useState<SearchDoc[] | null>(null);
  const [recent, setRecent] = useState<string[]>([]);
  const [active, setActive] = useState(0);
  const inputRef = useRef<HTMLInputElement>(null);

  useEffect(() => {
    if (!open) return;
    setQ('');
    setActive(0);
    buildIndex(universe.id, types).then(setDocs);
    getRecentSearches().then(setRecent);
    setTimeout(() => inputRef.current?.focus(), 20);
  }, [open, universe.id, types]);

  const hits: SearchHit[] = useMemo(() => (docs && q.trim() ? searchDocs(docs, q, {}, 40) : []), [docs, q]);
  const moduleHits = useMemo(() => {
    const t = q.trim().toLowerCase();
    if (!t) return [];
    return MODULES.filter((m) => m.label.toLowerCase().includes(t)).slice(0, 4);
  }, [q]);
  const groups = useMemo(() => {
    const g = new Map<string, SearchHit[]>();
    for (const h of hits) {
      const key = KIND_LABEL[h.doc.kind];
      g.set(key, [...(g.get(key) ?? []), h]);
    }
    return [...g.entries()];
  }, [hits]);
  const flat = useMemo(() => [...moduleHits.map((m) => ({ kind: 'module' as const, m })), ...groups.flatMap(([, hs]) => hs.map((h) => ({ kind: 'hit' as const, h })))], [moduleHits, groups]);

  if (!open) return null;
  const go = (i: number) => {
    const it = flat[i];
    if (!it) {
      if (q.trim()) {
        pushRecentSearch(q);
        navigate(`/u/${universe.id}/search?q=${encodeURIComponent(q)}`);
        setOpen(false);
      }
      return;
    }
    pushRecentSearch(q);
    if (it.kind === 'module') navigate(it.m.id === 'overview' ? `/u/${universe.id}` : it.m.kind === 'page' ? `/u/${universe.id}/${it.m.id}` : `/u/${universe.id}/m/${it.m.id}`);
    else navigate(docLink(universe.id, it.h.doc));
    setOpen(false);
  };

  let idx = -1;
  return createPortal(
    <div className="fixed inset-0 z-[60] flex animate-fade-in items-start justify-center bg-black/50 px-3 pt-[10vh] backdrop-blur-[2px]" onClick={() => setOpen(false)}>
      <div role="dialog" aria-label="Busca global" className="w-full max-w-2xl animate-pop overflow-hidden rounded-2xl border border-line bg-surface shadow-2xl" onClick={(e) => e.stopPropagation()}>
        <div className="flex items-center gap-3 border-b border-line px-4">
          <Search size={18} className="text-accent" />
          <input
            ref={inputRef}
            value={q}
            onChange={(e) => {
              setQ(e.target.value);
              setActive(0);
            }}
            onKeyDown={(e) => {
              if (e.key === 'Escape') setOpen(false);
              else if (e.key === 'ArrowDown') {
                e.preventDefault();
                setActive((a) => Math.min(a + 1, flat.length - 1));
              } else if (e.key === 'ArrowUp') {
                e.preventDefault();
                setActive((a) => Math.max(a - 1, 0));
              } else if (e.key === 'Enter') {
                e.preventDefault();
                go(e.ctrlKey || e.metaKey ? -1 : active);
              }
            }}
            placeholder={`Buscar em ${universe.name}: nomes, conteúdo, tags, locais…`}
            className="h-14 flex-1 bg-transparent text-base outline-none placeholder:text-faint"
            aria-label="Termo de busca"
          />
          <button onClick={() => setOpen(false)} aria-label="Fechar busca" className="text-faint hover:text-ink">
            <X size={18} />
          </button>
        </div>
        <div className="scroll-thin max-h-[60vh] overflow-y-auto p-2">
          {!q.trim() && (
            <div className="p-2">
              {recent.length > 0 ? (
                <>
                  <div className="px-2 pb-1 text-[11px] font-semibold tracking-wider text-faint uppercase">Buscas recentes</div>
                  {recent.map((r) => (
                    <button key={r} onClick={() => setQ(r)} className="flex w-full items-center gap-2.5 rounded-lg px-3 py-2 text-left text-sm text-muted hover:bg-surface-2 hover:text-ink">
                      <Clock size={14} /> {r}
                    </button>
                  ))}
                </>
              ) : (
                <p className="px-2 py-6 text-center text-sm text-muted">Digite para buscar em todos os módulos. Use <Kbd>↑</Kbd> <Kbd>↓</Kbd> e <Kbd>Enter</Kbd>; <Kbd>Ctrl Enter</Kbd> abre a página de resultados com filtros.</p>
              )}
            </div>
          )}
          {q.trim() && flat.length === 0 && docs && <p className="px-3 py-8 text-center text-sm text-muted">Nada encontrado para “{q}”. Tente outra palavra ou verifique a grafia.</p>}
          {moduleHits.length > 0 && (
            <div className="mb-1">
              <div className="px-3 pt-2 pb-1 text-[11px] font-semibold tracking-wider text-faint uppercase">Módulos</div>
              {moduleHits.map((m) => {
                idx++;
                const i = idx;
                return (
                  <button key={m.id} onMouseEnter={() => setActive(i)} onClick={() => go(i)} className={`flex w-full items-center gap-3 rounded-lg px-3 py-2 text-left text-sm ${active === i ? 'bg-accent/12 text-ink' : 'text-muted'}`}>
                    <Icon name={m.icon} size={16} className="text-accent" /> {m.label}
                  </button>
                );
              })}
            </div>
          )}
          {groups.map(([label, hs]) => (
            <div key={label} className="mb-1">
              <div className="px-3 pt-2 pb-1 text-[11px] font-semibold tracking-wider text-faint uppercase">
                {label} <span className="text-faint/70">({hs.length})</span>
              </div>
              {hs.map((h) => {
                idx++;
                const i = idx;
                const icon = h.doc.kind === 'record' && h.doc.typeId ? resolveType(h.doc.typeId, types).icon : h.doc.kind === 'idea' ? 'lightbulb' : h.doc.kind === 'map' ? 'map' : h.doc.kind === 'media' ? 'image' : 'languages';
                return (
                  <button
                    key={h.doc.kind + h.doc.id}
                    onMouseEnter={() => setActive(i)}
                    onClick={() => go(i)}
                    className={`flex w-full items-center gap-3 rounded-lg px-3 py-2 text-left ${active === i ? 'bg-accent/12' : ''}`}
                  >
                    <Icon name={icon} size={16} className="shrink-0 text-accent/80" />
                    <div className="min-w-0 flex-1">
                      <div className="truncate text-sm text-ink">{h.doc.name}</div>
                      <div className="truncate text-xs text-faint">
                        {h.doc.typeLabel}
                        {h.doc.location ? ` · em ${h.doc.location}` : ''}
                        {h.doc.snippet ? ` · ${truncate(h.doc.snippet, 80)}` : ''}
                      </div>
                    </div>
                    {h.doc.moduleId && <span className="hidden text-[10px] text-faint sm:block">{getModule(h.doc.moduleId)?.label}</span>}
                    {active === i && <CornerDownLeft size={14} className="text-faint" />}
                  </button>
                );
              })}
            </div>
          ))}
        </div>
      </div>
    </div>,
    document.body,
  );
}
