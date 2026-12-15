import { useLiveQuery } from 'dexie-react-hooks';
import type { TimelineItem } from '../components/Timeline';
import { db } from '../database/db';
import { relationLabel, relationTypeMap } from '../services/relationService';
import { resolveType, type TypeContext } from '../services/typeService';
import type { ID, WorldRecord } from '../types';
import { isValidDate } from '../utils/fictDate';

/**
 * Monta a linha do tempo de um registro: sua própria data/período, datas de
 * vida (nascimento, fundação, descoberta…), eventos relacionados e relações datadas.
 */
export function useRecordTimeline(record: WorldRecord | undefined, types: TypeContext, uid: ID, lane = 'Linha do tempo'): TimelineItem[] | undefined {
  return useLiveQuery(async () => {
    if (!record) return [];
    return recordTimelineItems(record, types, uid, lane);
  }, [record, types, uid, lane]);
}

export async function recordTimelineItems(record: WorldRecord, types: TypeContext, uid: ID, lane: string): Promise<TimelineItem[]> {
  const items: TimelineItem[] = [];
  const t = resolveType(record.typeId, types);
  if (isValidDate(record.date)) items.push({ id: `self-${record.id}`, label: record.name, start: record.date, end: record.endDate, sub: t.label, href: `/u/${uid}/r/${record.id}`, icon: t.icon, lane });
  for (const g of t.groups)
    for (const f of g.fields) {
      const v = record.fields[f.key];
      if (f.kind === 'date' && isValidDate(v)) items.push({ id: `${record.id}-${f.key}`, label: `${f.label} de ${record.name}`, start: v, icon: 'star', color: 'var(--c-secondary)', lane });
    }
  const custom = await db.relationTypes.where('universeId').equals(uid).toArray();
  const rtm = relationTypeMap(custom);
  const rels = [...(await db.relations.where('sourceId').equals(record.id).toArray()), ...(await db.relations.where('targetId').equals(record.id).toArray())];
  const others = await db.records.bulkGet(rels.map((r) => (r.sourceId === record.id ? r.targetId : r.sourceId)));
  rels.forEach((rel, i) => {
    const o = others[i];
    if (!o) return;
    const ot = resolveType(o.typeId, types);
    if (ot.dated && isValidDate(o.date)) {
      items.push({ id: `ev-${o.id}`, label: o.name, start: o.date, end: o.endDate, sub: `${relationLabel(rel, record.id, rtm)} · ${(o.fields.subtype as string) || ot.label}`, href: `/u/${uid}/r/${o.id}`, icon: ot.icon, lane });
    } else if (isValidDate(rel.start)) {
      items.push({ id: `rel-${rel.id}`, label: `${relationLabel(rel, record.id, rtm)} ${o.name}`, start: rel.start, end: rel.end, sub: rel.note, href: `/u/${uid}/r/${o.id}`, icon: 'link', color: rtm.get(rel.typeId)?.color, lane });
    }
  });
  // remove duplicados (ex.: evento ligado por duas relações)
  const seen = new Set<string>();
  return items.filter((i) => (seen.has(i.id) ? false : (seen.add(i.id), true)));
}
