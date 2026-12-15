import { useLiveQuery } from 'dexie-react-hooks';
import { useMemo, useState } from 'react';
import { useNavigate, useSearchParams } from 'react-router';
import { ForceGraph, type GraphEdge, type GraphNode } from '../../components/ForceGraph';
import { Button } from '../../components/ui/Button';
import { EmptyState, Spinner } from '../../components/ui/Misc';
import { db } from '../../database/db';
import { useU } from '../../hooks/useUniverse';
import { RECORD_MODULES } from '../../modules/registry/modules';
import { isSymmetric } from '../../modules/registry/relationTypes';
import { deleteRelation, relationLabel } from '../../services/relationService';
import { resolveType, typesOfModule } from '../../services/typeService';
import { confirmAction } from '../../stores/uiStore';
import type { Relationship } from '../../types';
import { normalize } from '../../utils/text';
import { RelationModal } from '../records/RelationsPanel';

const NODE_LIMIT = 400;

export function ConnectionsPage() {
  const { universe, types, relationTypes } = useU();
  const navigate = useNavigate();
  const [params, setParams] = useSearchParams();
  const focus = params.get('focus') ?? undefined;
  const [depth, setDepth] = useState(2);
  const [selected, setSelected] = useState<string | undefined>(focus);
  const [modules, setModules] = useState<string[]>([]);
  const [hiddenRels, setHiddenRels] = useState<string[]>([]);
  const [showIsolated, setShowIsolated] = useState(false);
  const [showHierarchy, setShowHierarchy] = useState(true);
  const [q, setQ] = useState('');
  const [modal, setModal] = useState<{ recordId: string; relation?: Relationship } | null>(null);

  const data = useLiveQuery(async () => {
    const [records, rels] = await Promise.all([db.records.where('universeId').equals(universe.id).toArray(), db.relations.where('universeId').equals(universe.id).toArray()]);
    return { records, rels };
  }, [universe.id]);

  const usedRelTypes = useMemo(() => [...new Set((data?.rels ?? []).map((r) => r.typeId))], [data]);

  const graph = useMemo(() => {
    if (!data) return { nodes: [] as GraphNode[], edges: [] as GraphEdge[], truncated: false };
    const allowedTypes = modules.length ? new Set(modules.flatMap((m) => typesOfModule(m, types).map((t) => t.id))) : null;
    let recs = data.records.filter((r) => !allowedTypes || allowedTypes.has(r.typeId));
    let ids = new Set(recs.map((r) => r.id));
    let edges: GraphEdge[] = data.rels
      .filter((r) => !hiddenRels.includes(r.typeId) && ids.has(r.sourceId) && ids.has(r.targetId))
      .map((r) => {
        const t = relationTypes.get(r.typeId);
        return { id: r.id, source: r.sourceId, target: r.targetId, label: t?.label ?? r.typeId, color: t?.color, directed: t ? !isSymmetric(t) : true, dashed: r.canon === 'alternative' || !!r.end };
      });
    if (showHierarchy) for (const r of recs) if (r.parentId && ids.has(r.parentId)) edges.push({ id: `p-${r.id}`, source: r.parentId, target: r.id, label: 'Contém', color: 'var(--c-accent)', directed: true, dashed: true });

    // Foco: mantém só a vizinhança até N passos
    if (focus && ids.has(focus)) {
      const adj = new Map<string, string[]>();
      for (const e of edges) {
        adj.set(e.source, [...(adj.get(e.source) ?? []), e.target]);
        adj.set(e.target, [...(adj.get(e.target) ?? []), e.source]);
      }
      const keep = new Set([focus]);
      let frontier = [focus];
      for (let d = 0; d < depth; d++) {
        const next: string[] = [];
        for (const id of frontier) for (const n of adj.get(id) ?? []) if (!keep.has(n)) (keep.add(n), next.push(n));
        frontier = next;
      }
      recs = recs.filter((r) => keep.has(r.id));
      ids = keep;
      edges = edges.filter((e) => keep.has(e.source) && keep.has(e.target));
    }
    const connected = new Set(edges.flatMap((e) => [e.source, e.target]));
    if (!showIsolated && !focus) recs = recs.filter((r) => connected.has(r.id));
    const truncated = recs.length > NODE_LIMIT;
    if (truncated) {
      const degree = new Map<string, number>();
      for (const e of edges) for (const x of [e.source, e.target]) degree.set(x, (degree.get(x) ?? 0) + 1);
      recs = [...recs].sort((a, b) => (degree.get(b.id) ?? 0) - (degree.get(a.id) ?? 0)).slice(0, NODE_LIMIT);
      const kept = new Set(recs.map((r) => r.id));
      edges = edges.filter((e) => kept.has(e.source) && kept.has(e.target));
    }
    const t = normalize(q);
    const nodes: GraphNode[] = recs.map((r) => {
      const type = resolveType(r.typeId, types);
      return { id: r.id, label: r.name, icon: type.icon, sub: type.label, dim: r.canon === 'discarded' || (!!t && !normalize(r.name).includes(t)), size: r.id === focus ? 1.4 : undefined };
    });
    return { nodes, edges, truncated };
  }, [data, modules, hiddenRels, showIsolated, showHierarchy, focus, depth, q, types, relationTypes]);

  if (!data) return <Spinner />;
  const sel = data.records.find((r) => r.id === selected);
  const selRels = sel ? data.rels.filter((r) => r.sourceId === sel.id || r.targetId === sel.id) : [];
  const nameOf = (id: string) => data.records.find((r) => r.id === id)?.name ?? '—';
  const searchHits = q.trim() ? data.records.filter((r) => normalize(r.name).includes(normalize(q))).slice(0, 6) : [];

  return (
    <div className="page-enter mx-auto max-w-[1600px] px-4 py-6 sm:px-6">
      <header className="mb-4">
        <h1 className="font-display text-3xl font-semibold">Mapa de conexões</h1>
        <p className="mt-1 text-sm text-muted">Todas as relações do universo num só grafo. Clique para selecionar, duplo clique para abrir, arraste para reorganizar. Use o foco para explorar a vizinhança de um elemento.</p>
      </header>

      <div className="mb-3 flex flex-wrap items-center gap-2">
        <div className="relative">
          <input className="field w-60" placeholder="Destacar / focar em…" value={q} onChange={(e) => setQ(e.target.value)} aria-label="Buscar no grafo" />
          {searchHits.length > 0 && (
            <ul className="absolute z-20 mt-1 w-full overflow-hidden rounded-xl border border-line bg-surface shadow-xl">
              {searchHits.map((r) => (
                <li key={r.id}>
                  <button
                    className="w-full px-3 py-1.5 text-left text-sm hover:bg-surface-2"
                    onClick={() => {
                      setParams({ focus: r.id });
                      setSelected(r.id);
                      setQ('');
                    }}
                  >
                    {r.name}
                  </button>
                </li>
              ))}
            </ul>
          )}
        </div>
        {focus && (
          <div className="flex items-center gap-2 rounded-xl border border-accent/50 bg-accent/10 px-3 py-1.5 text-sm">
            Foco: <strong>{nameOf(focus)}</strong>
            <label className="flex items-center gap-1 text-xs">
              profundidade
              <select className="rounded bg-transparent" value={depth} onChange={(e) => setDepth(Number(e.target.value))}>
                {[1, 2, 3, 4].map((d) => (
                  <option key={d}>{d}</option>
                ))}
              </select>
            </label>
            <button className="text-xs text-accent hover:underline" onClick={() => setParams({})}>
              limpar
            </button>
          </div>
        )}
        <label className="inline-flex items-center gap-1.5 text-xs text-muted">
          <input type="checkbox" checked={showIsolated} onChange={(e) => setShowIsolated(e.target.checked)} /> elementos isolados
        </label>
        <label className="inline-flex items-center gap-1.5 text-xs text-muted">
          <input type="checkbox" checked={showHierarchy} onChange={(e) => setShowHierarchy(e.target.checked)} /> hierarquia (“pertence a”)
        </label>
      </div>
      <div className="mb-2 flex flex-wrap gap-1.5">
        {RECORD_MODULES.filter((m) => universe.enabledModules.includes(m.id)).map((m) => {
          const on = modules.includes(m.id);
          return (
            <button key={m.id} onClick={() => setModules(on ? modules.filter((x) => x !== m.id) : [...modules, m.id])} className={`rounded-full border px-2.5 py-1 text-xs ${on ? 'border-accent bg-accent/15 text-ink' : 'border-line text-muted hover:text-ink'}`}>
              {m.label}
            </button>
          );
        })}
        {modules.length > 0 && (
          <button className="px-2 text-xs text-accent hover:underline" onClick={() => setModules([])}>
            todos os módulos
          </button>
        )}
      </div>
      {usedRelTypes.length > 0 && (
        <div className="mb-3 flex flex-wrap gap-1.5">
          {usedRelTypes.map((id) => {
            const t = relationTypes.get(id);
            const off = hiddenRels.includes(id);
            return (
              <button key={id} onClick={() => setHiddenRels(off ? hiddenRels.filter((x) => x !== id) : [...hiddenRels, id])} className={`inline-flex items-center gap-1.5 rounded-full border px-2.5 py-1 text-xs ${off ? 'border-line text-faint line-through' : 'border-line-strong'}`}>
                <span className="h-2 w-2 rounded-full" style={{ background: t?.color }} />
                {t?.label ?? id}
              </button>
            );
          })}
        </div>
      )}
      {graph.truncated && <p className="mb-2 text-xs text-warn">Mostrando os {NODE_LIMIT} elementos mais conectados. Filtre por módulo ou use o foco para ver o restante.</p>}

      {data.records.length === 0 ? (
        <EmptyState icon="share-2" title="Nada para conectar ainda" text="Crie registros e relacione-os (aba “Relações” de cada ficha) para ver a rede do seu mundo." />
      ) : (
        <div className="grid gap-3 lg:grid-cols-[1fr_300px]">
          {graph.nodes.length ? (
            <ForceGraph nodes={graph.nodes} edges={graph.edges} selectedId={selected} onSelect={setSelected} onOpen={(id) => navigate(`/u/${universe.id}/r/${id}`)} height="70vh" />
          ) : (
            <EmptyState icon="share-2" title="Nenhuma conexão com estes filtros" text="Ative “elementos isolados” ou mude os filtros." />
          )}
          <aside className="surface-card max-h-[70vh] space-y-3 overflow-y-auto p-4 text-sm">
            {sel ? (
              <>
                <div>
                  <div className="text-xs text-accent">{resolveType(sel.typeId, types).label}</div>
                  <div className="font-display text-lg font-semibold">{sel.name}</div>
                  <p className="mt-1 text-muted">{sel.summary || 'Sem descrição.'}</p>
                </div>
                <div className="flex flex-wrap gap-2">
                  <Button size="sm" icon="arrow-right" onClick={() => navigate(`/u/${universe.id}/r/${sel.id}`)}>
                    Abrir
                  </Button>
                  <Button size="sm" icon="compass" onClick={() => setParams({ focus: sel.id })}>
                    Focar
                  </Button>
                  <Button size="sm" variant="primary" icon="link" onClick={() => setModal({ recordId: sel.id })}>
                    Relacionar
                  </Button>
                </div>
                <ul className="space-y-1.5 border-t border-line pt-3">
                  {selRels.length === 0 && <li className="text-muted">Sem relações.</li>}
                  {selRels.map((r) => (
                    <li key={r.id} className="group flex items-center gap-2">
                      <span className="h-2 w-2 shrink-0 rounded-full" style={{ background: relationTypes.get(r.typeId)?.color }} />
                      <button className="min-w-0 flex-1 truncate text-left hover:text-accent" onClick={() => setSelected(r.sourceId === sel.id ? r.targetId : r.sourceId)}>
                        <span className="text-muted">{relationLabel(r, sel.id, relationTypes)}</span> {nameOf(r.sourceId === sel.id ? r.targetId : r.sourceId)}
                      </button>
                      <button className="text-xs text-faint opacity-0 group-hover:opacity-100 hover:text-accent focus:opacity-100" onClick={() => setModal({ recordId: sel.id, relation: r })}>
                        editar
                      </button>
                      <button
                        className="text-xs text-faint opacity-0 group-hover:opacity-100 hover:text-danger focus:opacity-100"
                        onClick={async () => {
                          if (await confirmAction({ title: 'Remover relação?', message: `${sel.name} ${relationLabel(r, sel.id, relationTypes)} ${nameOf(r.sourceId === sel.id ? r.targetId : r.sourceId)}`, danger: true, confirmLabel: 'Remover' })) await deleteRelation(r.id);
                        }}
                      >
                        remover
                      </button>
                    </li>
                  ))}
                </ul>
              </>
            ) : (
              <p className="text-muted">Selecione um elemento para ver e editar suas relações. Linhas tracejadas indicam relações encerradas, alternativas ou de hierarquia.</p>
            )}
            <div className="border-t border-line pt-3 text-xs text-faint">
              {graph.nodes.length} elementos · {graph.edges.length} conexões
            </div>
          </aside>
        </div>
      )}
      {modal && <RelationModal open record={data.records.find((r) => r.id === modal.recordId)!} relation={modal.relation} onClose={() => setModal(null)} />}
    </div>
  );
}
