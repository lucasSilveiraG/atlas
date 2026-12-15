import { db } from '../database/db';
import type { FieldValue, ID, InfoNature, RecordTemplate, RecordVersion, WorldRecord } from '../types';
import { uid } from '../utils/id';
import { track } from './saveStatus';
import { bumpUniverse } from './universeService';

export type NewRecordInput = Partial<Omit<WorldRecord, 'id' | 'createdAt' | 'updatedAt'>> & {
  universeId: ID;
  typeId: string;
  name: string;
};

/** Intervalo mínimo entre snapshots automáticos de versão do mesmo registro. */
export const VERSION_INTERVAL_MS = 10 * 60 * 1000;
export const MAX_VERSIONS_PER_RECORD = 50;

export function blankRecord(input: NewRecordInput): WorldRecord {
  const now = Date.now();
  return {
    aliases: [],
    summary: '',
    content: '',
    gallery: [],
    tags: [],
    status: 'idea',
    canon: 'provisional',
    fields: {},
    fieldNature: {},
    customFields: [],
    notes: '',
    sources: [],
    favorite: false,
    ...input,
    name: input.name.trim() || 'Sem nome',
    id: uid(),
    createdAt: now,
    updatedAt: now,
  };
}

export async function createRecord(input: NewRecordInput): Promise<WorldRecord> {
  const r = blankRecord(input);
  await track(db.records.add(r));
  await bumpUniverse(r.universeId);
  return r;
}

/**
 * Atualiza um registro. Antes de gravar, guarda um snapshot da versão anterior
 * se a última versão for mais antiga que VERSION_INTERVAL_MS (ou se `forceVersion`).
 */
export async function updateRecord(
  id: ID,
  patchOrFn: Partial<WorldRecord> | ((current: WorldRecord) => Partial<WorldRecord>),
  opts: { forceVersion?: boolean; reason?: string } = {},
): Promise<void> {
  await track(
    db.transaction('rw', db.records, db.versions, async () => {
      const current = await db.records.get(id);
      if (!current) throw new Error('Registro não encontrado.');
      const patch = typeof patchOrFn === 'function' ? patchOrFn(current) : patchOrFn;
      const last = await db.versions.where('recordId').equals(id).reverse().sortBy('createdAt');
      const lastAt = last[0]?.createdAt ?? 0;
      if (opts.forceVersion || Date.now() - lastAt > VERSION_INTERVAL_MS) {
        const v: RecordVersion = {
          id: uid(),
          universeId: current.universeId,
          recordId: id,
          snapshot: current,
          reason: opts.reason ?? 'Salvamento automático',
          createdAt: Date.now(),
        };
        await db.versions.add(v);
        if (last.length >= MAX_VERSIONS_PER_RECORD) {
          const toDelete = last.slice(MAX_VERSIONS_PER_RECORD - 1).filter((x) => x.reason === 'Salvamento automático');
          await db.versions.bulkDelete(toDelete.map((x) => x.id));
        }
      }
      await db.records.update(id, { ...patch, updatedAt: Date.now() });
    }),
  );
  const r = await db.records.get(id);
  if (r) await bumpUniverse(r.universeId);
}

/** Atualiza um único campo da categoria, mesclando com o estado mais recente (evita corridas entre campos). */
export function setRecordField(id: ID, key: string, value: FieldValue | undefined): Promise<void> {
  return updateRecord(id, (cur) => {
    const fields = { ...cur.fields };
    if (value === undefined || value === '' || (Array.isArray(value) && value.length === 0)) delete fields[key];
    else fields[key] = value;
    return { fields };
  });
}

export function setFieldNature(id: ID, key: string, nature: InfoNature | undefined): Promise<void> {
  return updateRecord(id, (cur) => {
    const fieldNature = { ...cur.fieldNature };
    if (nature) fieldNature[key] = nature;
    else delete fieldNature[key];
    return { fieldNature };
  });
}

