import { useLiveQuery } from 'dexie-react-hooks';
import { useMemo, useState } from 'react';
import { useNavigate } from 'react-router';
import { ForceGraph, type GraphEdge, type GraphNode } from '../../components/ForceGraph';
import { Button } from '../../components/ui/Button';
import { EmptyState, Spinner } from '../../components/ui/Misc';
import { db } from '../../database/db';
import { useU } from '../../hooks/useUniverse';
import { RelationModal } from '../../app/records/RelationsPanel';
import { resolveType } from '../../services/typeService';
import { isSymmetric } from '../registry/relationTypes';

/**
 * Visualização de relações especializada (cadeia alimentar, política,
 * panteão, genealogia, organograma). Reutiliza o grafo interativo.
 */
export function RelationGraphTool({
  typeIds,
  relationTypeIds,
  layout = 'force',
  intro,
  emptyText,
  defaultRelation,
  hierarchyEdges,
}: {
  typeIds: string[];
  relationTypeIds: string[];
  layout?: 'force' | 'tree';
  intro: string;
  emptyText: string;
  defaultRelation: string;
  /** Inclui arestas "pertence a" (parentId) entre os registros. */
  hierarchyEdges?: boolean;
}) {
  const { universe, types, relationTypes } = useU();
  const navigate = useNavigate();
  const [selected, setSelected] = useState<string>();
  const [showIsolated, setShowIsolated] = useState(true);
  const [addingFrom, setAddingFrom] = useState<string | null>(null);
  const [activeRel, setActiveRel] = useState<string[]>(relationTypeIds);
  const data = useLiveQuery(async () => {
    const records = await db.records.where('[universeId+typeId]').anyOf(typeIds.map((t) => [universe.id, t])).toArray();
    const ids = new Set(records.map((r) => r.id));
    const rels = (await db.relations.where('universeId').equals(universe.id).toArray()).filter((r) => relationTypeIds.includes(r.typeId) && ids.has(r.sourceId) && ids.has(r.targetId));
    return { records, rels };
  }, [universe.id, typeIds.join(), relationTypeIds.join()]);

  const graph = useMemo(() => {
    if (!data) return { nodes: [], edges: [] };
    const rels = data.rels.filter((r) => activeRel.includes(r.typeId));
    const edges: GraphEdge[] = rels.map((r) => {
      const t = relationTypes.get(r.typeId);
      return { id: r.id, source: r.sourceId, target: r.targetId, label: t?.label, color: t?.color, directed: t ? !isSymmetric(t) : true, dashed: r.canon === 'alternative' || !!r.end };
    });
    if (hierarchyEdges) {
      const ids = new Set(data.records.map((r) => r.id));
      for (const r of data.records) if (r.parentId && ids.has(r.parentId)) edges.push({ id: `p-${r.id}`, source: r.parentId, target: r.id, label: 'Contém', color: 'var(--c-accent)', directed: true });
    }
    const connected = new Set(edges.flatMap((e) => [e.source, e.target]));
    const nodes: GraphNode[] = data.records
      .filter((r) => showIsolated || connected.has(r.id))
      .map((r) => {
        const t = resolveType(r.typeId, types);
        return { id: r.id, label: r.name, icon: t.icon, sub: (r.fields.subtype as string) || t.label, dim: r.canon === 'discarded' };
      });
    return { nodes, edges };
  }, [data, activeRel, relationTypes, types, showIsolated, hierarchyEdges]);

  if (!data) return <Spinner />;
  const sel = data.records.find((r) => r.id === selected);
  if (data.records.length === 0) return <EmptyState icon="share-2" title="Nada para visualizar ainda" text={emptyText} />;
  return (
    <div className="space-y-3">
      <p className="text-sm text-muted">{intro}</p>
      <div className="flex flex-wrap items-center gap-1.5">
        {relationTypeIds.map((id) => {
          const t = relationTypes.get(id);
          const on = activeRel.includes(id);
          return (
            <button key={id} onClick={() => setActiveRel(on ? activeRel.filter((x) => x !== id) : [...activeRel, id])} className={`inline-flex items-center gap-1.5 rounded-full border px-2.5 py-1 text-xs transition-all ${on ? 'border-line-strong text-ink' : 'border-line text-faint line-through'}`}>
              <span className="h-2 w-2 rounded-full" style={{ background: t?.color }} />
              {t?.label}
            </button>
          );
        })}
        <label className="ml-auto inline-flex items-center gap-1.5 text-xs text-muted">
          <input type="checkbox" checked={showIsolated} onChange={(e) => setShowIsolated(e.target.checked)} /> mostrar sem conexões
        </label>
      </div>
      <div className="grid gap-3 lg:grid-cols-[1fr_260px]">
        <ForceGraph nodes={graph.nodes} edges={graph.edges} selectedId={selected} onSelect={setSelected} onOpen={(id) => navigate(`/u/${universe.id}/r/${id}`)} layout={layout} height="62vh" />
        <aside className="surface-card space-y-3 p-4 text-sm">
          {sel ? (
            <>
              <div className="font-display text-lg font-semibold">{sel.name}</div>
              <p className="text-muted">{sel.summary || 'Sem descrição.'}</p>
              <div className="flex flex-col gap-2">
                <Button size="sm" icon="arrow-right" onClick={() => navigate(`/u/${universe.id}/r/${sel.id}`)}>
                  Abrir ficha
                </Button>
                <Button size="sm" variant="primary" icon="link" onClick={() => setAddingFrom(sel.id)}>
                  Nova relação
                </Button>
              </div>
            </>
          ) : (
            <p className="text-muted">Clique em um elemento para ver detalhes. Duplo clique abre a ficha. Arraste para reorganizar; role para ampliar.</p>
          )}
          <div className="border-t border-line pt-3 text-xs text-faint">
            {graph.nodes.length} elementos · {graph.edges.length} conexões
          </div>
        </aside>
      </div>
      {addingFrom && <RelationModal open record={data.records.find((r) => r.id === addingFrom)!} presetTypeId={defaultRelation} onClose={() => setAddingFrom(null)} />}
    </div>
  );
}
