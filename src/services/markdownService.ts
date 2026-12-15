import { CANON_STATUS, INFO_NATURE, RECORD_STATUS } from '../modules/registry/labels';
import type { RecordTypeDef } from '../modules/registry/recordTypes';
import { BUILTIN_RELATION_TYPES } from '../modules/registry/relationTypes';
import type { FictCalendar, FieldValue, RelationType, Relationship, Universe, WorldRecord } from '../types';
import { formatFictDate, formatRange, isValidDate } from '../utils/fictDate';
import { typesOfModule, type TypeContext } from './typeService';
import { RECORD_MODULES } from '../modules/registry/modules';

export function fieldValueToText(v: FieldValue | undefined, cal?: FictCalendar): string {
  if (v === null || v === undefined || v === '') return '';
  if (Array.isArray(v)) return v.join(', ');
  if (typeof v === 'boolean') return v ? 'Sim' : 'Não';
  if (typeof v === 'object') return isValidDate(v) ? formatFictDate(v, cal) : '';
  return String(v);
}

interface MdContext {
  type: RecordTypeDef;
  relations: Relationship[];
  byId: Map<string, WorldRecord>;
  relationTypes?: RelationType[];
  calendar?: FictCalendar;
  media?: { id: string; file: string; name: string }[];
}

/** Converte um registro em documento Markdown legível e autossuficiente. */
export function recordToMarkdown(r: WorldRecord, ctx: MdContext): string {
  const lines: string[] = [];
  lines.push(`# ${r.name}`, '');
  const subtype = typeof r.fields.subtype === 'string' && r.fields.subtype ? ` — ${r.fields.subtype}` : '';
  lines.push(`*${ctx.type.label}${subtype}* · Status: **${RECORD_STATUS[r.status]?.label ?? r.status}** · Canon: **${CANON_STATUS[r.canon]?.label ?? r.canon}**${r.altVersion ? ` (versão: ${r.altVersion})` : ''}`, '');
  if (r.aliases.length) lines.push(`**Também conhecido como:** ${r.aliases.join(', ')}`, '');
  if (r.tags.length) lines.push(`**Tags:** ${r.tags.map((t) => `#${t}`).join(' ')}`, '');
  const parent = r.parentId ? ctx.byId.get(r.parentId) : undefined;
  if (parent) lines.push(`**Pertence a:** ${parent.name}`, '');
  if (r.date || r.endDate) lines.push(`**Data:** ${formatRange(r.date, r.endDate, ctx.calendar)}`, '');
  const cover = r.coverMediaId && ctx.media?.find((m) => m.id === r.coverMediaId);
  if (cover) lines.push(`![${cover.name}](../../${cover.file})`, '');
  if (r.summary) lines.push(`> ${r.summary.replace(/\n/g, '\n> ')}`, '');
  if (r.content) lines.push(r.content, '');

  for (const g of ctx.type.groups) {
    const filled = g.fields.filter((f) => fieldValueToText(r.fields[f.key], ctx.calendar));
    if (!filled.length) continue;
    lines.push(`## ${g.label}`, '');
    for (const f of filled) {
      const val = fieldValueToText(r.fields[f.key], ctx.calendar);
      const nat = r.fieldNature[f.key] ? ` *(${INFO_NATURE[r.fieldNature[f.key]].short})*` : '';
      if (f.kind === 'longtext') lines.push(`### ${f.label}${nat}`, '', val, '');
      else lines.push(`- **${f.label}:**${nat} ${val}`);
    }
    lines.push('');
  }
  if (r.customFields.length) {
    lines.push('## Campos personalizados', '');
    for (const c of r.customFields) lines.push(`- **${c.label}:** ${fieldValueToText(c.value, ctx.calendar)}`);
    lines.push('');
  }
  if (ctx.relations.length) {
    const types = new Map([...BUILTIN_RELATION_TYPES, ...(ctx.relationTypes ?? [])].map((t) => [t.id, t]));
    lines.push('## Relações', '');
    for (const rel of ctx.relations) {
      const t = types.get(rel.typeId);
      const otherId = rel.sourceId === r.id ? rel.targetId : rel.sourceId;
      const other = ctx.byId.get(otherId);
      const label = rel.sourceId === r.id ? t?.label : t?.inverse;
      const when = formatRange(rel.start, rel.end, ctx.calendar);
      lines.push(`- ${label ?? rel.typeId} **${other?.name ?? '(registro removido)'}**${when ? ` (${when})` : ''}${rel.note ? ` — ${rel.note}` : ''}`);
    }
    lines.push('');
  }
  if (r.notes) lines.push('## Observações', '', r.notes, '');
  if (r.sources.length) {
    lines.push('## Fontes e referências', '');
    for (const s of r.sources) lines.push(`- ${s.title}${s.detail ? ` — ${s.detail}` : ''}${s.url ? ` (${s.url})` : ''}`);
    lines.push('');
  }
  lines.push('---', `*Criado em ${new Date(r.createdAt).toLocaleString('pt-BR')} · Atualizado em ${new Date(r.updatedAt).toLocaleString('pt-BR')} · Exportado do ATLAS*`);
  return lines.join('\n');
}

export function universeIndexMarkdown(u: Universe, records: WorldRecord[], ctx: TypeContext): string {
  const lines = [`# ${u.name}`, ''];
  if (u.genre) lines.push(`*${u.genre}${u.style ? ` · ${u.style}` : ''}*`, '');
  if (u.description) lines.push(u.description, '');
  lines.push(`Total de registros: **${records.length}**`, '');
  for (const m of RECORD_MODULES) {
    const types = typesOfModule(m.id, ctx);
    const recs = records.filter((r) => types.some((t) => t.id === r.typeId));
    if (!recs.length) continue;
    lines.push(`## ${m.label}`, '');
    for (const r of recs.sort((a, b) => a.name.localeCompare(b.name))) lines.push(`- ${r.name}${r.summary ? ` — ${r.summary.slice(0, 120)}` : ''}`);
    lines.push('');
  }
  return lines.join('\n');
}