export async function restoreVersion(versionId: ID): Promise<void> {
  const v = await db.versions.get(versionId);
  if (!v) throw new Error('Versão não encontrada.');
  const { id: _id, createdAt: _c, universeId: _u, ...rest } = v.snapshot;
  void _id; void _c; void _u;
  await updateRecord(v.recordId, rest, { forceVersion: true, reason: `Antes de restaurar versão de ${new Date(v.createdAt).toLocaleString('pt-BR')}` });
}

export async function duplicateRecord(id: ID): Promise<WorldRecord> {
  const r = await db.records.get(id);
  if (!r) throw new Error('Registro não encontrado.');
  const { id: _i, createdAt: _c, updatedAt: _u, ...rest } = r;
  void _i; void _c; void _u;
  return createRecord({ ...rest, name: `${r.name} (cópia)`, favorite: false });
}

/** Exclui o registro, suas relações, versões e desfaz vínculos (filhos, mapas, ideias). */
export async function deleteRecord(id: ID): Promise<void> {
  const r = await db.records.get(id);
  if (!r) return;
  await track(
    db.transaction('rw', [db.records, db.relations, db.versions, db.maps, db.ideas, db.words], async () => {
      await db.relations.where('sourceId').equals(id).delete();
      await db.relations.where('targetId').equals(id).delete();
      await db.versions.where('recordId').equals(id).delete();
      await db.records.where('parentId').equals(id).modify({ parentId: r.parentId });
      await db.words.where('languageId').equals(id).delete();
      const maps = await db.maps.where('universeId').equals(r.universeId).toArray();
      for (const m of maps) {
        if (m.elements.some((e) => e.recordId === id) || m.subjectRecordId === id) {
          await db.maps.update(m.id, {
            subjectRecordId: m.subjectRecordId === id ? undefined : m.subjectRecordId,
            elements: m.elements.map((e) => (e.recordId === id ? { ...e, recordId: undefined } : e)),
          });
        }
      }
      await db.ideas
        .where('universeId')
        .equals(r.universeId)
        .filter((i) => i.convertedRecordId === id || i.relatedRecordIds.includes(id))
        .modify((i) => {
          if (i.convertedRecordId === id) i.convertedRecordId = undefined;
          i.relatedRecordIds = i.relatedRecordIds.filter((x) => x !== id);
        });
      await db.records.delete(id);
    }),
  );
  await bumpUniverse(r.universeId);
}

export async function toggleFavorite(id: ID): Promise<void> {
  const r = await db.records.get(id);
  if (!r) return;
  await track(db.records.update(id, { favorite: !r.favorite }));
}

/** Impede ciclos na hierarquia: verdadeiro se `candidateParent` é descendente de `id`. */
export async function wouldCreateCycle(id: ID, candidateParent: ID | undefined): Promise<boolean> {
  let cur = candidateParent;
  const seen = new Set<string>();
  while (cur) {
    if (cur === id) return true;
    if (seen.has(cur)) return true;
    seen.add(cur);
    cur = (await db.records.get(cur))?.parentId;
  }
  return false;
}

export async function ancestors(id: ID): Promise<WorldRecord[]> {
  const out: WorldRecord[] = [];
  let cur = (await db.records.get(id))?.parentId;
  const seen = new Set<string>();
  while (cur && !seen.has(cur)) {
    seen.add(cur);
    const r = await db.records.get(cur);
    if (!r) break;
    out.unshift(r);
    cur = r.parentId;
  }
  return out;
}

// ───────── Modelos reutilizáveis ─────────

export async function saveAsTemplate(record: WorldRecord, name: string, global = false): Promise<RecordTemplate> {
  const t: RecordTemplate = {
    id: uid(),
    universeId: global ? undefined : record.universeId,
    typeId: record.typeId,
    name,
    data: {
      summary: record.summary,
      content: record.content,
      tags: record.tags,
      fields: record.fields,
      fieldNature: record.fieldNature,
      customFields: record.customFields,
    },
    createdAt: Date.now(),
  };
  await track(db.templates.add(t));
  return t;
}

export async function createFromTemplate(templateId: ID, universeId: ID, name: string): Promise<WorldRecord> {
  const t = await db.templates.get(templateId);
  if (!t) throw new Error('Modelo não encontrado.');
  return createRecord({ ...t.data, universeId, typeId: t.typeId, name });
}
