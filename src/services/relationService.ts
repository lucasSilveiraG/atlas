import { db } from '../database/db';
import { BUILTIN_RELATION_TYPES } from '../modules/registry/relationTypes';
import type { ID, RelationType, Relationship } from '../types';
import { uid } from '../utils/id';
import { slugify } from '../utils/text';
import { track } from './saveStatus';

export type NewRelationInput = Partial<Omit<Relationship, 'id' | 'createdAt'>> & {
  universeId: ID;
  sourceId: ID;
  targetId: ID;
  typeId: string;
};

export async function createRelation(input: NewRelationInput): Promise<Relationship> {
  if (input.sourceId === input.targetId) throw new Error('Um registro não pode se relacionar consigo mesmo.');
  const dup = await db.relations
    .where('sourceId')
    .equals(input.sourceId)
    .filter((r) => r.targetId === input.targetId && r.typeId === input.typeId)
    .first();
  if (dup) throw new Error('Esta relação já existe.');
  const rel: Relationship = { note: '', canon: 'provisional', ...input, id: uid(), createdAt: Date.now() };
  await track(db.relations.add(rel));
  return rel;
}

export async function updateRelation(id: ID, patch: Partial<Relationship>): Promise<void> {
  await track(db.relations.update(id, patch));
}

export async function deleteRelation(id: ID): Promise<void> {
  await track(db.relations.delete(id));
}

/** Relações em que o registro participa (como origem ou destino). */
export async function relationsOf(recordId: ID): Promise<Relationship[]> {
  const [out, inc] = await Promise.all([
    db.relations.where('sourceId').equals(recordId).toArray(),
    db.relations.where('targetId').equals(recordId).toArray(),
  ]);
  return [...out, ...inc];
}

export async function relationTypesFor(universeId: ID): Promise<RelationType[]> {
  const custom = await db.relationTypes.where('universeId').equals(universeId).toArray();
  return [...BUILTIN_RELATION_TYPES, ...custom];
}

export function relationTypeMap(custom: RelationType[] = []): Map<string, RelationType> {
  return new Map([...BUILTIN_RELATION_TYPES, ...custom].map((t) => [t.id, t]));
}

export async function createRelationType(universeId: ID, label: string, inverse: string, color = '#8a93a6'): Promise<RelationType> {
  const t: RelationType = {
    id: `rel-${slugify(label)}-${Math.random().toString(36).slice(2, 6)}`,
    universeId,
    label: label.trim(),
    inverse: (inverse || label).trim(),
    color,
  };
  await track(db.relationTypes.add(t));
  return t;
}

export async function updateRelationType(id: string, patch: Partial<RelationType>): Promise<void> {
  await track(db.relationTypes.update(id, patch));
}

export async function deleteRelationType(id: string): Promise<void> {
  const used = await db.relations.where('typeId').equals(id).count();
  if (used > 0) throw new Error(`Este tipo de relação é usado ${used} vez(es). Remova ou altere essas relações primeiro.`);
  await track(db.relationTypes.delete(id));
}

/** Rótulo da relação do ponto de vista de `perspectiveId`. */
export function relationLabel(rel: Relationship, perspectiveId: ID, types: Map<string, RelationType>): string {
  const t = types.get(rel.typeId);
  if (!t) return rel.typeId;
  return rel.sourceId === perspectiveId ? t.label : t.inverse;
}
