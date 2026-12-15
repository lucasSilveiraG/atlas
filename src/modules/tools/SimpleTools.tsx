import { useLiveQuery } from 'dexie-react-hooks';
import { Fragment, useMemo, useState } from 'react';
import { Link } from 'react-router';
import { TreeView } from '../../app/records/RecordsBrowser';
import { Timeline, type TimelineItem } from '../../components/Timeline';
import { EmptyState, Spinner } from '../../components/ui/Misc';
import { db } from '../../database/db';
import { useU } from '../../hooks/useUniverse';
import { recordTimelineItems } from '../../hooks/useRecordTimeline';
import { fieldValueToText } from '../../services/markdownService';
import { resolveType, typesOfModule } from '../../services/typeService';
import { formatRange, isValidDate } from '../../utils/fictDate';
import type { RecordTypeDef } from '../registry/recordTypes';

/** Árvore de hierarquia de todos os registros de um módulo (inclui tipos-pai de outros módulos como raiz). */
export function HierarchyTool({ moduleId }: { moduleId: string }) {
  const { universe, types } = useU();
  const typeDefs = useMemo(() => typesOfModule(moduleId, types), [moduleId, types]);
  const records = useLiveQuery(() => db.records.where('[universeId+typeId]').anyOf(typeDefs.map((t) => [universe.id, t.id])).toArray(), [universe.id, typeDefs]);
  const typeMap = useMemo(() => new Map<string, RecordTypeDef>(typeDefs.map((t) => [t.id, t])), [typeDefs]);
  if (!records) return <Spinner />;
  if (!records.length) return <EmptyState icon="git-fork" title="Hierarquia vazia" text='Crie registros e use "Pertence a" na ficha para organizá-los em árvore.' />;
  return (
    <div className="space-y-2">
      <p className="text-sm text-muted">A árvore segue o campo “Pertence a” de cada ficha. A hierarquia é livre: qualquer registro pode conter qualquer outro.</p>
      <TreeView records={records} all={records} typeMap={typeMap} uid={universe.id} />
    </div>
  );
}

/** Comparação lado a lado de culturas (ou qualquer tipo). */
export function CompareTool({ typeId }: { typeId: string }) {
  const { universe, types, calendar } = useU();
  const type = resolveType(typeId, types);
  const records = useLiveQuery(() => db.records.where('[universeId+typeId]').equals([universe.id, typeId]).sortBy('name'), [universe.id, typeId]);
  const [selected, setSelected] = useState<string[]>([]);
  if (!records) return <Spinner />;
  if (records.length < 2) return <EmptyState icon="drama" title="Crie ao menos duas culturas" text="A comparação mostra valores, rituais e costumes de várias culturas lado a lado." />;
  const cols = records.filter((r) => selected.includes(r.id));
  const active = cols.length ? cols : records.slice(0, 3);
  return (
    <div className="space-y-3">
      <div className="flex flex-wrap gap-1.5">
        {records.map((r) => {
          const on = active.some((a) => a.id === r.id);
          return (
            <button key={r.id} onClick={() => setSelected(on ? active.filter((a) => a.id !== r.id).map((a) => a.id) : [...active.map((a) => a.id), r.id])} className={`rounded-full border px-3 py-1 text-xs ${on ? 'border-accent bg-accent/10 text-ink' : 'border-line text-muted'}`}>
              {r.name}
            </button>
          );
        })}
      </div>
      <div className="surface-card scroll-thin overflow-x-auto">
        <table className="w-full text-sm" style={{ minWidth: 200 + active.length * 240 }}>
          <thead>
            <tr className="border-b border-line">
              <th className="sticky left-0 w-44 bg-surface px-3 py-2 text-left text-xs text-faint uppercase">Aspecto</th>
              {active.map((r) => (
                <th key={r.id} className="px-3 py-2 text-left font-display text-base">
                  <Link to={`/u/${universe.id}/r/${r.id}`} className="hover:text-accent">
                    {r.name}
                  </Link>
                </th>
              ))}
            </tr>
          </thead>
          <tbody>
            {type.groups.map((g) => (
              <Fragment key={g.id}>
                <tr className="bg-surface-2/60">
                  <td colSpan={active.length + 1} className="px-3 py-1.5 text-xs font-semibold text-accent uppercase">
                    {g.label}
                  </td>
                </tr>
                {g.fields
                  .filter((f) => active.some((r) => fieldValueToText(r.fields[f.key], calendar)))
                  .map((f) => (
                    <tr key={g.id + f.key} className="border-t border-line align-top">
                      <td className="sticky left-0 bg-surface px-3 py-2 text-xs font-medium text-muted">{f.label}</td>
                      {active.map((r) => (
                        <td key={r.id} className="px-3 py-2 whitespace-pre-line">
                          {fieldValueToText(r.fields[f.key], calendar) || <span className="text-faint">—</span>}
                        </td>
                      ))}
                    </tr>
                  ))}
              </Fragment>
            ))}
          </tbody>
        </table>
      </div>
      <p className="text-xs text-faint">Somente aspectos preenchidos em pelo menos uma das culturas selecionadas são exibidos.</p>
    </div>
  );
}

