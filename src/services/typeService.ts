import { db } from '../database/db';
import { getBuiltinType, RECORD_TYPES, type RecordTypeDef } from '../modules/registry/recordTypes';
import type { CustomType, FieldDef, TypeFieldExtension } from '../types';
import { slugify } from '../utils/text';
import { track } from './saveStatus';

/** Contexto de tipos de um universo: tipos personalizados + extensões de campos. */
export interface TypeContext {
  customTypes: CustomType[];
  extensions: TypeFieldExtension[];
}

export const EMPTY_TYPE_CONTEXT: TypeContext = { customTypes: [], extensions: [] };

function customToDef(c: CustomType): RecordTypeDef {
  return {
    id: c.id,
    moduleId: c.moduleId,
    label: c.label,
    plural: c.plural,
    icon: c.icon,
    description: 'Tipo personalizado',
    example: '',
    groups: c.groups,
    custom: true,
  };
}

/** Resolve a definição de um tipo, aplicando campos extras definidos pelo usuário. */
export function resolveType(typeId: string, ctx: TypeContext = EMPTY_TYPE_CONTEXT): RecordTypeDef {
  const builtin = getBuiltinType(typeId);
  const custom = ctx.customTypes.find((c) => c.id === typeId);
  const base: RecordTypeDef =
    builtin ??
    (custom
      ? customToDef(custom)
      : {
          id: typeId,
          moduleId: 'overview',
          label: 'Tipo desconhecido',
          plural: 'Desconhecidos',
          icon: 'circle-help',
          description: 'Tipo não encontrado (talvez removido).',
          example: '',
          groups: [],
        });
  const ext = ctx.extensions.find((e) => e.typeId === typeId);
  if (!ext || ext.fields.length === 0) return base;
  return { ...base, groups: [...base.groups, { id: 'custom', label: 'Campos personalizados', fields: ext.fields }] };
}

export function allTypes(ctx: TypeContext = EMPTY_TYPE_CONTEXT): RecordTypeDef[] {
  return [...RECORD_TYPES, ...ctx.customTypes.map(customToDef)].map((t) => resolveType(t.id, ctx));
}

export function typesOfModule(moduleId: string, ctx: TypeContext = EMPTY_TYPE_CONTEXT): RecordTypeDef[] {
  return allTypes(ctx).filter((t) => t.moduleId === moduleId);
}

export async function loadTypeContext(universeId: string): Promise<TypeContext> {
  const [customTypes, extensions] = await Promise.all([
    db.customTypes.where('universeId').equals(universeId).toArray(),
    db.fieldExtensions.where('universeId').equals(universeId).toArray(),
  ]);
  return { customTypes, extensions };
}

export async function createCustomType(universeId: string, moduleId: string, label: string, plural?: string): Promise<CustomType> {
  const c: CustomType = {
    id: `custom-${slugify(label)}-${Math.random().toString(36).slice(2, 6)}`,
    universeId,
    moduleId,
    label: label.trim(),
    plural: (plural || label).trim(),
    icon: 'shapes',
    groups: [{ id: 'main', label: 'Detalhes', fields: [{ key: 'details', label: 'Detalhes', kind: 'longtext' }] }],
    createdAt: Date.now(),
  };
  await track(db.customTypes.add(c));
  return c;
}

export async function deleteCustomType(id: string): Promise<void> {
  const used = await db.records.filter((r) => r.typeId === id).count();
  if (used > 0) throw new Error(`Este tipo é usado por ${used} registro(s). Mude o tipo deles antes de excluir.`);
  await track(db.customTypes.delete(id));
}

/** Adiciona um campo a um tipo (embutido ou personalizado) dentro de um universo. */
export async function addTypeField(universeId: string, typeId: string, field: Omit<FieldDef, 'key'> & { key?: string }): Promise<void> {
  const id = `${universeId}:${typeId}`;
  const existing = await db.fieldExtensions.get(id);
  const key = field.key || `cf_${slugify(field.label).replace(/-/g, '_')}_${Math.random().toString(36).slice(2, 5)}`;
  const def: FieldDef = { ...field, key } as FieldDef;
  const fields = [...(existing?.fields ?? []), def];
  await track(db.fieldExtensions.put({ id, universeId, typeId, fields }));
}

export async function removeTypeField(universeId: string, typeId: string, key: string): Promise<void> {
  const id = `${universeId}:${typeId}`;
  const existing = await db.fieldExtensions.get(id);
  if (!existing) return;
  await track(db.fieldExtensions.put({ ...existing, fields: existing.fields.filter((f) => f.key !== key) }));
}
