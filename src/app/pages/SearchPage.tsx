import { useEffect, useMemo, useState } from 'react';
import { Link, useSearchParams } from 'react-router';
import { Icon } from '../../components/ui/Icon';
import { EmptyState, Spinner } from '../../components/ui/Misc';
import { useU } from '../../hooks/useUniverse';
import { RECORD_STATUS } from '../../modules/registry/labels';
import { RECORD_MODULES } from '../../modules/registry/modules';
import { buildIndex, pushRecentSearch, searchDocs, type SearchDoc, type SearchFilters } from '../../services/searchService';
import { docLink } from '../layout/GlobalSearch';

const KINDS: { id: SearchDoc['kind']; label: string }[] = [
  { id: 'record', label: 'Registros' },
  { id: 'idea', label: 'Ideias' },
  { id: 'map', label: 'Mapas' },
  { id: 'media', label: 'Mídia' },
  { id: 'word', label: 'Palavras' },
];

export function SearchPage() {
  const { universe, types } = useU();
  const [params, setParams] = useSearchParams();
  const q = params.get('q') ?? '';
  const [input, setInput] = useState(q);
  const [docs, setDocs] = useState<SearchDoc[] | null>(null);
  const [filters, setFilters] = useState<SearchFilters>({});
  useEffect(() => {
    buildIndex(universe.id, types).then(setDocs);
  }, [universe.id, types]);
  useEffect(() => setInput(q), [q]);
  const hits = useMemo(() => (docs && q.trim() ? searchDocs(docs, q, filters, 300) : []), [docs, q, filters]);
  const tags = useMemo(() => [...new Set((docs ?? []).flatMap((d) => d.tags))].sort(), [docs]);
  const submit = () => {
    setParams(input.trim() ? { q: input.trim() } : {});
    if (input.trim()) pushRecentSearch(input.trim());
  };

  return (
    <div className="page-enter mx-auto max-w-5xl px-4 py-6 sm:px-6">
      <h1 className="mb-4 font-display text-3xl font-semibold">Busca</h1>
      <form
        className="mb-4 flex gap-2"
        onSubmit={(e) => {
          e.preventDefault();
          submit();
        }}
        role="search"
      >
        <input className="field flex-1 text-base" autoFocus value={input} onChange={(e) => setInput(e.target.value)} placeholder="Nomes, apelidos, textos, tags, campos…" aria-label="Termo de busca" />
        <button className="rounded-xl bg-accent px-4 font-medium text-accent-ink" type="submit">
          Buscar
        </button>
      </form>
      <div className="mb-5 flex flex-wrap gap-2">
        <select className="field w-auto" value={filters.kinds?.[0] ?? ''} onChange={(e) => setFilters({ ...filters, kinds: e.target.value ? [e.target.value as SearchDoc['kind']] : undefined })} aria-label="Tipo de conteúdo">
          <option value="">Tudo</option>
          {KINDS.map((k) => (
            <option key={k.id} value={k.id}>
              {k.label}
            </option>
          ))}
        </select>
        <select className="field w-auto" value={filters.moduleId ?? ''} onChange={(e) => setFilters({ ...filters, moduleId: e.target.value || undefined })} aria-label="Módulo">
          <option value="">Todos os módulos</option>
          {RECORD_MODULES.map((m) => (
            <option key={m.id} value={m.id}>
              {m.label}
            </option>
          ))}
        </select>
        <select className="field w-auto" value={filters.status ?? ''} onChange={(e) => setFilters({ ...filters, status: e.target.value || undefined })} aria-label="Status">
          <option value="">Qualquer status</option>
          {Object.entries(RECORD_STATUS).map(([k, v]) => (
            <option key={k} value={k}>
              {v.label}
            </option>
          ))}
        </select>
        {tags.length > 0 && (
          <select className="field w-auto" value={filters.tag ?? ''} onChange={(e) => setFilters({ ...filters, tag: e.target.value || undefined })} aria-label="Tag">
            <option value="">Qualquer tag</option>
            {tags.map((t) => (
              <option key={t}>{t}</option>
            ))}
          </select>
        )}
      </div>
      {!docs ? (
        <Spinner label="Indexando…" />
      ) : !q.trim() ? (
        <EmptyState icon="search" title="O que você procura?" text="A busca percorre registros, ideias, mapas, mídias e palavras dos dicionários. Dica: Ctrl+K abre a busca rápida em qualquer tela." />
      ) : hits.length === 0 ? (
        <EmptyState icon="search" title={`Nada encontrado para “${q}”`} text="Tente outro termo, retire filtros ou verifique a grafia. Acentos são ignorados." />
      ) : (
        <>
          <p className="mb-3 text-sm text-muted">{hits.length} resultado(s)</p>
          <ul className="space-y-2">
            {hits.map((h) => (
              <li key={`${h.doc.kind}-${h.doc.id}`}>
                <Link to={docLink(universe.id, h.doc)} className="surface-card lift block p-4">
                  <div className="flex items-center gap-2">
                    <span className="text-xs text-accent">{h.doc.typeLabel}</span>
                    {h.doc.location && <span className="text-xs text-faint">· {h.doc.location}</span>}
                    <span className="ml-auto text-[11px] text-faint">encontrado em: {h.matchedIn}</span>
                  </div>
                  <div className="font-display text-lg font-semibold">{h.doc.name}</div>
                  {h.doc.snippet && <p className="mt-0.5 line-clamp-2 text-sm text-muted">{h.doc.snippet}</p>}
                  {h.doc.tags.length > 0 && (
                    <div className="mt-1.5 flex flex-wrap gap-1 text-[11px] text-faint">
                      <Icon name="tag" size={11} /> {h.doc.tags.join(', ')}
                    </div>
                  )}
                </Link>
              </li>
            ))}
          </ul>
        </>
      )}
    </div>
  );
}