/** Linha do tempo do mundo, com lanes por registro (civilização, personagem, planeta, organização). */
export function TimelineTool({ focusTypeIds }: { focusTypeIds?: string[] }) {
  const { universe, types, calendar } = useU();
  const [lanes, setLanes] = useState<string[]>([]);
  const [minImportance, setMinImportance] = useState('');
  const events = useLiveQuery(async () => {
    const all = await db.records.where('universeId').equals(universe.id).toArray();
    return all.filter((r) => resolveType(r.typeId, types).dated && isValidDate(r.date) && r.canon !== 'discarded');
  }, [universe.id, types]);
  const candidates = useLiveQuery(
    () => db.records.where('universeId').equals(universe.id).filter((r) => (focusTypeIds ?? ['character', 'civilization', 'organization', 'planet', 'country']).includes(r.typeId)).sortBy('name'),
    [universe.id, focusTypeIds?.join()],
  );
  const laneItems = useLiveQuery(async () => {
    const out: TimelineItem[] = [];
    for (const id of lanes) {
      const r = await db.records.get(id);
      if (r) out.push(...(await recordTimelineItems(r, types, universe.id, r.name)));
    }
    return out;
  }, [lanes.join(), types, universe.id]);
  if (!events || !candidates) return <Spinner />;
  const importanceOrder = ['Menor', 'Regional', 'Nacional', 'Mundial', 'Cósmica'];
  const world: TimelineItem[] = events
    .filter((e) => !minImportance || importanceOrder.indexOf((e.fields.importance as string) ?? '') >= importanceOrder.indexOf(minImportance))
    .map((e) => {
      const t = resolveType(e.typeId, types);
      return { id: e.id, label: e.name, start: e.date!, end: e.endDate, sub: [(e.fields.subtype as string) || t.label, e.summary].filter(Boolean).join(' · '), href: `/u/${universe.id}/r/${e.id}`, icon: t.icon, lane: 'História mundial', color: e.typeId === 'era' ? 'var(--c-secondary)' : undefined };
    });
  const items = lanes.length ? [...world, ...(laneItems ?? [])] : world;
  return (
    <div className="space-y-4">
      <div className="surface-card flex flex-wrap items-center gap-2 p-3 text-sm">
        <span className="text-muted">Comparar com:</span>
        <select className="field w-auto" value="" onChange={(e) => e.target.value && !lanes.includes(e.target.value) && setLanes([...lanes, e.target.value].slice(0, 4))}>
          <option value="">+ adicionar cronologia paralela…</option>
          {candidates.map((c) => (
            <option key={c.id} value={c.id}>
              {c.name} ({resolveType(c.typeId, types).label})
            </option>
          ))}
        </select>
        {lanes.map((id) => (
          <button key={id} onClick={() => setLanes(lanes.filter((l) => l !== id))} className="rounded-full border border-line px-2.5 py-0.5 text-xs hover:border-danger hover:text-danger">
            {candidates.find((c) => c.id === id)?.name} ✕
          </button>
        ))}
        <select className="field ml-auto w-auto" value={minImportance} onChange={(e) => setMinImportance(e.target.value)} aria-label="Importância mínima">
          <option value="">Qualquer importância</option>
          {importanceOrder.map((i) => (
            <option key={i} value={i}>
              {i} ou maior
            </option>
          ))}
        </select>
      </div>
      {items.length === 0 ? (
        <EmptyState icon="hourglass" title="Linha do tempo vazia" text="Crie eventos ou eras com data em História e cronologia. Datas aproximadas são aceitas." />
      ) : (
        <Timeline items={items} calendar={calendar} lanes={lanes.length ? ['História mundial', ...lanes.map((id) => candidates.find((c) => c.id === id)?.name ?? '')] : undefined} />
      )}
    </div>
  );
}

/** Histórico de posse de objetos (relação "Pertenceu a" com datas). */
export function OwnershipTool() {
  const { universe, calendar } = useU();
  const data = useLiveQuery(async () => {
    const objects = await db.records.where('[universeId+typeId]').equals([universe.id, 'object']).sortBy('name');
    const rels = await db.relations.where('[universeId+typeId]').equals([universe.id, 'owned-by']).toArray();
    const owners = new Map((await db.records.bulkGet(rels.map((r) => r.targetId))).filter(Boolean).map((r) => [r!.id, r!]));
    return { objects, rels, owners };
  }, [universe.id]);
  if (!data) return <Spinner />;
  const withOwners = data.objects.filter((o) => data.rels.some((r) => r.sourceId === o.id));
  if (!withOwners.length)
    return <EmptyState icon="sword" title="Nenhum histórico de posse" text='Na ficha de um objeto, crie relações "Pertenceu a" com datas de início e fim para acompanhar quem o possuiu ao longo da história.' />;
  return (
    <div className="grid gap-4 md:grid-cols-2">
      {withOwners.map((o) => {
        const chain = data.rels.filter((r) => r.sourceId === o.id).sort((a, b) => (a.start?.year ?? -Infinity) - (b.start?.year ?? -Infinity));
        return (
          <div key={o.id} className="surface-card p-4">
            <Link to={`/u/${universe.id}/r/${o.id}`} className="font-display text-lg font-semibold hover:text-accent">
              {o.name}
            </Link>
            <ol className="mt-3 space-y-2 border-l border-accent/40 pl-4">
              {chain.map((r) => (
                <li key={r.id} className="relative text-sm">
                  <span className="absolute top-1.5 -left-[21px] h-2.5 w-2.5 rounded-full bg-accent" />
                  <Link to={`/u/${universe.id}/r/${r.targetId}`} className="font-medium hover:text-accent">
                    {data.owners.get(r.targetId)?.name ?? '?'}
                  </Link>
                  <div className="text-xs text-faint">{formatRange(r.start, r.end, calendar) || 'período não definido'}{r.note ? ` · ${r.note}` : ''}</div>
                </li>
              ))}
            </ol>
          </div>
        );
      })}
    </div>
  );
}

